import { initTRPC, TRPCError } from "@trpc/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { ZodError } from "zod";

// ── Context ─────────────────────────────────────────────────────────
export const createTRPCContext = async (opts?: { headers?: Headers }) => {
    const session = await auth();
    return {
        db,
        session,
        headers: opts?.headers,
    };
};

export type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>;

// ── Init tRPC ────────────────────────────────────────────────────────
const t = initTRPC.context<TRPCContext>().create({
    errorFormatter({ shape, error }) {
        return {
            ...shape,
            data: {
                ...shape.data,
                zodError:
                    error.cause instanceof ZodError
                        ? error.cause.flatten()
                        : null,
            },
        };
    },
});

// ── Exports ──────────────────────────────────────────────────────────
export const router = t.router;
export const createCallerFactory = t.createCallerFactory;

/** Any visitor — no auth check */
export const publicProcedure = t.procedure;

/** Must be signed in */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
    if (!ctx.session?.user) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
    }
    return next({
        ctx: {
            ...ctx,
            session: ctx.session,
        },
    });
});
