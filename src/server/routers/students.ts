import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { students } from "@/db/schema";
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
            const id = genId();
            const [s] = await ctx.db
                .insert(students)
                .values({
                    id,
                    studentId: input.studentId.trim(),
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
            const cleanData = {
                ...input.data,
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
            const [deleted] = await ctx.db.delete(students).where(eq(students.id, input.id)).returning();
            if (deleted) {
                await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "students", `${deleted.name} (${deleted.studentId})`);
            }
            return { success: true };
        }),
});
