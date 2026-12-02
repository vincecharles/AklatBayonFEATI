import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import {
    inventoryIncoming,
    inventoryOutgoing,
    books,
    users,
    bookCopies,
    authors,
    publishers,
} from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { today } from "@/lib/dates";
import { canonicalIsbn, normalizeTitleKey } from "@/lib/isbn";
import { assertNoProfanity, recordAudit } from "../services/borrowing-policy";

interface StoredInventoryItem {
    bookId: string;
    title: string;
    isbn?: string;
    quantity: number;
    unitPrice: number;
    total: number;
}

const incomingInputItemSchema = z.object({
    mode: z.enum(["existing", "new_edition"]).default("existing"),
    bookId: z.string().optional(),
    title: z.string().min(1),
    isbn: z.string().optional(),
    authorId: z.string().optional(),
    publisherId: z.string().optional(),
    categoryId: z.string().optional(),
    callNumber: z.string().optional(),
    year: z.number().int().optional(),
    confirmNewEdition: z.boolean().optional(),
    quantity: z.number().int().min(1),
    unitPrice: z.number().min(0),
});

const outgoingInputItemSchema = z.object({
    bookId: z.string().min(1),
    title: z.string().min(1),
    quantity: z.number().int().min(1),
    unitPrice: z.number().min(0),
});

function parseStoredItems(raw: unknown): StoredInventoryItem[] {
    if (!Array.isArray(raw)) return [];
    return raw.map((r) => {
        const obj = r as Record<string, unknown>;
        const qty = Number(obj.quantity) || 1;
        const price = Number(obj.unitPrice ?? obj.unit_price) || 0;
        return {
            bookId: String(obj.bookId ?? obj.book_id ?? ""),
            title: String(obj.title ?? "Book Item"),
            isbn: obj.isbn ? String(obj.isbn) : undefined,
            quantity: qty,
            unitPrice: price,
            total: Number(obj.total ?? qty * price) || 0,
        };
    });
}

