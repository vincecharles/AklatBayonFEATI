import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { users, roles, attendance, inventoryIncoming, inventoryOutgoing } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import bcrypt from "bcryptjs";
import { genId } from "@/lib/id";
import { assertNoProfanity, recordAudit } from "../services/borrowing-policy";

export const usersRouter = router({
    list: protectedProcedure
        .input(
            z.object({
                search: z.string().optional(),
                status: z.string().optional(),
                roleId: z.string().optional(),
            }).optional()
        )
        .query(async ({ ctx, input }) => {
            const [rows, allRoles] = await Promise.all([
                ctx.db
                    .select({
                        id: users.id,
                        name: users.name,
                        username: users.username,
                        email: users.email,
                        roleId: users.roleId,
                        facultySubtype: users.facultySubtype,
                        rfidId: users.rfidId,
                        studentId: users.studentId,
                        status: users.status,
                        createdAt: users.createdAt,
                        updatedAt: users.updatedAt,
                    })
                    .from(users)
                    .orderBy(desc(users.createdAt)),
                ctx.db.select().from(roles),
            ]);

            const roleMap = new Map(allRoles.map((r) => [r.id, r.name]));

            return rows
                .filter((u) => {
                    if (input?.search) {
                        const q = input.search.toLowerCase();
                        if (
                            !u.name.toLowerCase().includes(q) &&
                            !u.username.toLowerCase().includes(q) &&
                            !(u.rfidId ?? "").toLowerCase().includes(q)
                        ) {
                            return false;
                        }
                    }
                    if (input?.status && u.status !== input.status) return false;
                    if (input?.roleId && u.roleId !== input.roleId) return false;
                    return true;
                })
                .map((u) => ({
                    ...u,
                    roleName: roleMap.get(u.roleId) ?? "User",
                }));
        }),

    getById: protectedProcedure
        .input(z.object({ id: z.string() }))
        .query(async ({ ctx, input }) => {
            const [user] = await ctx.db
                .select({
                    id: users.id,
                    name: users.name,
                    username: users.username,
                    email: users.email,
                    roleId: users.roleId,
                    facultySubtype: users.facultySubtype,
                    rfidId: users.rfidId,
                    studentId: users.studentId,
                    status: users.status,
                    createdAt: users.createdAt,
                    updatedAt: users.updatedAt,
                })
                .from(users)
                .where(eq(users.id, input.id));
            if (!user) throw new TRPCError({ code: "NOT_FOUND" });
            return user;
        }),

    create: protectedProcedure
        .input(
            z.object({
                name: z.string().min(1).max(200),
                username: z.string().min(3).max(100),
                password: z.string().min(6),
                email: z.string().email().optional().or(z.literal("")),
                roleId: z.string(),
                facultySubtype: z.string().optional(),
                rfidId: z.string().optional(),
                studentId: z.string().optional(),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const cleanUsername = input.username.trim();
            const [dupUser] = await ctx.db.select().from(users).where(eq(users.username, cleanUsername));
            if (dupUser) {
                throw new TRPCError({ code: "CONFLICT", message: `Username "@${cleanUsername}" is already taken.` });
            }
            if (input.rfidId?.trim()) {
                const [dupRfid] = await ctx.db.select().from(users).where(eq(users.rfidId, input.rfidId.trim()));
                if (dupRfid) {
                    throw new TRPCError({
                        code: "CONFLICT",
                        message: `RFID card "${input.rfidId.trim()}" is already bound to "${dupRfid.name}".`,
                    });
                }
            }
            const hashedPassword = await bcrypt.hash(input.password, 12);
            const id = genId();
            const [user] = await ctx.db
                .insert(users)
                .values({
                    id,
                    name: input.name.trim(),
                    username: cleanUsername,
                    password: hashedPassword,
                    email: input.email?.trim() || null,
                    roleId: input.roleId,
                    facultySubtype: input.facultySubtype?.trim() || null,
                    rfidId: input.rfidId?.trim() || null,
                    studentId: input.studentId?.trim() || null,
                    status: "active",
                })
                .returning();

            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "users", `${user.name} (@${user.username})`);
            const safe = { ...user };
            delete (safe as { password?: string }).password;
            return safe;
        }),

    update: protectedProcedure
        .input(
            z.object({
                id: z.string(),
                data: z.object({
                    name: z.string().min(1).max(200).optional(),
                    email: z.string().email().nullable().optional().or(z.literal("")),
                    roleId: z.string().optional(),
                    facultySubtype: z.string().nullable().optional(),
                    rfidId: z.string().nullable().optional(),
                    studentId: z.string().nullable().optional(),
                    status: z.enum(["active", "inactive"]).optional(),
                }),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input.data);
            const [user] = await ctx.db
                .update(users)
                .set({
                    ...input.data,
                    email: input.data.email === "" ? null : input.data.email,
                    rfidId: input.data.rfidId === "" ? null : input.data.rfidId,
                    studentId: input.data.studentId === "" ? null : input.data.studentId,
                    updatedAt: new Date(),
                })
                .where(eq(users.id, input.id))
                .returning();
            if (!user) throw new TRPCError({ code: "NOT_FOUND" });

            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "users", `${user.name} (@${user.username})`);
            const safe = { ...user };
            delete (safe as { password?: string }).password;
            return safe;
        }),

    changePassword: protectedProcedure
        .input(
            z.object({
                id: z.string(),
                newPassword: z.string().min(6),
            })
        )
        .mutation(async ({ ctx, input }) => {
            const hashed = await bcrypt.hash(input.newPassword, 12);
            await ctx.db
                .update(users)
                .set({ password: hashed, updatedAt: new Date() })
                .where(eq(users.id, input.id));
            await recordAudit(ctx.db, ctx.session.user.name, "CHANGE_PASSWORD", "users", `Updated password for user ${input.id}`);
            return { success: true };
        }),

    delete: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            if (input.id === ctx.session.user.id) {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "You cannot delete your own active account." });
            }
            const [existing] = await ctx.db.select().from(users).where(eq(users.id, input.id));
            if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "User not found." });

            const [attRows, incRows, outRows] = await Promise.all([
                ctx.db.select().from(attendance).where(eq(attendance.userId, input.id)),
                ctx.db.select().from(inventoryIncoming).where(eq(inventoryIncoming.preparedBy, input.id)),
                ctx.db.select().from(inventoryOutgoing).where(eq(inventoryOutgoing.preparedBy, input.id)),
            ]);

            if (attRows.length > 0 || incRows.length > 0 || outRows.length > 0) {
                await ctx.db
                    .update(users)
                    .set({ status: "inactive", updatedAt: new Date() })
                    .where(eq(users.id, input.id));
                await recordAudit(
                    ctx.db,
                    ctx.session.user.name,
                    "ARCHIVE",
                    "users",
                    `Archived @${existing.username} to preserve attendance/inventory audit logs`
                );
                return { success: true, archived: true };
            }

            const [deleted] = await ctx.db.delete(users).where(eq(users.id, input.id)).returning();
            if (deleted) {
                await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "users", deleted.username);
            }
            return { success: true, archived: false };
        }),

    listRoles: protectedProcedure.query(({ ctx }) => ctx.db.select().from(roles).orderBy(roles.name)),
});
