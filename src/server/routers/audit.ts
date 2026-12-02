import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { auditLogs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { genId } from "@/lib/id";

export const auditRouter = router({
    list: protectedProcedure
        .input(z.object({ limit: z.number().int().min(1).max(500).default(100) }).optional())
        .query(({ ctx, input }) =>
            ctx.db
                .select()
                .from(auditLogs)
                .orderBy(desc(auditLogs.createdAt))
                .limit(input?.limit ?? 100)
        ),

    log: protectedProcedure
        .input(
            z.object({
                user: z.string(),
                action: z.string().max(50),
                entity: z.string().max(100),
                details: z.string().optional(),
            })
        )
        .mutation(async ({ ctx, input }) => {
            const [entry] = await ctx.db
                .insert(auditLogs)
                .values({ id: genId(), ...input, details: input.details ?? null })
                .returning();
            return entry;
        }),
});
