import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { roles, permissions, rolePermissions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { assertNoProfanity, recordAudit } from "../services/borrowing-policy";

export const rolesRouter = router({
    list: protectedProcedure.query(({ ctx }) => ctx.db.select().from(roles).orderBy(roles.name)),

    listPermissions: protectedProcedure.query(({ ctx }) =>
        ctx.db.select().from(permissions).orderBy(permissions.group, permissions.label)
    ),

    getRolePermissions: protectedProcedure
        .input(z.object({ roleId: z.string() }))
        .query(async ({ ctx, input }) => {
            const rows = await ctx.db
                .select({ permissionId: rolePermissions.permissionId })
                .from(rolePermissions)
                .where(eq(rolePermissions.roleId, input.roleId));
            return rows.map((r) => r.permissionId);
        }),

    setRolePermissions: protectedProcedure
        .input(z.object({ roleId: z.string(), permissionIds: z.array(z.string()) }))
        .mutation(async ({ ctx, input }) => {
            await ctx.db.delete(rolePermissions).where(eq(rolePermissions.roleId, input.roleId));
            if (input.permissionIds.length > 0) {
                await ctx.db.insert(rolePermissions).values(
                    input.permissionIds.map((pid) => ({
                        roleId: input.roleId,
                        permissionId: pid,
                    }))
                );
            }
            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE_PERMS", "roles", `Updated permissions for role ${input.roleId}`);
            return { success: true };
        }),

    create: protectedProcedure
        .input(z.object({ name: z.string().min(1), description: z.string().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const id = genId();
            const [role] = await ctx.db
                .insert(roles)
                .values({ id, name: input.name.trim(), description: input.description?.trim() ?? null })
                .returning();
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "roles", role.name);
            return role;
        }),

    update: protectedProcedure
        .input(z.object({ id: z.string(), name: z.string().min(1).optional(), description: z.string().nullable().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const { id, ...data } = input;
            const [role] = await ctx.db
                .update(roles)
                .set({ ...data, updatedAt: new Date() })
                .where(eq(roles.id, id))
                .returning();
            if (!role) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "roles", role.name);
            return role;
        }),

    delete: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [deleted] = await ctx.db.delete(roles).where(eq(roles.id, input.id)).returning();
            if (deleted) {
                await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "roles", deleted.name);
            }
            return { success: true };
        }),
});
