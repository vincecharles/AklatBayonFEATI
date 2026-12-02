import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { reservations, books, students, transactions } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { getBorrowerPolicy, recordAudit } from "../services/borrowing-policy";

export const reservationsRouter = router({
    list: protectedProcedure
        .input(z.object({ studentId: z.string().optional(), bookId: z.string().optional(), status: z.string().optional() }).optional())
        .query(async ({ ctx, input }) => {
            const [rows, allBooks, allStudents] = await Promise.all([
                ctx.db.select().from(reservations).orderBy(desc(reservations.createdAt)),
                ctx.db.select().from(books),
                ctx.db.select().from(students),
            ]);

            const bookMap = new Map(allBooks.map((b) => [b.id, b]));
            const studentMap = new Map(allStudents.map((s) => [s.id, s]));

            return rows
                .filter((r) => {
                    if (input?.studentId && r.studentId !== input.studentId) return false;
                    if (input?.bookId && r.bookId !== input.bookId) return false;
                    if (input?.status && r.status !== input.status) return false;
                    return true;
                })
                .map((r) => {
                    const bk = bookMap.get(r.bookId);
                    const st = studentMap.get(r.studentId);
                    return {
                        ...r,
                        bookTitle: bk?.title ?? "Unknown Book",
                        bookIsbn: bk?.isbn ?? "—",
                        bookAvailable: bk?.available ?? 0,
                        studentName: st?.name ?? "Unknown Student",
                        studentNumber: st?.studentId ?? "—",
                    };
                });
        }),

    create: protectedProcedure
        .input(z.object({ studentId: z.string(), bookId: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [policy, existing, activeLoans] = await Promise.all([
                getBorrowerPolicy(ctx.db, input.studentId),
                ctx.db.select().from(reservations).where(eq(reservations.studentId, input.studentId)),
                ctx.db
                    .select()
                    .from(transactions)
                    .where(
                        and(
                            eq(transactions.studentId, input.studentId),
                            eq(transactions.bookId, input.bookId),
                            eq(transactions.status, "borrowed")
                        )
                    ),
            ]);

            if (activeLoans.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "Patron already has an active loan for this book and cannot place a duplicate hold.",
                });
            }

            const activeCount = existing.filter((r) => r.status === "active" || r.status === "available").length;
            if (activeCount >= policy.maxReservations) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Maximum active reservations (${policy.maxReservations}) reached.`,
                });
            }

            const duplicate = existing.find(
                (r) => r.bookId === input.bookId && (r.status === "active" || r.status === "available")
            );
            if (duplicate) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "An active reservation already exists for this book.",
                });
            }

            const id = genId();
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + policy.reservationExpiryHours);

            const [res] = await ctx.db
                .insert(reservations)
                .values({ id, studentId: input.studentId, bookId: input.bookId, status: "active", expiresAt })
                .returning();

            await recordAudit(ctx.db, ctx.session.user.name, "RESERVE", "reservations", `Reservation ${id} placed`);
            return res;
        }),

    cancel: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [res] = await ctx.db
                .update(reservations)
                .set({ status: "cancelled", updatedAt: new Date() })
                .where(eq(reservations.id, input.id))
                .returning();
            if (!res) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "CANCEL", "reservations", res.id);
            return res;
        }),

    notify: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const expiresAt = new Date();
            expiresAt.setHours(expiresAt.getHours() + 48);
            const [res] = await ctx.db
                .update(reservations)
                .set({ status: "available", notifiedAt: new Date(), expiresAt, updatedAt: new Date() })
                .where(eq(reservations.id, input.id))
                .returning();
            if (!res) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "NOTIFY", "reservations", res.id);
            return res;
        }),

    fulfill: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [res] = await ctx.db
                .update(reservations)
                .set({ status: "fulfilled", updatedAt: new Date() })
                .where(eq(reservations.id, input.id))
                .returning();
            if (!res) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "FULFILL", "reservations", res.id);
            return res;
        }),

    expireStale: protectedProcedure.mutation(async ({ ctx }) => {
        const rows = await ctx.db
            .select()
            .from(reservations)
            .where(and(eq(reservations.status, "available")));
        const now = new Date();
        let expiredCount = 0;

        for (const r of rows) {
            if (r.expiresAt && r.expiresAt < now) {
                await ctx.db
                    .update(reservations)
                    .set({ status: "expired", updatedAt: now })
                    .where(eq(reservations.id, r.id));
                expiredCount++;
            }
        }
        if (expiredCount > 0) {
            await recordAudit(ctx.db, ctx.session.user.name, "EXPIRE_STALE", "reservations", `Expired ${expiredCount} reservation(s)`);
        }
        return { expiredCount };
    }),
});
