import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { fines, transactions, students, books } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { today } from "@/lib/dates";
import {
    assertNoProfanity,
    countChargeableOverdueDays,
    getBorrowerPolicy,
    recordAudit,
} from "../services/borrowing-policy";

export const finesRouter = router({
    list: protectedProcedure
        .input(z.object({ studentId: z.string().optional(), status: z.string().optional() }).optional())
        .query(async ({ ctx, input }) => {
            const [rows, allStudents, allTxns, allBooks] = await Promise.all([
                ctx.db.select().from(fines).orderBy(desc(fines.createdAt)),
                ctx.db.select().from(students),
                ctx.db.select().from(transactions),
                ctx.db.select().from(books),
            ]);

            const studentMap = new Map(allStudents.map((s) => [s.id, s]));
            const txnMap = new Map(allTxns.map((t) => [t.id, t]));
            const bookMap = new Map(allBooks.map((b) => [b.id, b]));

            return rows
                .filter((f) => {
                    if (input?.studentId && f.studentId !== input.studentId) return false;
                    if (input?.status && f.status !== input.status) return false;
                    return true;
                })
                .map((f) => {
                    const st = studentMap.get(f.studentId);
                    const txn = f.transactionId ? txnMap.get(f.transactionId) : undefined;
                    const bk = txn ? bookMap.get(txn.bookId) : undefined;
                    return {
                        ...f,
                        studentName: st?.name ?? "Unknown Student",
                        studentNumber: st?.studentId ?? "—",
                        bookTitle: bk?.title ?? "Manual Assessment",
                    };
                });
        }),

    create: protectedProcedure
        .input(
            z.object({
                studentId: z.string(),
                transactionId: z.string().optional(),
                amount: z.number().positive(),
                reason: z.string().optional(),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const id = genId();
            const [fine] = await ctx.db
                .insert(fines)
                .values({
                    id,
                    studentId: input.studentId,
                    transactionId: input.transactionId ?? null,
                    amount: input.amount.toFixed(2),
                    reason: input.reason?.trim() ?? null,
                    status: "pending",
                })
                .returning();
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "fines", `Assessed PHP ${fine.amount}`);
            return fine;
        }),

    collect: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [fine] = await ctx.db
                .update(fines)
                .set({ status: "paid", updatedAt: new Date() })
                .where(eq(fines.id, input.id))
                .returning();
            if (!fine) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "COLLECT_FINE", "fines", `Collected PHP ${fine.amount} (Fine ${fine.id})`);
            return fine;
        }),

    waive: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [fine] = await ctx.db
                .update(fines)
                .set({ status: "waived", updatedAt: new Date() })
                .where(eq(fines.id, input.id))
                .returning();
            if (!fine) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "WAIVE_FINE", "fines", `Waived PHP ${fine.amount} (Fine ${fine.id})`);
            return fine;
        }),

    processOverdue: protectedProcedure.mutation(async ({ ctx }) => {
        const activeTxns = await ctx.db
            .select()
            .from(transactions)
            .where(eq(transactions.status, "borrowed"));
        const todayStr = today();
        let createdOrUpdated = 0;

        for (const txn of activeTxns) {
            if (txn.dateDue >= todayStr) continue;
            const daysLate = countChargeableOverdueDays(txn.dateDue, todayStr);
            if (daysLate <= 0) continue;

            const policy = await getBorrowerPolicy(ctx.db, txn.studentId);
            const amount = (daysLate * policy.finePerDay).toFixed(2);
            const reason = `Overdue loan: ${daysLate} chargeable day(s) past ${txn.dateDue}`;

            const existing = await ctx.db
                .select()
                .from(fines)
                .where(and(eq(fines.transactionId, txn.id), eq(fines.status, "pending")));

            if (existing[0]) {
                if (existing[0].amount !== amount) {
                    await ctx.db
                        .update(fines)
                        .set({ amount, reason, updatedAt: new Date() })
                        .where(eq(fines.id, existing[0].id));
                    createdOrUpdated++;
                }
            } else {
                await ctx.db.insert(fines).values({
                    id: genId(),
                    studentId: txn.studentId,
                    transactionId: txn.id,
                    amount,
                    reason,
                    status: "pending",
                });
                createdOrUpdated++;
            }
        }

        await recordAudit(ctx.db, ctx.session.user.name, "PROCESS_OVERDUE", "fines", `Processed ${createdOrUpdated} overdue fine record(s)`);
        return { processedCount: createdOrUpdated };
    }),
});
