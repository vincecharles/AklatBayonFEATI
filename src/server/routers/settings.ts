import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { settings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { genId } from "@/lib/id";
import { recordAudit } from "../services/borrowing-policy";

export const settingsRouter = router({
    list: protectedProcedure.query(({ ctx }) => ctx.db.select().from(settings).orderBy(settings.key)),

    get: protectedProcedure
        .input(z.object({ key: z.string() }))
        .query(async ({ ctx, input }) => {
            const [s] = await ctx.db.select().from(settings).where(eq(settings.key, input.key));
            return s ?? null;
        }),

    set: protectedProcedure
        .input(z.object({ key: z.string(), value: z.string(), label: z.string().optional() }))
        .mutation(async ({ ctx, input }) => {
            const [existing] = await ctx.db.select().from(settings).where(eq(settings.key, input.key));
            if (existing) {
                const [updated] = await ctx.db
                    .update(settings)
                    .set({ value: input.value, ...(input.label ? { label: input.label } : {}) })
                    .where(eq(settings.key, input.key))
                    .returning();
                await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "settings", `${input.key} = ${input.value}`);
                return updated;
            }
            const [created] = await ctx.db
                .insert(settings)
                .values({ id: genId(), key: input.key, value: input.value, label: input.label ?? input.key })
                .returning();
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "settings", `${input.key} = ${input.value}`);
            return created;
        }),

    setBulk: protectedProcedure
        .input(z.array(z.object({ key: z.string(), value: z.string(), label: z.string().optional() })))
        .mutation(async ({ ctx, input }) => {
            const results = [];
            for (const { key, value, label } of input) {
                const [existing] = await ctx.db.select().from(settings).where(eq(settings.key, key));
                if (existing) {
                    const [u] = await ctx.db.update(settings).set({ value }).where(eq(settings.key, key)).returning();
                    results.push(u);
                } else {
                    const [c] = await ctx.db
                        .insert(settings)
                        .values({ id: genId(), key, value, label: label ?? key })
                        .returning();
                    results.push(c);
                }
            }
            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE_BULK", "settings", `Updated ${input.length} policy setting(s)`);
            return results;
        }),
});
