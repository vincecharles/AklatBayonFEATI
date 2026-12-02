import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { attendance, users, roles, students } from "@/db/schema";
import { eq, desc, and, isNull } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { today } from "@/lib/dates";

export const attendanceRouter = router({
    list: protectedProcedure
        .input(
            z.object({
                date: z.string().optional(),
                startDate: z.string().optional(),
                endDate: z.string().optional(),
                search: z.string().optional(),
            }).optional()
        )
        .query(async ({ ctx, input }) => {
            const rows = await ctx.db.select().from(attendance).orderBy(desc(attendance.createdAt));
            return rows.filter((a) => {
                if (input?.date && a.date !== input.date) return false;
                if (input?.startDate && a.date && a.date < input.startDate) return false;
                if (input?.endDate && a.date && a.date > input.endDate) return false;
                if (input?.search) {
                    const q = input.search.toLowerCase();
                    const hay = `${a.name} ${a.rfidId ?? ""} ${a.studentId ?? ""} ${a.role ?? ""}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });
        }),

    // Smart RFID card tap: looks up user by RFID (or student number), toggles check-in / check-out for today
    tapRfid: protectedProcedure
        .input(z.object({ identifier: z.string().min(1) }))
        .mutation(async ({ ctx, input }) => {
            const code = input.identifier.trim();
            const now = new Date();
            const dateStr = today();
            const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

            // Match user by rfidId first, else student by studentId
            const [matchedUser] = await ctx.db.select().from(users).where(eq(users.rfidId, code));
            let resolvedName = matchedUser?.name ?? "";
            let resolvedRole = "Visitor";
            const resolvedUserId: string | null = matchedUser?.id ?? null;
            let resolvedStudentNum: string | null = null;
            let resolvedRfid: string | null = matchedUser?.rfidId ?? code;

            if (matchedUser) {
                const [r] = await ctx.db.select().from(roles).where(eq(roles.id, matchedUser.roleId));
                resolvedRole = r?.name ?? "User";
                if (matchedUser.studentId) {
                    const [st] = await ctx.db.select().from(students).where(eq(students.id, matchedUser.studentId));
                    resolvedStudentNum = st?.studentId ?? null;
                }
            } else {
                const [matchedStudent] = await ctx.db.select().from(students).where(eq(students.studentId, code));
                if (!matchedStudent) {
                    throw new TRPCError({
                        code: "NOT_FOUND",
                        message: `RFID card or Student ID "${code}" was not recognized.`,
                    });
                }
                resolvedName = matchedStudent.name;
                resolvedRole = "Student";
                resolvedStudentNum = matchedStudent.studentId;
                resolvedRfid = code;
            }

            // Check if patron already has an open entry today (timeOut is null)
            const openEntries = await ctx.db
                .select()
                .from(attendance)
                .where(and(eq(attendance.date, dateStr), isNull(attendance.timeOut)));

            const existingOpen = openEntries.find(
                (a) =>
                    (resolvedUserId && a.userId === resolvedUserId) ||
                    (resolvedRfid && a.rfidId === resolvedRfid) ||
                    (resolvedStudentNum && a.studentId === resolvedStudentNum)
            );

            if (existingOpen) {
                const [checkedOut] = await ctx.db
                    .update(attendance)
                    .set({ timeOut: hhmm })
                    .where(eq(attendance.id, existingOpen.id))
                    .returning();
                return { mode: "exit" as const, record: checkedOut };
            }

            const [checkedIn] = await ctx.db
                .insert(attendance)
                .values({
                    id: genId(),
                    userId: resolvedUserId,
                    name: resolvedName,
                    rfidId: resolvedRfid,
                    studentId: resolvedStudentNum,
                    role: resolvedRole,
                    date: dateStr,
                    timeIn: hhmm,
                    tapTime: now,
                })
                .returning();

            return { mode: "entry" as const, record: checkedIn };
        }),

    logEntry: protectedProcedure
        .input(
            z.object({
                name: z.string().min(1),
                rfidId: z.string().optional(),
                userId: z.string().optional(),
                studentId: z.string().optional(),
                role: z.string().optional(),
            })
        )
        .mutation(async ({ ctx, input }) => {
            const now = new Date();
            const date = today();
            const timeIn = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
            const [entry] = await ctx.db
                .insert(attendance)
                .values({
                    id: genId(),
                    name: input.name.trim(),
                    rfidId: input.rfidId?.trim() || null,
                    userId: input.userId || null,
                    studentId: input.studentId?.trim() || null,
                    role: input.role || "Student",
                    date,
                    timeIn,
                    tapTime: now,
                })
                .returning();
            return entry;
        }),

    logExit: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const now = new Date();
            const timeOut = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
            const [entry] = await ctx.db
                .update(attendance)
                .set({ timeOut })
                .where(eq(attendance.id, input.id))
                .returning();
            if (!entry) throw new TRPCError({ code: "NOT_FOUND" });
            return entry;
        }),
});
