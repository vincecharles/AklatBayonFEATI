import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { inventoryIncoming, inventoryOutgoing, books, users, bookCopies } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { genId } from "@/lib/id";
import { today } from "@/lib/dates";
import { assertNoProfanity, recordAudit } from "../services/borrowing-policy";

const lineItemSchema = z.object({
    bookId: z.string(),
    title: z.string(),
    quantity: z.number().int().min(1),
    unitPrice: z.number().min(0),
});

export const inventoryRouter = router({
    listIncoming: protectedProcedure.query(async ({ ctx }) => {
        const [rows, allUsers] = await Promise.all([
            ctx.db.select().from(inventoryIncoming).orderBy(desc(inventoryIncoming.createdAt)),
            ctx.db.select().from(users),
        ]);
        const userMap = new Map(allUsers.map((u) => [u.id, u.name]));
        return rows.map((r) => ({
            ...r,
            preparedByName: r.preparedBy ? userMap.get(r.preparedBy) ?? "Staff" : "Staff",
        }));
    }),

    listOutgoing: protectedProcedure.query(async ({ ctx }) => {
        const [rows, allUsers] = await Promise.all([
            ctx.db.select().from(inventoryOutgoing).orderBy(desc(inventoryOutgoing.createdAt)),
            ctx.db.select().from(users),
        ]);
        const userMap = new Map(allUsers.map((u) => [u.id, u.name]));
        return rows.map((r) => ({
            ...r,
            preparedByName: r.preparedBy ? userMap.get(r.preparedBy) ?? "Staff" : "Staff",
        }));
    }),

    createIncoming: protectedProcedure
        .input(
            z.object({
                incomingNumber: z.string().min(1),
                date: z.string().optional(),
                referenceNumber: z.string().optional(),
                purpose: z.string().min(1),
                supplier: z.string().min(1),
                items: z.array(lineItemSchema).min(1),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const enrichedItems = input.items.map((it) => ({
                ...it,
                total: Number((it.quantity * it.unitPrice).toFixed(2)),
            }));
            const grandTotal = enrichedItems.reduce((s, i) => s + i.total, 0).toFixed(2);
            const id = genId();

            const [created] = await ctx.db
                .insert(inventoryIncoming)
                .values({
                    id,
                    incomingNumber: input.incomingNumber.trim(),
                    date: input.date || today(),
                    preparedBy: ctx.session.user.id,
                    referenceNumber: input.referenceNumber?.trim() || null,
                    purpose: input.purpose.trim(),
                    supplier: input.supplier.trim(),
                    items: enrichedItems,
                    grandTotal,
                    status: "completed",
                })
                .returning();

            // Increment book copies & generate accession rows
            for (const it of enrichedItems) {
                const [bk] = await ctx.db.select().from(books).where(eq(books.id, it.bookId));
                if (bk) {
                    await ctx.db
                        .update(books)
                        .set({
                            copies: bk.copies + it.quantity,
                            available: bk.available + it.quantity,
                            updatedAt: new Date(),
                        })
                        .where(eq(books.id, bk.id));

                    const copiesToAdd = Array.from({ length: it.quantity }, (_, idx) => ({
                        id: `${genId()}${idx}`,
                        bookId: bk.id,
                        accessionId: `FEATI-INC-${id.slice(-4).toUpperCase()}-${idx + 1}`,
                        sourceLibraryName: "FEATI University Library",
                        location: "General Circulation Stacks (4F)",
                        condition: "good",
                        status: "available",
                    }));
                    await ctx.db.insert(bookCopies).values(copiesToAdd);
                }
            }

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                "INCOMING_STOCK",
                "inventory_incoming",
                `${created.incomingNumber} from ${created.supplier} (PHP ${grandTotal})`
            );
            return created;
        }),

    createOutgoing: protectedProcedure
        .input(
            z.object({
                outgoingNumber: z.string().min(1),
                date: z.string().optional(),
                referenceNumber: z.string().optional(),
                purpose: z.string().min(1),
                supplier: z.string().optional(),
                items: z.array(lineItemSchema).min(1),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const enrichedItems = input.items.map((it) => ({
                ...it,
                total: Number((it.quantity * it.unitPrice).toFixed(2)),
            }));
            const grandTotal = enrichedItems.reduce((s, i) => s + i.total, 0).toFixed(2);
            const id = genId();

            const [created] = await ctx.db
                .insert(inventoryOutgoing)
                .values({
                    id,
                    outgoingNumber: input.outgoingNumber.trim(),
                    date: input.date || today(),
                    preparedBy: ctx.session.user.id,
                    referenceNumber: input.referenceNumber?.trim() || null,
                    purpose: input.purpose.trim(),
                    supplier: input.supplier?.trim() || "Withdrawn Section",
                    items: enrichedItems,
                    grandTotal,
                    status: "completed",
                })
                .returning();

            for (const it of enrichedItems) {
                const [bk] = await ctx.db.select().from(books).where(eq(books.id, it.bookId));
                if (bk) {
                    await ctx.db
                        .update(books)
                        .set({
                            copies: Math.max(0, bk.copies - it.quantity),
                            available: Math.max(0, bk.available - it.quantity),
                            updatedAt: new Date(),
                        })
                        .where(eq(books.id, bk.id));
                }
            }

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                "OUTGOING_STOCK",
                "inventory_outgoing",
                `${created.outgoingNumber} (${created.purpose})`
            );
            return created;
        }),
});
