import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { transactions, books, students, fines, reservations, bookCopies } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { today, addDays } from "@/lib/dates";
import {
    countChargeableOverdueDays,
    getBorrowerPolicy,
    getStudentPendingFinesTotal,
    recordAudit,
} from "../services/borrowing-policy";

export const circulationRouter = router({
    listAll: protectedProcedure
        .input(
            z.object({
                status: z.enum(["all", "borrowed", "returned", "overdue"]).default("all"),
                studentId: z.string().optional(),
            }).optional()
        )
        .query(async ({ ctx, input }) => {
            const [txns, allBooks, allStudents] = await Promise.all([
                input?.studentId
                    ? ctx.db.select().from(transactions).where(eq(transactions.studentId, input.studentId)).orderBy(desc(transactions.createdAt))
                    : ctx.db.select().from(transactions).orderBy(desc(transactions.createdAt)),
                ctx.db.select().from(books),
                ctx.db.select().from(students),
            ]);

            const bookMap = new Map(allBooks.map((b) => [b.id, b]));
            const studentMap = new Map(allStudents.map((s) => [s.id, s]));
            const todayStr = today();

            const enriched = txns.map((t) => {
                const bk = bookMap.get(t.bookId);
                const st = studentMap.get(t.studentId);
                const isOverdueNow = t.status === "borrowed" && t.dateDue < todayStr;
                return {
                    ...t,
                    computedStatus: isOverdueNow ? "overdue" : t.status,
                    isOverdue: isOverdueNow,
                    daysOverdue: isOverdueNow ? countChargeableOverdueDays(t.dateDue, todayStr) : 0,
                    bookTitle: bk?.title ?? "Unknown Book",
                    bookIsbn: bk?.isbn ?? "—",
                    callNumber: bk?.callNumber ?? "—",
                    studentName: st?.name ?? "Unknown Borrower",
                    studentNumber: st?.studentId ?? "—",
                    studentSection: st?.section ?? "—",
                };
            });

            if (!input || input.status === "all") return enriched;
            if (input.status === "overdue") return enriched.filter((t) => t.isOverdue);
            return enriched.filter((t) => t.status === input.status);
        }),

    listActive: protectedProcedure.query(({ ctx }) =>
        ctx.db.select().from(transactions).where(eq(transactions.status, "borrowed")).orderBy(desc(transactions.createdAt))
    ),

    listByStudent: protectedProcedure
        .input(z.object({ studentId: z.string() }))
        .query(({ ctx, input }) =>
            ctx.db.select().from(transactions).where(eq(transactions.studentId, input.studentId)).orderBy(desc(transactions.createdAt))
        ),

    previewPolicy: protectedProcedure
        .input(z.object({ studentId: z.string() }))
        .query(async ({ ctx, input }) => {
            const [policy, pendingFines, activeLoans] = await Promise.all([
                getBorrowerPolicy(ctx.db, input.studentId),
                getStudentPendingFinesTotal(ctx.db, input.studentId),
                ctx.db
                    .select()
                    .from(transactions)
                    .where(and(eq(transactions.studentId, input.studentId), eq(transactions.status, "borrowed"))),
            ]);
            const todayStr = today();
            const overdueLoanCount = activeLoans.filter((l) => l.dateDue < todayStr).length;
            return {
                ...policy,
                pendingFines,
                activeLoanCount: activeLoans.length,
                overdueLoanCount,
                activeBookIds: activeLoans.map((l) => l.bookId),
                blocked:
                    pendingFines >= policy.fineBlockThreshold ||
                    activeLoans.length >= policy.maxBooks ||
                    overdueLoanCount > 0,
            };
        }),

    borrow: protectedProcedure
        .input(
            z.object({
                studentId: z.string(),
                bookId: z.string(),
                loanDays: z.number().int().min(1).max(120).optional(),
            })
        )
        .mutation(async ({ ctx, input }) => {
            const [[student], [book], policy, pendingFines, activeLoans] = await Promise.all([
                ctx.db.select().from(students).where(eq(students.id, input.studentId)),
                ctx.db.select().from(books).where(eq(books.id, input.bookId)),
                getBorrowerPolicy(ctx.db, input.studentId),
                getStudentPendingFinesTotal(ctx.db, input.studentId),
                ctx.db
                    .select()
                    .from(transactions)
                    .where(and(eq(transactions.studentId, input.studentId), eq(transactions.status, "borrowed"))),
            ]);

            if (!student || student.status !== "active") {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Borrower record is inactive or not found." });
            }
            if (!book || book.status !== "active") {
                throw new TRPCError({ code: "NOT_FOUND", message: "Book is unavailable or inactive." });
            }
            if (book.available < 1) {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "No available copies on shelf. Place a reservation instead." });
            }
            if (activeLoans.some((l) => l.bookId === input.bookId)) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Borrower already has an active loan for "${book.title}". Only one copy per title/edition may be checked out per patron.`,
                });
            }
            const issuedDate = today();
            const overdueActive = activeLoans.filter((l) => l.dateDue < issuedDate);
            if (overdueActive.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Borrower has ${overdueActive.length} overdue unreturned book(s). Return overdue items before checking out new materials.`,
                });
            }
            if (pendingFines >= policy.fineBlockThreshold) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Borrower has PHP ${pendingFines.toFixed(2)} in unpaid fines (block threshold: PHP ${policy.fineBlockThreshold.toFixed(2)}).`,
                });
            }
            if (activeLoans.length >= policy.maxBooks) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Borrower reached maximum active loans (${policy.maxBooks}) for role "${policy.roleKey}".`,
                });
            }

            const dueDate = addDays(issuedDate, input.loanDays ?? policy.loanDays);
            const id = genId();

            const [txn] = await ctx.db
                .insert(transactions)
                .values({
                    id,
                    studentId: input.studentId,
                    bookId: input.bookId,
                    type: "borrow",
                    dateIssued: issuedDate,
                    dateDue: dueDate,
                    status: "borrowed",
                })
                .returning();

            await ctx.db
                .update(books)
                .set({ available: Math.max(0, book.available - 1), updatedAt: new Date() })
                .where(eq(books.id, input.bookId));

            // Mark one available copy as borrowed if tracked
            const availCopies = await ctx.db
                .select()
                .from(bookCopies)
                .where(and(eq(bookCopies.bookId, input.bookId), eq(bookCopies.status, "available")));
            if (availCopies[0]) {
                await ctx.db
                    .update(bookCopies)
                    .set({ status: "borrowed", updatedAt: new Date() })
                    .where(eq(bookCopies.id, availCopies[0].id));
            }

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                "ISSUE_BOOK",
                "transactions",
                `Issued "${book.title}" to ${student.name} (due ${dueDate})`
            );
            return txn;
        }),

    returnBook: protectedProcedure
        .input(z.object({ transactionId: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [txn] = await ctx.db.select().from(transactions).where(eq(transactions.id, input.transactionId));
            if (!txn) throw new TRPCError({ code: "NOT_FOUND" });
            if (txn.status !== "borrowed") {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Transaction is already returned." });
            }

            const returnedDate = today();
            const [updated] = await ctx.db
                .update(transactions)
                .set({ status: "returned", dateReturned: returnedDate, updatedAt: new Date() })
                .where(eq(transactions.id, input.transactionId))
                .returning();

            const [book] = await ctx.db.select().from(books).where(eq(books.id, txn.bookId));
            if (book) {
                await ctx.db
                    .update(books)
                    .set({ available: Math.min(book.copies, book.available + 1), updatedAt: new Date() })
                    .where(eq(books.id, txn.bookId));
            }

            // Restore one borrowed copy
            const borrowedCopies = await ctx.db
                .select()
                .from(bookCopies)
                .where(and(eq(bookCopies.bookId, txn.bookId), eq(bookCopies.status, "borrowed")));
            if (borrowedCopies[0]) {
                await ctx.db
                    .update(bookCopies)
                    .set({ status: "available", updatedAt: new Date() })
                    .where(eq(bookCopies.id, borrowedCopies[0].id));
            }

            // Auto-calculate overdue fine if returned after due date
            let generatedFineAmount = 0;
            if (returnedDate > txn.dateDue) {
                const daysLate = countChargeableOverdueDays(txn.dateDue, returnedDate);
                if (daysLate > 0) {
                    const policy = await getBorrowerPolicy(ctx.db, txn.studentId);
                    generatedFineAmount = daysLate * policy.finePerDay;
                    const existingFines = await ctx.db
                        .select()
                        .from(fines)
                        .where(and(eq(fines.transactionId, txn.id), eq(fines.status, "pending")));

                    if (existingFines[0]) {
                        await ctx.db
                            .update(fines)
                            .set({
                                amount: generatedFineAmount.toFixed(2),
                                reason: `Overdue return: ${daysLate} chargeable day(s) late`,
                                updatedAt: new Date(),
                            })
                            .where(eq(fines.id, existingFines[0].id));
                    } else {
                        await ctx.db.insert(fines).values({
                            id: genId(),
                            studentId: txn.studentId,
                            transactionId: txn.id,
                            amount: generatedFineAmount.toFixed(2),
                            reason: `Overdue return: ${daysLate} chargeable day(s) late`,
                            status: "pending",
                        });
                    }
                }
            }

            // Notify next queued reservation if any
            const queued = await ctx.db
                .select()
                .from(reservations)
                .where(and(eq(reservations.bookId, txn.bookId), eq(reservations.status, "active")));
            if (queued[0]) {
                const exp = new Date();
                exp.setHours(exp.getHours() + 48);
                await ctx.db
                    .update(reservations)
                    .set({ status: "available", notifiedAt: new Date(), expiresAt: exp, updatedAt: new Date() })
                    .where(eq(reservations.id, queued[0].id));
            }

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                "RETURN_BOOK",
                "transactions",
                `Returned "${book?.title ?? txn.bookId}"${generatedFineAmount > 0 ? ` (Fine: PHP ${generatedFineAmount.toFixed(2)})` : ""}`
            );

            return { transaction: updated, generatedFineAmount };
        }),

    renew: protectedProcedure
        .input(z.object({ transactionId: z.string(), additionalDays: z.number().int().min(1).max(60).optional() }))
        .mutation(async ({ ctx, input }) => {
            const [txn] = await ctx.db.select().from(transactions).where(eq(transactions.id, input.transactionId));
            if (!txn) throw new TRPCError({ code: "NOT_FOUND" });
            if (txn.status !== "borrowed") {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Cannot renew a returned book." });
            }

            const [policy, pendingFines, otherHolds] = await Promise.all([
                getBorrowerPolicy(ctx.db, txn.studentId),
                getStudentPendingFinesTotal(ctx.db, txn.studentId),
                ctx.db
                    .select()
                    .from(reservations)
                    .where(and(eq(reservations.bookId, txn.bookId), eq(reservations.status, "active"))),
            ]);

            if (pendingFines >= policy.fineBlockThreshold) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Renewal blocked: unpaid fines (PHP ${pendingFines.toFixed(2)}) exceed threshold.`,
                });
            }
            if (txn.renewalCount >= policy.maxRenewals) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Maximum renewals (${policy.maxRenewals}) reached for this loan.`,
                });
            }
            if (otherHolds.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "Cannot renew: another patron has an active reservation for this title.",
                });
            }

            const extDays = input.additionalDays ?? policy.loanDays;
            const newDue = addDays(txn.dateDue, extDays);
            const [updated] = await ctx.db
                .update(transactions)
                .set({ dateDue: newDue, renewalCount: txn.renewalCount + 1, updatedAt: new Date() })
                .where(eq(transactions.id, input.transactionId))
                .returning();

            await recordAudit(ctx.db, ctx.session.user.name, "RENEW_BOOK", "transactions", `Renewed loan ${txn.id} until ${newDue}`);
            return updated;
        }),
});
