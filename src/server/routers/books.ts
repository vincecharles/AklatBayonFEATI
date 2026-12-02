import { z } from "zod";
import { router, protectedProcedure, publicProcedure } from "../trpc";
import {
    books,
    authors,
    publishers,
    categories,
    bookCopies,
    lccClasses,
    transactions,
    reservations,
} from "@/db/schema";
import { eq, desc, and, or, ilike } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { genId } from "@/lib/id";
import { canonicalIsbn, normalizeTitleKey } from "@/lib/isbn";
import { assertNoProfanity, recordAudit } from "../services/borrowing-policy";

interface LocApiItem {
    id?: string;
    title?: string;
    contributor?: string[];
    date?: string;
    subject?: string[];
    aka?: string[];
    number_lccn?: string[];
    shelf_id?: string;
    item?: {
        call_number?: string[];
        contributors?: string[];
        created_published?: string[];
    };
}

export const booksRouter = router({
    // Public OPAC catalog query (accessible without login on /catalog)
    publicCatalog: publicProcedure
        .input(
            z.object({
                search: z.string().optional(),
                categoryId: z.string().optional(),
                lccPrefix: z.string().optional(),
                availableOnly: z.boolean().optional(),
            }).optional()
        )
        .query(async ({ ctx, input }) => {
            const [allBooks, allAuthors, allPublishers, allCategories] = await Promise.all([
                ctx.db.select().from(books).where(eq(books.status, "active")).orderBy(books.title),
                ctx.db.select().from(authors),
                ctx.db.select().from(publishers),
                ctx.db.select().from(categories),
            ]);

            const authorMap = new Map(allAuthors.map((a) => [a.id, a.name]));
            const publisherMap = new Map(allPublishers.map((p) => [p.id, p.name]));
            const categoryMap = new Map(allCategories.map((c) => [c.id, c.name]));

            const enriched = allBooks.map((b) => ({
                ...b,
                authorName: b.authorId ? authorMap.get(b.authorId) ?? "Unknown Author" : "Unknown Author",
                publisherName: b.publisherId ? publisherMap.get(b.publisherId) ?? "Unknown Publisher" : "Unknown Publisher",
                categoryName: b.categoryId ? categoryMap.get(b.categoryId) ?? "Uncategorized" : "Uncategorized",
            }));

            return enriched.filter((b) => {
                if (input?.availableOnly && b.available < 1) return false;
                if (input?.categoryId && b.categoryId !== input.categoryId) return false;
                if (input?.lccPrefix && !(b.callNumber ?? "").toUpperCase().startsWith(input.lccPrefix.toUpperCase())) {
                    return false;
                }
                if (input?.search) {
                    const q = input.search.toLowerCase().trim();
                    const hay = `${b.title} ${b.isbn} ${b.callNumber ?? ""} ${b.authorName} ${b.publisherName} ${b.categoryName}`.toLowerCase();
                    const tokens = q.split(/\s+/).filter(Boolean);
                    if (!tokens.every((t) => hay.includes(t))) return false;
                }
                return true;
            });
        }),

    publicMeta: publicProcedure.query(async ({ ctx }) => {
        const [allCategories, allAuthors, allPublishers, allLcc, activeBooks] = await Promise.all([
            ctx.db.select().from(categories).orderBy(categories.name),
            ctx.db.select().from(authors).orderBy(authors.name),
            ctx.db.select().from(publishers).orderBy(publishers.name),
            ctx.db.select().from(lccClasses).orderBy(lccClasses.letter),
            ctx.db.select().from(books).where(eq(books.status, "active")),
        ]);
        const totalTitles = activeBooks.length;
        const totalVolumes = activeBooks.reduce((s, b) => s + b.copies, 0);
        const availableVolumes = activeBooks.reduce((s, b) => s + b.available, 0);
        return {
            categories: allCategories,
            authors: allAuthors,
            publishers: allPublishers,
            lccClasses: allLcc,
            stats: { totalTitles, totalVolumes, availableVolumes },
        };
    }),

    list: protectedProcedure
        .input(
            z.object({
                search: z.string().optional(),
                status: z.string().optional(),
                categoryId: z.string().optional(),
                authorId: z.string().optional(),
            }).optional()
        )
        .query(async ({ ctx, input }) => {
            const conditions = [];
            if (input?.search) {
                conditions.push(
                    or(
                        ilike(books.title, `%${input.search}%`),
                        ilike(books.isbn, `%${input.search}%`),
                        ilike(books.callNumber, `%${input.search}%`)
                    )
                );
            }
            if (input?.status) conditions.push(eq(books.status, input.status));
            if (input?.categoryId) conditions.push(eq(books.categoryId, input.categoryId));
            if (input?.authorId) conditions.push(eq(books.authorId, input.authorId));

            const [rows, allAuthors, allPublishers, allCategories] = await Promise.all([
                conditions.length > 0
                    ? ctx.db.select().from(books).where(and(...conditions)).orderBy(desc(books.createdAt))
                    : ctx.db.select().from(books).orderBy(desc(books.createdAt)),
                ctx.db.select().from(authors),
                ctx.db.select().from(publishers),
                ctx.db.select().from(categories),
            ]);

            const authorMap = new Map(allAuthors.map((a) => [a.id, a.name]));
            const pubMap = new Map(allPublishers.map((p) => [p.id, p.name]));
            const catMap = new Map(allCategories.map((c) => [c.id, c.name]));

            return rows.map((b) => ({
                ...b,
                authorName: b.authorId ? authorMap.get(b.authorId) ?? "—" : "—",
                publisherName: b.publisherId ? pubMap.get(b.publisherId) ?? "—" : "—",
                categoryName: b.categoryId ? catMap.get(b.categoryId) ?? "—" : "—",
            }));
        }),

    getById: protectedProcedure
        .input(z.object({ id: z.string() }))
        .query(async ({ ctx, input }) => {
            const [book] = await ctx.db.select().from(books).where(eq(books.id, input.id));
            if (!book) throw new TRPCError({ code: "NOT_FOUND", message: "Book not found" });
            return book;
        }),

    create: protectedProcedure
        .input(
            z.object({
                title: z.string().min(1).max(500),
                isbn: z.string().min(5).max(30),
                authorId: z.string().optional(),
                authorNameNew: z.string().optional(),
                publisherId: z.string().optional(),
                publisherNameNew: z.string().optional(),
                categoryId: z.string().optional(),
                callNumber: z.string().max(100).optional(),
                year: z.number().int().min(1400).max(new Date().getFullYear() + 2).optional(),
                copies: z.number().int().min(1).default(1),
                location: z.string().optional(),
                confirmNewEdition: z.boolean().optional(),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);

            const [existingBooks, allPublishers] = await Promise.all([
                ctx.db.select().from(books),
                ctx.db.select().from(publishers),
            ]);

            const incomingCanonIsbn = canonicalIsbn(input.isbn);
            if (!incomingCanonIsbn || incomingCanonIsbn.length < 5) {
                throw new TRPCError({
                    code: "BAD_REQUEST",
                    message: "Please provide a valid ISBN-10, ISBN-13, or LCCN standard number.",
                });
            }

            // 1. Hard Duplicate Check: Exact or ISBN-10 <-> ISBN-13 equivalent ISBN
            const exactIsbnMatch = existingBooks.find(
                (b) => canonicalIsbn(b.isbn) === incomingCanonIsbn
            );
            if (exactIsbnMatch) {
                throw new TRPCError({
                    code: "CONFLICT",
                    message: `Duplicate ISBN: "${exactIsbnMatch.title}" (ISBN ${exactIsbnMatch.isbn}) is already in the catalog. Record additional copies via Incoming Inventory so each physical copy gets a unique Accession Number.`,
                });
            }

            let resolvedAuthorId = input.authorId || null;
            if (!resolvedAuthorId && input.authorNameNew?.trim()) {
                const newAuthId = genId();
                await ctx.db.insert(authors).values({
                    id: newAuthId,
                    name: input.authorNameNew.trim(),
                });
                resolvedAuthorId = newAuthId;
            }

            let resolvedPublisherId = input.publisherId || null;
            if (!resolvedPublisherId && input.publisherNameNew?.trim()) {
                const existingPub = allPublishers.find(
                    (p) => p.name.toLowerCase() === input.publisherNameNew!.trim().toLowerCase()
                );
                if (existingPub) {
                    resolvedPublisherId = existingPub.id;
                } else {
                    const newPubId = genId();
                    await ctx.db.insert(publishers).values({
                        id: newPubId,
                        name: input.publisherNameNew.trim(),
                    });
                    resolvedPublisherId = newPubId;
                }
            }

            // 2. Soft Edition Check (ISO 2108 / RDA): Same Title + Same Publisher, DIFFERENT ISBN
            const normTitle = normalizeTitleKey(input.title);
            const sameWorkDiffIsbn = existingBooks.find(
                (b) =>
                    b.status !== "inactive" &&
                    normalizeTitleKey(b.title) === normTitle &&
                    (resolvedPublisherId ? b.publisherId === resolvedPublisherId : true)
            );

            if (sameWorkDiffIsbn && !input.confirmNewEdition) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `EDITION_CONFIRM_REQUIRED: "${sameWorkDiffIsbn.title}" already exists under ISBN ${sameWorkDiffIsbn.isbn}${
                        sameWorkDiffIsbn.year ? ` (${sameWorkDiffIsbn.year})` : ""
                    }. Under ISO 2108 / RDA rules, a different ISBN from the same publisher indicates a new edition, binding, or volume rather than a duplicate copy. Confirm to catalog this as a separate edition.`,
                });
            }

            const id = genId();
            const [book] = await ctx.db
                .insert(books)
                .values({
                    id,
                    title: input.title.trim(),
                    isbn: input.isbn.trim(),
                    authorId: resolvedAuthorId,
                    publisherId: resolvedPublisherId,
                    categoryId: input.categoryId || null,
                    callNumber: input.callNumber?.trim() || null,
                    year: input.year ?? null,
                    copies: input.copies,
                    available: input.copies,
                    status: "active",
                })
                .returning();

            // Create physical accession copies automatically
            const copyRows = Array.from({ length: input.copies }, (_, idx) => ({
                id: `${genId()}${idx}`,
                bookId: book.id,
                accessionId: `FEATI-${new Date().getFullYear()}-${id.slice(-4).toUpperCase()}-${idx + 1}`,
                sourceLibraryName: "FEATI University Library",
                location: input.location?.trim() || "General Circulation Stacks (4F)",
                condition: "good",
                status: "available",
            }));
            await ctx.db.insert(bookCopies).values(copyRows);

            await recordAudit(
                ctx.db,
                ctx.session.user.name,
                "CREATE",
                "books",
                `${book.title} (ISBN ${book.isbn})${sameWorkDiffIsbn ? " [Distinct Edition]" : ""}`
            );
            return book;
        }),

    update: protectedProcedure
        .input(
            z.object({
                id: z.string(),
                data: z.object({
                    title: z.string().min(1).max(500).optional(),
                    isbn: z.string().min(5).max(30).optional(),
                    authorId: z.string().nullable().optional(),
                    publisherId: z.string().nullable().optional(),
                    categoryId: z.string().nullable().optional(),
                    callNumber: z.string().nullable().optional(),
                    year: z.number().int().nullable().optional(),
                    copies: z.number().int().min(0).optional(),
                    available: z.number().int().min(0).optional(),
                    status: z.enum(["active", "inactive", "lost"]).optional(),
                }),
            })
        )
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input.data);

            const [existing] = await ctx.db.select().from(books).where(eq(books.id, input.id));
            if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Book not found." });

            // Check ISBN uniqueness if ISBN is being changed
            if (input.data.isbn) {
                const targetCanon = canonicalIsbn(input.data.isbn);
                const allBooks = await ctx.db.select().from(books);
                const conflict = allBooks.find(
                    (b) => b.id !== input.id && canonicalIsbn(b.isbn) === targetCanon
                );
                if (conflict) {
                    throw new TRPCError({
                        code: "CONFLICT",
                        message: `Duplicate ISBN: "${conflict.title}" already uses ISBN ${conflict.isbn}.`,
                    });
                }
            }

            // Keep copies & available consistent with active borrowed count
            const currentlyBorrowed = Math.max(0, existing.copies - existing.available);
            const nextCopies = input.data.copies ?? existing.copies;

            if (nextCopies < currentlyBorrowed) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Cannot set total copies (${nextCopies}) below the ${currentlyBorrowed} copy/copies currently borrowed by patrons.`,
                });
            }

            const nextAvailable =
                input.data.available !== undefined
                    ? Math.min(nextCopies - currentlyBorrowed, input.data.available)
                    : Math.max(0, nextCopies - currentlyBorrowed);

            const [book] = await ctx.db
                .update(books)
                .set({
                    ...input.data,
                    copies: nextCopies,
                    available: nextAvailable,
                    updatedAt: new Date(),
                })
                .where(eq(books.id, input.id))
                .returning();

            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "books", `${book.title} (${book.isbn})`);
            return book;
        }),

    delete: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const [[book], bookTxns, bookRes] = await Promise.all([
                ctx.db.select().from(books).where(eq(books.id, input.id)),
                ctx.db.select().from(transactions).where(eq(transactions.bookId, input.id)),
                ctx.db.select().from(reservations).where(eq(reservations.bookId, input.id)),
            ]);
            if (!book) throw new TRPCError({ code: "NOT_FOUND" });

            const activeLoans = bookTxns.filter((t) => t.status === "borrowed");
            if (activeLoans.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Cannot delete "${book.title}" while ${activeLoans.length} copy/copies are currently borrowed by patrons.`,
                });
            }

            // If historical circulation or reservation records exist, archive instead of breaking FK audit history
            if (bookTxns.length > 0 || bookRes.length > 0) {
                await ctx.db
                    .update(books)
                    .set({ status: "inactive", available: 0, updatedAt: new Date() })
                    .where(eq(books.id, input.id));
                await recordAudit(
                    ctx.db,
                    ctx.session.user.name,
                    "ARCHIVE",
                    "books",
                    `Archived "${book.title}" to preserve historical circulation records`
                );
                return { success: true, archived: true };
            }

            await ctx.db.delete(bookCopies).where(eq(bookCopies.bookId, input.id));
            await ctx.db.delete(books).where(eq(books.id, input.id));
            await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "books", book.title);
            return { success: true, archived: false };
        }),

    // Physical book copies (accession items)
    listCopies: protectedProcedure
        .input(z.object({ bookId: z.string().optional() }).optional())
        .query(async ({ ctx, input }) => {
            if (input?.bookId) {
                return ctx.db.select().from(bookCopies).where(eq(bookCopies.bookId, input.bookId)).orderBy(bookCopies.accessionId);
            }
            return ctx.db.select().from(bookCopies).orderBy(desc(bookCopies.createdAt));
        }),

    addCopy: protectedProcedure
        .input(
            z.object({
                bookId: z.string(),
                accessionId: z.string().min(1),
                location: z.string().optional(),
                condition: z.enum(["good", "fair", "poor", "withdrawn"]).default("good"),
            })
        )
        .mutation(async ({ ctx, input }) => {
            const cleanAcc = input.accessionId.trim();
            const [[book], [dupAcc]] = await Promise.all([
                ctx.db.select().from(books).where(eq(books.id, input.bookId)),
                ctx.db.select().from(bookCopies).where(eq(bookCopies.accessionId, cleanAcc)),
            ]);
            if (!book) throw new TRPCError({ code: "NOT_FOUND", message: "Book not found" });
            if (dupAcc) {
                throw new TRPCError({
                    code: "CONFLICT",
                    message: `Duplicate Accession Number: "${cleanAcc}" is already assigned to another physical copy.`,
                });
            }

            const [copy] = await ctx.db
                .insert(bookCopies)
                .values({
                    id: genId(),
                    bookId: input.bookId,
                    accessionId: cleanAcc,
                    sourceLibraryName: "FEATI University Library",
                    location: input.location?.trim() || "General Circulation Stacks (4F)",
                    condition: input.condition,
                    status: input.condition === "withdrawn" ? "withdrawn" : "available",
                })
                .returning();

            if (input.condition !== "withdrawn") {
                await ctx.db
                    .update(books)
                    .set({ copies: book.copies + 1, available: book.available + 1, updatedAt: new Date() })
                    .where(eq(books.id, book.id));
            }
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "book_copies", copy.accessionId);
            return copy;
        }),

    // Authors CRUD
    listAuthors: protectedProcedure.query(({ ctx }) => ctx.db.select().from(authors).orderBy(authors.name)),

    createAuthor: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(200), bio: z.string().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const [created] = await ctx.db
                .insert(authors)
                .values({ id: genId(), name: input.name.trim(), bio: input.bio?.trim() || null })
                .returning();
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "authors", created.name);
            return created;
        }),

    updateAuthor: protectedProcedure
        .input(z.object({ id: z.string(), name: z.string().min(1).max(200), bio: z.string().nullable().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const [updated] = await ctx.db
                .update(authors)
                .set({ name: input.name.trim(), bio: input.bio ?? null, updatedAt: new Date() })
                .where(eq(authors.id, input.id))
                .returning();
            if (!updated) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "authors", updated.name);
            return updated;
        }),

    deleteAuthor: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const linked = await ctx.db.select().from(books).where(eq(books.authorId, input.id));
            if (linked.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Cannot delete author while ${linked.length} cataloged book(s) reference them.`,
                });
            }
            const [deleted] = await ctx.db.delete(authors).where(eq(authors.id, input.id)).returning();
            if (!deleted) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "authors", deleted.name);
            return { success: true };
        }),

    // Publishers CRUD
    listPublishers: protectedProcedure.query(({ ctx }) => ctx.db.select().from(publishers).orderBy(publishers.name)),

    createPublisher: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(200), address: z.string().optional(), contact: z.string().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const [created] = await ctx.db
                .insert(publishers)
                .values({
                    id: genId(),
                    name: input.name.trim(),
                    address: input.address?.trim() || null,
                    contact: input.contact?.trim() || null,
                })
                .returning();
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "publishers", created.name);
            return created;
        }),

    updatePublisher: protectedProcedure
        .input(z.object({ id: z.string(), name: z.string().min(1).max(200), address: z.string().nullable().optional(), contact: z.string().nullable().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const [updated] = await ctx.db
                .update(publishers)
                .set({
                    name: input.name.trim(),
                    address: input.address ?? null,
                    contact: input.contact ?? null,
                    updatedAt: new Date(),
                })
                .where(eq(publishers.id, input.id))
                .returning();
            if (!updated) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "publishers", updated.name);
            return updated;
        }),

    deletePublisher: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const linked = await ctx.db.select().from(books).where(eq(books.publisherId, input.id));
            if (linked.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Cannot delete publisher while ${linked.length} cataloged book(s) reference them.`,
                });
            }
            const [deleted] = await ctx.db.delete(publishers).where(eq(publishers.id, input.id)).returning();
            if (!deleted) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "publishers", deleted.name);
            return { success: true };
        }),

    // Categories CRUD
    listCategories: protectedProcedure.query(({ ctx }) => ctx.db.select().from(categories).orderBy(categories.name)),

    createCategory: protectedProcedure
        .input(z.object({ name: z.string().min(1).max(200), description: z.string().optional(), parentId: z.string().nullable().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const [created] = await ctx.db
                .insert(categories)
                .values({
                    id: genId(),
                    name: input.name.trim(),
                    description: input.description?.trim() || null,
                    parentId: input.parentId || null,
                })
                .returning();
            await recordAudit(ctx.db, ctx.session.user.name, "CREATE", "categories", created.name);
            return created;
        }),

    updateCategory: protectedProcedure
        .input(z.object({ id: z.string(), name: z.string().min(1).max(200), description: z.string().nullable().optional(), parentId: z.string().nullable().optional() }))
        .mutation(async ({ ctx, input }) => {
            assertNoProfanity(input);
            const [updated] = await ctx.db
                .update(categories)
                .set({
                    name: input.name.trim(),
                    description: input.description ?? null,
                    parentId: input.parentId ?? null,
                    updatedAt: new Date(),
                })
                .where(eq(categories.id, input.id))
                .returning();
            if (!updated) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "UPDATE", "categories", updated.name);
            return updated;
        }),

    deleteCategory: protectedProcedure
        .input(z.object({ id: z.string() }))
        .mutation(async ({ ctx, input }) => {
            const linked = await ctx.db.select().from(books).where(eq(books.categoryId, input.id));
            if (linked.length > 0) {
                throw new TRPCError({
                    code: "PRECONDITION_FAILED",
                    message: `Cannot delete category while ${linked.length} cataloged book(s) belong to it.`,
                });
            }
            const [deleted] = await ctx.db.delete(categories).where(eq(categories.id, input.id)).returning();
            if (!deleted) throw new TRPCError({ code: "NOT_FOUND" });
            await recordAudit(ctx.db, ctx.session.user.name, "DELETE", "categories", deleted.name);
            return { success: true };
        }),

    // LCC Classification Browser
    listLccClasses: protectedProcedure.query(({ ctx }) =>
        ctx.db.select().from(lccClasses).orderBy(lccClasses.letter)
    ),

    // Library of Congress (loc.gov) server-side search proxy
    searchLoc: protectedProcedure
        .input(z.object({ query: z.string().min(1), page: z.number().int().min(1).default(1) }))
        .query(async ({ input }) => {
            const url = `https://www.loc.gov/books/?q=${encodeURIComponent(input.query)}&fo=json&c=16&sp=${input.page}`;
            try {
                const res = await fetch(url, {
                    headers: { Accept: "application/json", "User-Agent": "AklatBayon-FEATI-LMS/1.0" },
                    signal: AbortSignal.timeout(8000),
                });
                if (!res.ok) {
                    return { results: [], total: 0, error: `LOC API returned HTTP ${res.status}` };
                }
                const data = (await res.json()) as { results?: LocApiItem[]; pagination?: { total?: number } };
                const mapped = (data.results ?? []).map((item, idx) => {
                    const rawCall = item.item?.call_number?.[0] ?? item.shelf_id ?? "";
                    const rawYear = item.date ?? item.item?.created_published?.[0] ?? "";
                    const yearMatch = rawYear.match(/\b(1[5-9]\d{2}|20\d{2})\b/);
                    const lccn = item.number_lccn?.[0] ?? `LOC-${input.page}-${idx + 1}`;
                    return {
                        locId: item.id ?? lccn,
                        title: item.title ?? "Untitled Record",
                        author: item.contributor?.[0] ?? item.item?.contributors?.[0] ?? "Unknown Author",
                        year: yearMatch ? Number(yearMatch[1]) : null,
                        callNumber: rawCall || "Z1001",
                        isbn: lccn,
                        subjects: (item.subject ?? []).slice(0, 4),
                    };
                });
                return { results: mapped, total: data.pagination?.total ?? mapped.length, error: null };
            } catch {
                return {
                    results: [],
                    total: 0,
                    error: "Unable to reach loc.gov right now. You can retry or encode the book manually.",
                };
            }
        }),

    // AI / Natural-Language Catalog Discovery + Synthesis
    aiDiscovery: publicProcedure
        .input(z.object({ query: z.string().min(1), availableOnly: z.boolean().default(false) }))
        .mutation(async ({ ctx, input }) => {
            const [allBooks, allAuthors, allPublishers, allCategories] = await Promise.all([
                ctx.db.select().from(books).where(eq(books.status, "active")),
                ctx.db.select().from(authors),
                ctx.db.select().from(publishers),
                ctx.db.select().from(categories),
            ]);

            const authorMap = new Map(allAuthors.map((a) => [a.id, a.name]));
            const pubMap = new Map(allPublishers.map((p) => [p.id, p.name]));
            const catMap = new Map(allCategories.map((c) => [c.id, c.name]));

            const stopWords = new Set(["the", "and", "for", "about", "books", "book", "find", "show", "me", "in", "on", "of", "to", "with", "any", "available", "library"]);
            const rawTokens = input.query
                .toLowerCase()
                .replace(/[^a-z0-9\s]/g, " ")
                .split(/\s+/)
                .filter((w) => w.length > 1 && !stopWords.has(w));

            const scored = allBooks
                .map((b) => {
                    const authorName = b.authorId ? authorMap.get(b.authorId) ?? "Unknown" : "Unknown";
                    const publisherName = b.publisherId ? pubMap.get(b.publisherId) ?? "Unknown" : "Unknown";
                    const categoryName = b.categoryId ? catMap.get(b.categoryId) ?? "General" : "General";
                    const fullText = `${b.title} ${authorName} ${categoryName} ${publisherName} ${b.callNumber ?? ""} ${b.isbn}`.toLowerCase();

                    let score = 0;
                    if (fullText.includes(input.query.toLowerCase().trim())) score += 10;
                    for (const t of rawTokens) {
                        if (b.title.toLowerCase().includes(t)) score += 5;
                        if (categoryName.toLowerCase().includes(t)) score += 4;
                        if (authorName.toLowerCase().includes(t)) score += 4;
                        if ((b.callNumber ?? "").toLowerCase().includes(t)) score += 3;
                    }
                    return { ...b, authorName, publisherName, categoryName, score };
                })
                .filter((b) => (input.availableOnly ? b.available > 0 : true))
                .filter((b) => (rawTokens.length === 0 ? true : b.score > 0))
                .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

            const matches = scored.slice(0, 12);
            const availCount = matches.filter((m) => m.available > 0).length;
            const topCategories = Array.from(new Set(matches.map((m) => m.categoryName))).slice(0, 3);

            const synthesis =
                matches.length > 0
                    ? `Found ${matches.length} matching catalog title(s) for "${input.query}", with ${availCount} currently available on shelf across ${topCategories.join(", ")}. Top recommendation: "${matches[0].title}" by ${matches[0].authorName} (LCC: ${matches[0].callNumber ?? "Unassigned"}, ${matches[0].available}/${matches[0].copies} copies available).`
                    : `No exact holdings matched "${input.query}" in the local FEATI catalog. Try broader subject keywords (such as engineering, networks, circuits, history, or literature) or check partner consortium holdings in Library Harvest.`;

            return { matches, synthesis };
        }),
});
