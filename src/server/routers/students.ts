import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { students, transactions, fines, reservations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { assertNoProfanity, recordAudit } from "../services/borrowing-policy";

export const studentsRouter = router({
    list: protectedProcedure
        .input(z.object({ search: z.string().optional(), status: z.string().optional() }).optional())
        .query(async ({ ctx, input }) => {
            const rows = await ctx.db.select().from(students).orderBy(desc(students.createdAt));
            return rows.filter((s) => {
                if (input?.search) {
                    const q = input.search.toLowerCase();
                    if (
                        !s.name.toLowerCase().includes(q) &&
                        !s.studentId.toLowerCase().includes(q) &&
                        !(s.section ?? "").toLowerCase().includes(q)
                    ) {
                        return false;
                    }
                }
                if (input?.status && s.status !== input.status) return false;
                return true;
            });
        }),

    getById: protectedProcedure
        .input(z.object({ id: z.string() }))
        .query(async ({ ctx, input }) => {
            const [s] = await ctx.db.select().from(students).where(eq(students.id, input.id));
            if (!s) throw new TRPCError({ code: "NOT_FOUND" });
            return s;
        }),

    getByStudentId: protectedProcedure
        .input(z.object({ studentId: z.string() }))
        .query(async ({ ctx, input }) => {
            const [s] = await ctx.db.select().from(students).where(eq(students.studentId, input.studentId));
            return s ?? null;
        }),

    create: protectedProcedure
        .input(
            z.object({
                studentId: z.string().min(1).max(50),
                name: z.string().min(1).max(200),
                email: z.string().email().optional().or(z.literal("")),
                gradeLevel: z.string().optional(),
                section: z.string().optional(),
                contact: z.string().optional(),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const cleanStudentNo = input.studentId.trim();
            const [dup] = await ctx.db.select().from(students).where(eq(students.studentId, cleanStudentNo));
            if (dup) {
                throw new TRPCError({
                    code: "CONFLICT",
                    message: `Student ID "${cleanStudentNo}" is already registered to "${dup.name}".`,
                });
            }
            const id = genId();
            const [s] = await ctx.db
                .insert(students)
                .values({
                    id,
                    studentId: cleanStudentNo,
                    name: input.name.trim(),
                    email: input.email?.trim() || null,
                    gradeLevel: input.gradeLevel?.trim() || null,
                    section: input.section?.trim() || null,
                    contact: input.contact?.trim() || null,
                    status: "active",
                })
                .returning();
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "students", `${s.name} (${s.studentId})`);
            return s;
        }),

    update: protectedProcedure
        .input(
            z.object({
                id: z.string(),
                data: z.object({
                    studentId: z.string().min(1).max(50).optional(),
                    name: z.string().min(1).optional(),
                    email: z.string().email().nullable().optional().or(z.literal("")),
                    gradeLevel: z.string().nullable().optional(),
                    section: z.string().nullable().optional(),
                    contact: z.string().nullable().optional(),
                    status: z.enum(["active", "inactive"]).optional(),
                }),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input.data);
            if (input.data.studentId) {
                const cleanNo = input.data.studentId.trim();
                const [dup] = await ctx.db.select().from(students).where(eq(students.studentId, cleanNo));
                if (dup && dup.id !== input.id) {
                    throw new TRPCError({
                        code: "CONFLICT",
                        message: `Student ID "${cleanNo}" is already assigned to "${dup.name}".`,
                    });
                }
            }
            const cleanData = {
                ...input.data,
                ...(input.data.studentId ? { studentId: input.data.studentId.trim() } : {}),
                email: input.data.email === "" ? null : input.data.email,
                updatedAt: new Date(),
            };
            const [s] = await ctx.db
                .update(students)
                .set(cleanData)
                .where(eq(students.id, input.id))
                .returning();
            if (!s) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "students", `${s.name} (${s.studentId})`);
            return s;
        }),

    delete: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [existing] = await ctx.db.select().from(students).where(eq(students.id, input.id));
            if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Student record not found." });

            const [txns, studentFines, studentRes] = await Promise.all([
                ctx.db.select().from(transactions).where(eq(transactions.studentId, input.id)),
                ctx.db.select().from(fines).where(eq(fines.studentId, input.id)),
                ctx.db.select().from(reservations).where(eq(reservations.studentId, input.id)),
            ]);

            const activeLoans = txns.filter((t) => t.status === "borrowed");
            if (activeLoans.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Cannot remove "${existing.name}": ${activeLoans.length} unreturned book(s) still checked out.`,
                });
            }

            const unpaidFines = studentFines.filter((f) => f.status === "pending");
            if (unpaidFines.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Cannot remove "${existing.name}": unsettled library fine(s) remain on account.`,
                });
            }

            // Preserve historical circulation/fine/reservation audit trail by archiving instead of violating FK constraints
            if (txns.length > 0 || studentFines.length > 0 || studentRes.length > 0) {
                await ctx.db
                    .update(students)
                    .set({ status: "inactive", updatedAt: new Date() })
                    .where(eq(students.id, input.id));
                await recordAudit(
                    ctx.db,
                    ctx.session.user.name,
                    "ARCHIVE",
                    "students",
                    `Archived "${existing.name}" (${existing.studentId}) to preserve circulation history`
                );
                return { success: true, archived: true };
            }

            const [deleted] = await ctx.db.delete(students).where(eq(students.id, input.id)).returning();
            if (deleted) {
                await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "students", `${deleted.name} (${deleted.studentId})`);
            }
            return { success: true, archived: false };
        }),
});