export const inventoryRouter = router({
    listIncoming: protectedProcedure.query(async ({ ctx }) => {
        const [rows, allUsers] = await Promise.all([
            ctx.db.select().from(inventoryIncoming).orderBy(desc(inventoryIncoming.createdAt)),
            ctx.db.select().from(users),
        ]);
        const userMap = new Map(allUsers.map((u) => [u.id, u.name]));
        return rows.map((r) => ({
            ...r,
            parsedItems: parseStoredItems(r.items),
            preparedByName: r.preparedBy ? userMap.get(r.preparedBy) ?? "Library Staff" : "Library Staff",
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
            parsedItems: parseStoredItems(r.items),
            preparedByName: r.preparedBy ? userMap.get(r.preparedBy) ?? "Library Staff" : "Library Staff",
        }));
    }),

    createIncoming: protectedProcedure
        .input(
            z.object({
                incomingNumber: z.string().min(1),
                date: z.string().optional(),
                referenceNumber: z.string().min(1, "Delivery Receipt / Reference number is required."),
                purpose: z.string().min(1),
                supplier: z.string().min(1),
                asDraft: z.boolean().default(false),
                items: z.array(incomingInputItemSchema).min(1),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);

            const [existingIncoming, allBooks, allAuthors, allPublishers] = await Promise.all([
                ctx.db.select().from(inventoryIncoming),
                ctx.db.select().from(books),
                ctx.db.select().from(authors),
                ctx.db.select().from(publishers),
            ]);

            const docNo = input.incomingNumber.trim();
            if (existingIncoming.some((r) => r.incomingNumber.toLowerCase() === docNo.toLowerCase())) {
                throw new TRPCError({
                    code: "CONFLICT",
                    message: `Incoming slip number "${docNo}" already exists.`,
                });
            }

            const resolvedLines: StoredInventoryItem[] = [];
            const workingBooks = [...allBooks];

            for (const item of input.items) {
                if (item.mode === "new_edition") {
                    const rawIsbn = (item.isbn ?? "").trim();
                    const canon = canonicalIsbn(rawIsbn);
                    if (canon.length < 5) {
                        throw new TRPCError({
                            code: "BAD_REQUEST",
                            message: `Valid ISBN is required for new catalog item "${item.title}".`,
                        });
                    }

                    // Hard ISBN duplicate guard (ISO 2108)
                    const dupIsbn = workingBooks.find((b) => canonicalIsbn(b.isbn) === canon);
                    if (dupIsbn) {
                        throw new TRPCError({
                            code: "CONFLICT",
                            message: `Duplicate ISBN (${rawIsbn}): "${dupIsbn.title}" is already cataloged under ISBN ${dupIsbn.isbn}. Switch the row mode to "Existing Catalog Title" to add copies under this ISBN.`,
                        });
                    }

                    // Resolve or match Publisher (auto-matching Supplier name if publisherId omitted)
                    let publisherId = item.publisherId || null;
                    if (!publisherId && input.supplier.trim()) {
                        const matchedPub = allPublishers.find(
                            (p) => p.name.toLowerCase() === input.supplier.trim().toLowerCase()
                        );
                        if (matchedPub) {
                            publisherId = matchedPub.id;
                        } else {
                            const newPubId = genId();
                            await ctx.db.insert(publishers).values({
                                id: newPubId,
                                name: input.supplier.trim(),
                            });
                            publisherId = newPubId;
                        }
                    }

                    const authorId = item.authorId || allAuthors[0]?.id || null;

                    // Soft RDA Edition Verification: Same Title + Same Publisher/Supplier, Different ISBN
                    const normTitle = normalizeTitleKey(item.title);
                    const sameWorkDiffIsbn = workingBooks.find(
                        (b) =>
                            b.status !== "inactive" &&
                            normalizeTitleKey(b.title) === normTitle &&
                            (publisherId ? b.publisherId === publisherId : true)
                    );

                    if (sameWorkDiffIsbn && !item.confirmNewEdition) {
                        throw new TRPCError({
                            code: "PRECONDITION_FAILED",
                            message: `Same title & publisher/company already exist under ISBN ${sameWorkDiffIsbn.isbn}${
                                sameWorkDiffIsbn.year ? ` (${sameWorkDiffIsbn.year})` : ""
                            }. Because ${rawIsbn} is a different ISBN, please tick "Confirm Distinct Edition / Binding" on that line item.`,
                        });
                    }

                    // Create the new bibliographic edition (initially 0 copies if draft, or item.quantity if posted)
                    const newBookId = genId();
                    const initialCopies = input.asDraft ? 0 : item.quantity;
                    const [createdBook] = await ctx.db
                        .insert(books)
                        .values({
                            id: newBookId,
                            title: item.title.trim(),
                            isbn: rawIsbn,
                            authorId,
                            publisherId,
                            categoryId: item.categoryId || null,
                            callNumber: item.callNumber?.trim() || null,
                            year: item.year ?? new Date().getFullYear(),
                            copies: initialCopies,
                            available: initialCopies,
                            status: "active",
                        })
                        .returning();

                    workingBooks.push(createdBook);
                    resolvedLines.push({
                        bookId: createdBook.id,
                        title: createdBook.title,
                        isbn: createdBook.isbn,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice,
                        total: Number((item.quantity * item.unitPrice).toFixed(2)),
                    });
                } else {
                    const targetBook = workingBooks.find((b) => b.id === item.bookId);
                    if (!targetBook) {
                        throw new TRPCError({
                            code: "NOT_FOUND",
                            message: `Selected book "${item.title}" was not found in the catalog.`,
                        });
                    }

                    if (!input.asDraft) {
                        await ctx.db
                            .update(books)
                            .set({
                                copies: targetBook.copies + item.quantity,
                                available: targetBook.available + item.quantity,
                                updatedAt: new Date(),
                            })
                            .where(eq(books.id, targetBook.id));
                        targetBook.copies += item.quantity;
                        targetBook.available += item.quantity;
                    }

                    resolvedLines.push({
                        bookId: targetBook.id,
                        title: targetBook.title,
                        isbn: targetBook.isbn,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice,
                        total: Number((item.quantity * item.unitPrice).toFixed(2)),
                    });
                }
            }

            const grandTotal = resolvedLines.reduce((s, i) => s + i.total, 0).toFixed(2);
            const id = genId();
            const status = input.asDraft ? "draft" : "completed";
            const preparedByUserId =
                ctx.session.user.id && ctx.session.user.id !== "guest" ? ctx.session.user.id : null;

            const [created] = await ctx.db
                .insert(inventoryIncoming)
                .values({
                    id,
                    incomingNumber: docNo,
                    date: input.date || today(),
                    preparedBy: preparedByUserId,
                    referenceNumber: input.referenceNumber.trim(),
                    purpose: input.purpose.trim(),
                    supplier: input.supplier.trim(),
                    items: resolvedLines,
                    grandTotal,
                    status,
                })
                .returning();

            // Generate physical accession numbers if posted immediately
            if (!input.asDraft) {
                for (let lineIdx = 0; lineIdx < resolvedLines.length; lineIdx++) {
                    const line = resolvedLines[lineIdx];
                    const copiesToAdd = Array.from({ length: line.quantity }, (_, copyIdx) => ({
                        id: `${genId()}${lineIdx}${copyIdx}`,
                        bookId: line.bookId,
                        accessionId: `FEATI-INC-${id.slice(-4).toUpperCase()}-${lineIdx + 1}-${copyIdx + 1}`,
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
                input.asDraft ? "DRAFT_INCOMING" : "INCOMING_STOCK",
                "inventory_incoming",
                `${created.incomingNumber} (${status.toUpperCase()}) from ${created.supplier} · PHP ${grandTotal}`
            );
            return created;
        }),

    postIncoming: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [rec] = await ctx.db
                .select()
                .from(inventoryIncoming)
                .where(eq(inventoryIncoming.id, input.id));
            if (!rec) throw new TRPCError({ code: "NOT_FOUND" });
            if (rec.status !== "draft") {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "Only draft incoming records can be posted.",
                });
            }

            const lines = parseStoredItems(rec.items);
            for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
                const line = lines[lineIdx];
                const [bk] = await ctx.db.select().from(books).where(eq(books.id, line.bookId));
                if (bk) {
                    await ctx.db
                        .update(books)
                        .set({
                            copies: bk.copies + line.quantity,
                            available: bk.available + line.quantity,
                            updatedAt: new Date(),
                        })
                        .where(eq(books.id, bk.id));

                    const copiesToAdd = Array.from({ length: line.quantity }, (_, copyIdx) => ({
                        id: `${genId()}${lineIdx}${copyIdx}`,
                        bookId: bk.id,
                        accessionId: `FEATI-INC-${rec.id.slice(-4).toUpperCase()}-${lineIdx + 1}-${copyIdx + 1}`,
                        sourceLibraryName: "FEATI University Library",
                        location: "General Circulation Stacks (4F)",
                        condition: "good",
                        status: "available",
                    }));
                    await ctx.db.insert(bookCopies).values(copiesToAdd);
                }
            }

            const [updated] = await ctx.db
                .update(inventoryIncoming)
                .set({ status: "completed", updatedAt: new Date() })
                .where(eq(inventoryIncoming.id, input.id))
                .returning();

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                "POST_INCOMING",
                "inventory_incoming",
                `Posted ${rec.incomingNumber}: stock incremented`
            );
            return updated;
        }),

    voidIncoming: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [rec] = await ctx.db
                .select()
                .from(inventoryIncoming)
                .where(eq(inventoryIncoming.id, input.id));
            if (!rec) throw new TRPCError({ code: "NOT_FOUND" });
            if (rec.status === "voided") {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Record is already voided." });
            }

            if (rec.status === "completed") {
                const lines = parseStoredItems(rec.items);
                // Aggregate per bookId first to validate shelf stock before reversing
                const neededByBook = new Map<string, { qty: number; title: string }>();
                for (const l of lines) {
                    const prev = neededByBook.get(l.bookId);
                    neededByBook.set(l.bookId, {
                        qty: (prev?.qty ?? 0) + l.quantity,
                        title: l.title,
                    });
                }

                for (const [bookId, req] of neededByBook.entries()) {
                    const [bk] = await ctx.db.select().from(books).where(eq(books.id, bookId));
                    if (bk && bk.available < req.qty) {
                        throw new TRPCError({
                            code: "PRECONDITION_FAILED",
                            message: `Cannot void ${rec.incomingNumber}: "${bk.title}" only has ${bk.available} copy/copies on shelf (need ${req.qty} to reverse because copies are currently borrowed).`,
                        });
                    }
                }

                for (const [bookId, req] of neededByBook.entries()) {
                    const [bk] = await ctx.db.select().from(books).where(eq(books.id, bookId));
                    if (bk) {
                        await ctx.db
                            .update(books)
                            .set({
                                copies: Math.max(0, bk.copies - req.qty),
                                available: Math.max(0, bk.available - req.qty),
                                updatedAt: new Date(),
                            })
                            .where(eq(books.id, bk.id));
                    }
                }
            }

            const [updated] = await ctx.db
                .update(inventoryIncoming)
                .set({ status: "voided", updatedAt: new Date() })
                .where(eq(inventoryIncoming.id, input.id))
                .returning();

            await recordAudit(ctx.db, ctx.session.user.name, "VOID_INCOMING", "inventory_incoming", `Voided ${rec.incomingNumber}`);
            return updated;
        }),

    createOutgoing: protectedProcedure
        .input(
            z.object({
                outgoingNumber: z.string().min(1),
                date: z.string().optional(),
                referenceNumber: z.string().min(1, "Reference / Authorization number is required."),
                purpose: z.string().min(1),
                supplier: z.string().optional(),
                asDraft: z.boolean().default(false),
                items: z.array(outgoingInputItemSchema).min(1),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);

            const [existingOutgoing, allBooks] = await Promise.all([
                ctx.db.select().from(inventoryOutgoing),
                ctx.db.select().from(books),
            ]);

            const docNo = input.outgoingNumber.trim();
            if (existingOutgoing.some((r) => r.outgoingNumber.toLowerCase() === docNo.toLowerCase())) {
                throw new TRPCError({
                    code: "CONFLICT",
                    message: `Outgoing slip number "${docNo}" already exists.`,
                });
            }

            const bookMap = new Map(allBooks.map((b) => [b.id, b]));

            // Aggregate quantities per bookId so split rows cannot bypass available stock check
            const requestedByBook = new Map<string, number>();
            for (const it of input.items) {
                requestedByBook.set(it.bookId, (requestedByBook.get(it.bookId) ?? 0) + it.quantity);
            }

            if (!input.asDraft) {
                for (const [bookId, totalReq] of requestedByBook.entries()) {
                    const bk = bookMap.get(bookId);
                    if (!bk) {
                        throw new TRPCError({ code: "NOT_FOUND", message: "Selected book not found." });
                    }
                    if (totalReq > bk.available) {
                        const borrowedNow = Math.max(0, bk.copies - bk.available);
                        throw new TRPCError({
                            code: "PRECONDITION_FAILED",
                            message: `Insufficient shelf stock for "${bk.title}" (ISBN ${bk.isbn}): trying to withdraw ${totalReq}, only ${bk.available} available on shelf (${borrowedNow} currently borrowed by patrons).`,
                        });
                    }
                }
            }

            const enrichedItems: StoredInventoryItem[] = input.items.map((it) => {
                const bk = bookMap.get(it.bookId);
                return {
                    bookId: it.bookId,
                    title: bk?.title ?? it.title,
                    isbn: bk?.isbn,
                    quantity: it.quantity,
                    unitPrice: it.unitPrice,
                    total: Number((it.quantity * it.unitPrice).toFixed(2)),
                };
            });

            const grandTotal = enrichedItems.reduce((s, i) => s + i.total, 0).toFixed(2);
            const id = genId();
            const status = input.asDraft ? "draft" : "completed";
            const preparedByUserId =
                ctx.session.user.id && ctx.session.user.id !== "guest" ? ctx.session.user.id : null;

            const [created] = await ctx.db
                .insert(inventoryOutgoing)
                .values({
                    id,
                    outgoingNumber: docNo,
                    date: input.date || today(),
                    preparedBy: preparedByUserId,
                    referenceNumber: input.referenceNumber.trim(),
                    purpose: input.purpose.trim(),
                    supplier: input.supplier?.trim() || "Withdrawn / Condemned Section",
                    items: enrichedItems,
                    grandTotal,
                    status,
                })
                .returning();

            if (!input.asDraft) {
                for (const [bookId, totalReq] of requestedByBook.entries()) {
                    const bk = bookMap.get(bookId)!;
                    await ctx.db
                        .update(books)
                        .set({
                            copies: Math.max(0, bk.copies - totalReq),
                            available: Math.max(0, bk.available - totalReq),
                            updatedAt: new Date(),
                        })
                        .where(eq(books.id, bk.id));

                    // Mark corresponding available physical copies as withdrawn
                    const availCopies = await ctx.db
                        .select()
                        .from(bookCopies)
                        .where(and(eq(bookCopies.bookId, bk.id), eq(bookCopies.status, "available")));
                    for (const cp of availCopies.slice(0, totalReq)) {
                        await ctx.db
                            .update(bookCopies)
                            .set({ status: "withdrawn", condition: "withdrawn", updatedAt: new Date() })
                            .where(eq(bookCopies.id, cp.id));
                    }
                }
            }

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                input.asDraft ? "DRAFT_OUTGOING" : "OUTGOING_STOCK",
                "inventory_outgoing",
                `${created.outgoingNumber} (${status.toUpperCase()} · ${created.purpose})`
            );
            return created;
        }),

    postOutgoing: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [rec] = await ctx.db
                .select()
                .from(inventoryOutgoing)
                .where(eq(inventoryOutgoing.id, input.id));
            if (!rec) throw new TRPCError({ code: "NOT_FOUND" });
            if (rec.status !== "draft") {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: "Only draft outgoing records can be posted.",
                });
            }

            const lines = parseStoredItems(rec.items);
            const requestedByBook = new Map<string, number>();
            for (const l of lines) {
                requestedByBook.set(l.bookId, (requestedByBook.get(l.bookId) ?? 0) + l.quantity);
            }

            for (const [bookId, totalReq] of requestedByBook.entries()) {
                const [bk] = await ctx.db.select().from(books).where(eq(books.id, bookId));
                if (!bk || bk.available < totalReq) {
                    throw new TRPCError({
                        code: "PRECONDITION_FAILED",
                        message: `Insufficient shelf stock for "${bk?.title ?? "Unknown"}": only ${
                            bk?.available ?? 0
                        } available on shelf (need ${totalReq}).`,
                    });
                }
            }

            for (const [bookId, totalReq] of requestedByBook.entries()) {
                const [bk] = await ctx.db.select().from(books).where(eq(books.id, bookId));
                if (bk) {
                    await ctx.db
                        .update(books)
                        .set({
                            copies: Math.max(0, bk.copies - totalReq),
                            available: Math.max(0, bk.available - totalReq),
                            updatedAt: new Date(),
                        })
                        .where(eq(books.id, bk.id));

                    const availCopies = await ctx.db
                        .select()
                        .from(bookCopies)
                        .where(and(eq(bookCopies.bookId, bk.id), eq(bookCopies.status, "available")));
                    for (const cp of availCopies.slice(0, totalReq)) {
                        await ctx.db
                            .update(bookCopies)
                            .set({ status: "withdrawn", condition: "withdrawn", updatedAt: new Date() })
                            .where(eq(bookCopies.id, cp.id));
                    }
                }
            }

            const [updated] = await ctx.db
                .update(inventoryOutgoing)
                .set({ status: "completed", updatedAt: new Date() })
                .where(eq(inventoryOutgoing.id, input.id))
                .returning();

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                "POST_OUTGOING",
                "inventory_outgoing",
                `Posted ${rec.outgoingNumber}: stock deducted`
            );
            return updated;
        }),

    voidOutgoing: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [rec] = await ctx.db
                .select()
                .from(inventoryOutgoing)
                .where(eq(inventoryOutgoing.id, input.id));
            if (!rec) throw new TRPCError({ code: "NOT_FOUND" });
            if (rec.status === "voided") {
                throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Record is already voided." });
            }

            if (rec.status === "completed") {
                const lines = parseStoredItems(rec.items);
                for (const l of lines) {
                    const [bk] = await ctx.db.select().from(books).where(eq(books.id, l.bookId));
                    if (bk) {
                        await ctx.db
                            .update(books)
                            .set({
                                copies: bk.copies + l.quantity,
                                available: bk.available + l.quantity,
                                updatedAt: new Date(),
                            })
                            .where(eq(books.id, bk.id));

                        const withdrawnCopies = await ctx.db
                            .select()
                            .from(bookCopies)
                            .where(and(eq(bookCopies.bookId, bk.id), eq(bookCopies.status, "withdrawn")));
                        for (const cp of withdrawnCopies.slice(0, l.quantity)) {
                            await ctx.db
                                .update(bookCopies)
                                .set({ status: "available", condition: "good", updatedAt: new Date() })
                                .where(eq(bookCopies.id, cp.id));
                        }
                    }
                }
            }

            const [updated] = await ctx.db
                .update(inventoryOutgoing)
                .set({ status: "voided", updatedAt: new Date() })
                .where(eq(inventoryOutgoing.id, input.id))
                .returning();

            await recordAudit(ctx.db, ctx.session.user.name, "VOID_OUTGOING", "inventory_outgoing", `Voided ${rec.outgoingNumber}`);
            return updated;
        }),
});
