"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { canonicalIsbn, normalizeTitleKey } from "@/lib/isbn";

interface BookRow extends Record<string, unknown> {
    id: string;
    title: string;
    isbn: string;
    authorId: string | null;
    publisherId: string | null;
    categoryId: string | null;
    authorName: string;
    publisherName: string;
    categoryName: string;
    callNumber: string | null;
    year: number | null;
    copies: number;
    available: number;
    status: string;
}

export default function BooksPage() {
    const utils = trpc.useUtils();
    const { data: books = [], isLoading } = trpc.books.list.useQuery();
    const { data: authors = [] } = trpc.books.listAuthors.useQuery();
    const { data: publishers = [] } = trpc.books.listPublishers.useQuery();
    const { data: categories = [] } = trpc.books.listCategories.useQuery();

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<BookRow | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<BookRow | null>(null);
    const [copiesBook, setCopiesBook] = useState<BookRow | null>(null);
    const [newAccession, setNewAccession] = useState("");
    const [newLocation, setNewLocation] = useState("General Circulation Stacks (4F)");
    const [confirmNewEdition, setConfirmNewEdition] = useState(false);

    const [form, setForm] = useState({
        title: "",
        isbn: "",
        authorId: "",
        publisherId: "",
        categoryId: "",
        callNumber: "",
        year: String(new Date().getFullYear()),
        copies: "1",
        status: "active" as "active" | "inactive" | "lost",
    });

    const { data: copyRows = [] } = trpc.books.listCopies.useQuery(
        { bookId: copiesBook?.id },
        { enabled: !!copiesBook }
    );

    // Live ISO 2108 / RDA Duplicate & Edition Advisor inside Add/Edit Modal
    const duplicateCheck = useMemo(() => {
        const canon = canonicalIsbn(form.isbn);
        const normTitle = normalizeTitleKey(form.title);

        const exactIsbn =
            canon.length >= 5
                ? books.find((b) => b.id !== editing?.id && canonicalIsbn(b.isbn) === canon)
                : undefined;

        const sameTitleAndPubDiffIsbn =
            !editing && !exactIsbn && normTitle.length >= 2
                ? books.find(
                      (b) =>
                          b.status !== "inactive" &&
                          normalizeTitleKey(b.title) === normTitle &&
                          (form.publisherId ? b.publisherId === form.publisherId : true) &&
                          canonicalIsbn(b.isbn) !== canon
                  )
                : undefined;

        return { exactIsbn, sameTitleAndPubDiffIsbn };
    }, [books, editing, form.isbn, form.title, form.publisherId]);

    const createMut = trpc.books.create.useMutation({
        onSuccess: () => {
            toast.success("Book added to catalog with physical accession copies.");
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
            setModalOpen(false);
        },
        onError: (e) => toast.error(e.message.replace(/^EDITION_CONFIRM_REQUIRED:\s*/, "")),
    });

    const updateMut = trpc.books.update.useMutation({
        onSuccess: () => {
            toast.success("Book record updated.");
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
            setModalOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const deleteMut = trpc.books.delete.useMutation({
        onSuccess: (res) => {
            if (res.archived) {
                toast.info("Book has circulation history and was marked Inactive to preserve audit records.");
            } else {
                toast.success("Book deleted from catalog.");
            }
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
            setDeleteTarget(null);
        },
        onError: (e) => toast.error(e.message),
    });

    const addCopyMut = trpc.books.addCopy.useMutation({
        onSuccess: () => {
            toast.success("Accession copy added.");
            setNewAccession("");
            utils.books.listCopies.invalidate();
            utils.books.list.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const openCreate = () => {
        setEditing(null);
        setConfirmNewEdition(false);
        setForm({
            title: "",
            isbn: "",
            authorId: authors[0]?.id ?? "",
            publisherId: publishers[0]?.id ?? "",
            categoryId: categories[0]?.id ?? "",
            callNumber: "",
            year: String(new Date().getFullYear()),
            copies: "1",
            status: "active",
        });
        setModalOpen(true);
    };

    const openEdit = (row: BookRow) => {
        setEditing(row);
        setConfirmNewEdition(false);
        setForm({
            title: row.title,
            isbn: row.isbn,
            authorId: row.authorId ?? "",
            publisherId: row.publisherId ?? "",
            categoryId: row.categoryId ?? "",
            callNumber: row.callNumber ?? "",
            year: row.year ? String(row.year) : "",
            copies: String(row.copies),
            status: (row.status as "active" | "inactive" | "lost") || "active",
        });
        setModalOpen(true);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        if (duplicateCheck.exactIsbn) {
            toast.error(
                `Duplicate ISBN (${duplicateCheck.exactIsbn.isbn}). Use Incoming Inventory to add copies to "${duplicateCheck.exactIsbn.title}".`
            );
            return;
        }
        if (duplicateCheck.sameTitleAndPubDiffIsbn && !confirmNewEdition) {
            toast.warning("Please tick the edition confirmation checkbox below before saving this new ISBN.");
            return;
        }

        if (editing) {
            updateMut.mutate({
                id: editing.id,
                data: {
                    title: form.title,
                    isbn: form.isbn,
                    authorId: form.authorId || null,
                    publisherId: form.publisherId || null,
                    categoryId: form.categoryId || null,
                    callNumber: form.callNumber || null,
                    year: form.year ? Number(form.year) : null,
                    copies: Number(form.copies) || 1,
                    status: form.status,
                },
            });
        } else {
            createMut.mutate({
                title: form.title,
                isbn: form.isbn,
                authorId: form.authorId || undefined,
                publisherId: form.publisherId || undefined,
                categoryId: form.categoryId || undefined,
                callNumber: form.callNumber || undefined,
                year: form.year ? Number(form.year) : undefined,
                copies: Number(form.copies) || 1,
                confirmNewEdition,
            });
        }
    };

    const columns: Column<BookRow>[] = [
        {
            key: "title",
            label: "Title & Author",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-semibold text-white">{r.title}</p>
                    <p className="text-xs text-slate-400">
                        {r.authorName} · {r.publisherName}
                        {r.year ? ` (${r.year})` : ""}
                    </p>
                </div>
            ),
        },
        { key: "isbn", label: "ISBN", sortable: true, className: "font-mono text-xs" },
        {
            key: "callNumber",
            label: "LCC Call No.",
            sortable: true,
            render: (r) => (
                <span className="px-2 py-0.5 rounded bg-slate-800 text-blue-300 font-mono text-xs">
                    {r.callNumber || "Unassigned"}
                </span>
            ),
        },
        { key: "categoryName", label: "Category", sortable: true },
        {
            key: "available",
            label: "Availability",
            render: (r) => (
                <span className={`font-semibold ${r.available > 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {r.available} / {r.copies}
                </span>
            ),
        },
        {
            key: "status",
            label: "Status",
            render: (r) => <StatusBadge status={r.status} />,
        },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="astral-page-title flex items-center gap-2">
                        <span className="material-symbols-outlined text-[#7c3aed]">inventory</span>
                        Book Masterfile
                    </h1>
                    <p className="astral-page-subtitle">
                        Manage bibliographic records (ISO 2108 ISBN edition control), LCC call numbers, and accession copies.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link href="/books/loc-search" className="astral-btn astral-btn-outline">
                        <span className="material-symbols-outlined text-base">account_balance</span>
                        Import from LOC
                    </Link>
                    <Button onClick={openCreate}>+ Add Book</Button>
                </div>
            </div>

            <DataTable<BookRow>
                columns={columns}
                data={books as BookRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["title", "isbn", "authorName", "publisherName", "callNumber", "categoryName"]}
                searchPlaceholder="Search title, ISBN, author, publisher, or LCC..."
                actions={(row) => (
                    <>
                        <Button size="sm" variant="outline" onClick={() => setCopiesBook(row)}>
                            Copies ({row.copies})
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>
                            Edit
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => setDeleteTarget(row)}>
                            Delete
                        </Button>
                    </>
                )}
            />

            {/* Create / Edit Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editing ? "Edit Bibliographic Record" : "Add New Bibliographic Record"}
                size="lg"
            >
                <form onSubmit={handleSave} className="space-y-4">
                    {/* Hard Duplicate ISBN Alert */}
                    {duplicateCheck.exactIsbn && (
                        <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-xs space-y-1">
                            <p className="font-bold text-red-500 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-base">block</span>
                                Duplicate ISBN Blocked (ISO 2108)
                            </p>
                            <p style={{ color: "var(--ab-on-surface)" }}>
                                This ISBN (including ISBN-10 / ISBN-13 equivalence) already belongs to{" "}
                                <strong>{duplicateCheck.exactIsbn.title}</strong> ({duplicateCheck.exactIsbn.isbn}). To add more copies of this exact edition, record an{" "}
                                <Link href="/inventory" className="underline font-semibold text-[#7c3aed]">
                                    Incoming Delivery
                                </Link>{" "}
                                so each copy gets a unique Accession Number.
                            </p>
                        </div>
                    )}

                    {/* Soft Edition Alert: Same Title + Same Publisher, Different ISBN */}
                    {duplicateCheck.sameTitleAndPubDiffIsbn && (
                        <div className="p-3.5 rounded-xl border border-amber-500/35 bg-amber-500/10 text-xs space-y-2">
                            <p className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-base">warning</span>
                                RDA / ISO 2108 Edition Verification (Same Title &amp; Publisher, Different ISBN)
                            </p>
                            <p style={{ color: "var(--ab-on-surface)" }}>
                                <strong>{duplicateCheck.sameTitleAndPubDiffIsbn.title}</strong> from{" "}
                                <strong>{duplicateCheck.sameTitleAndPubDiffIsbn.publisherName}</strong> already exists under ISBN{" "}
                                <code className="font-mono">{duplicateCheck.sameTitleAndPubDiffIsbn.isbn}</code>
                                {duplicateCheck.sameTitleAndPubDiffIsbn.year
                                    ? ` (${duplicateCheck.sameTitleAndPubDiffIsbn.year})`
                                    : ""}
                                . Because the ISBN is different, Philippine RDA cataloging treats this as a{" "}
                                <strong>separate edition, binding (hardbound/paperback), or volume</strong> rather than a duplicate copy.
                            </p>
                            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none font-semibold">
                                <input
                                    type="checkbox"
                                    checked={confirmNewEdition}
                                    onChange={(e) => setConfirmNewEdition(e.target.checked)}
                                    className="w-4 h-4 rounded accent-[#7c3aed]"
                                />
                                <span style={{ color: "var(--ab-on-surface)" }}>
                                    Confirm this is a distinct edition, format/binding, or volume with its own ISBN
                                </span>
                            </label>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <Input
                                label="Book Title"
                                required
                                value={form.title}
                                onChange={(e) => {
                                    setForm({ ...form, title: e.target.value });
                                    setConfirmNewEdition(false);
                                }}
                            />
                        </div>
                        <Input
                            label="ISBN (ISBN-10 or ISBN-13)"
                            required
                            value={form.isbn}
                            onChange={(e) => {
                                setForm({ ...form, isbn: e.target.value });
                                setConfirmNewEdition(false);
                            }}
                        />
                        <Input
                            label="LCC Call Number"
                            placeholder="e.g. QA76.76.D47 M37 2024"
                            value={form.callNumber}
                            onChange={(e) => setForm({ ...form, callNumber: e.target.value })}
                        />
                        <Select
                            label="Author"
                            value={form.authorId}
                            onChange={(e) => setForm({ ...form, authorId: e.target.value })}
                            options={[
                                { value: "", label: "Select Author" },
                                ...authors.map((a) => ({ value: a.id, label: a.name })),
                            ]}
                        />
                        <Select
                            label="Publisher"
                            value={form.publisherId}
                            onChange={(e) => {
                                setForm({ ...form, publisherId: e.target.value });
                                setConfirmNewEdition(false);
                            }}
                            options={[
                                { value: "", label: "Select Publisher" },
                                ...publishers.map((p) => ({ value: p.id, label: p.name })),
                            ]}
                        />
                        <Select
                            label="Category"
                            value={form.categoryId}
                            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                            options={[
                                { value: "", label: "Select Category" },
                                ...categories.map((c) => ({ value: c.id, label: c.name })),
                            ]}
                        />
                        <Input
                            label="Publication Year"
                            type="number"
                            value={form.year}
                            onChange={(e) => setForm({ ...form, year: e.target.value })}
                        />
                        <Input
                            label="Total Copies"
                            type="number"
                            min={1}
                            required
                            value={form.copies}
                            onChange={(e) => setForm({ ...form, copies: e.target.value })}
                        />
                        {editing && (
                            <Select
                                label="Status"
                                value={form.status}
                                onChange={(e) =>
                                    setForm({ ...form, status: e.target.value as "active" | "inactive" | "lost" })
                                }
                                options={[
                                    { value: "active", label: "Active" },
                                    { value: "inactive", label: "Inactive / Withdrawn" },
                                    { value: "lost", label: "Lost" },
                                ]}
                            />
                        )}
                    </div>
                    <div
                        className="flex justify-end gap-2 pt-3 border-t"
                        style={{ borderColor: "var(--ab-outline)" }}
                    >
                        <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={
                                Boolean(duplicateCheck.exactIsbn) ||
                                (Boolean(duplicateCheck.sameTitleAndPubDiffIsbn) && !confirmNewEdition)
                            }
                            loading={createMut.isPending || updateMut.isPending}
                        >
                            {editing ? "Save Changes" : "Create Book"}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Physical Copies / Accession Modal */}
            <Modal
                open={!!copiesBook}
                onClose={() => setCopiesBook(null)}
                title={`Accession Copies: ${copiesBook?.title ?? ""}`}
                size="lg"
            >
                <div className="space-y-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!copiesBook || !newAccession.trim()) return;
                            addCopyMut.mutate({
                                bookId: copiesBook.id,
                                accessionId: newAccession,
                                location: newLocation,
                            });
                        }}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl border"
                        style={{
                            background: "var(--ab-surface-low)",
                            borderColor: "var(--ab-outline)",
                        }}
                    >
                        <Input
                            placeholder="Accession No. (e.g. FEATI-2026-0099)"
                            value={newAccession}
                            onChange={(e) => setNewAccession(e.target.value)}
                            required
                        />
                        <Input
                            placeholder="Shelf Location"
                            value={newLocation}
                            onChange={(e) => setNewLocation(e.target.value)}
                        />
                        <Button type="submit" loading={addCopyMut.isPending}>
                            + Add Accession Copy
                        </Button>
                    </form>

                    <div
                        className="max-h-72 overflow-y-auto divide-y border rounded-xl"
                        style={{ borderColor: "var(--ab-outline)" }}
                    >
                        {copyRows.length === 0 ? (
                            <p className="p-6 text-center text-sm text-slate-500">
                                No physical copies encoded yet.
                            </p>
                        ) : (
                            copyRows.map((cp) => (
                                <div key={cp.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                                    <div>
                                        <p className="font-mono font-semibold" style={{ color: "var(--ab-on-surface)" }}>
                                            {cp.accessionId}
                                        </p>
                                        <p className="text-xs" style={{ color: "var(--ab-on-surface-dim)" }}>
                                            {cp.location} · {cp.sourceLibraryName}
                                        </p>
                                    </div>
                                    <StatusBadge status={cp.status} />
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                open={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => deleteTarget && deleteMut.mutate({ id: deleteTarget.id })}
                title="Remove Bibliographic Record"
                message={`Remove "${deleteTarget?.title}"? Note: If historical borrowing records exist, the system will safely archive it as Inactive to preserve audit history.`}
                confirmLabel="Confirm"
                loading={deleteMut.isPending}
            />
        </div>
    );
}
