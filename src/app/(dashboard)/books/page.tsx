"use client";

import { useState } from "react";
import Link from "next/link";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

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

    const createMut = trpc.books.create.useMutation({
        onSuccess: () => {
            toast.success("Book added to catalog with physical accession copies.");
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
            setModalOpen(false);
        },
        onError: (e) => toast.error(e.message),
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
        onSuccess: () => {
            toast.success("Book deleted.");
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
                    <p className="text-xs text-slate-400">{r.authorName} • {r.publisherName}</p>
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
                    <h1 className="text-2xl font-bold text-white">Book Masterfile</h1>
                    <p className="text-sm text-slate-400">
                        Manage bibliographic records, LCC call numbers, and accession copies.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link
                        href="/books/loc-search"
                        className="inline-flex items-center px-4 h-10 rounded-xl border border-slate-700 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                    >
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
                searchFields={["title", "isbn", "authorName", "callNumber", "categoryName"]}
                searchPlaceholder="Search title, ISBN, author, or LCC call number..."
                actions={(row) => (
                    <>
                        <Button size="sm" variant="outline" onClick={() => setCopiesBook(row)}>
                            Copies ({row.copies})
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>
                            Edit
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-400" onClick={() => setDeleteTarget(row)}>
                            Delete
                        </Button>
                    </>
                )}
            />

            {/* Create / Edit Modal */}
            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editing ? "Edit Book Record" : "Add New Book to Catalog"}
                size="lg"
            >
                <form onSubmit={handleSave} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <Input
                                label="Book Title"
                                required
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                            />
                        </div>
                        <Input
                            label="ISBN (ISBN-10 or ISBN-13)"
                            required
                            value={form.isbn}
                            onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                        />
                        <Input
                            label="LCC Call Number"
                            placeholder="e.g. QA76.76.D47 M37 2008"
                            value={form.callNumber}
                            onChange={(e) => setForm({ ...form, callNumber: e.target.value })}
                        />
                        <Select
                            label="Author"
                            value={form.authorId}
                            onChange={(e) => setForm({ ...form, authorId: e.target.value })}
                            options={[{ value: "", label: "— Select Author —" }, ...authors.map((a) => ({ value: a.id, label: a.name }))]}
                        />
                        <Select
                            label="Publisher"
                            value={form.publisherId}
                            onChange={(e) => setForm({ ...form, publisherId: e.target.value })}
                            options={[{ value: "", label: "— Select Publisher —" }, ...publishers.map((p) => ({ value: p.id, label: p.name }))]}
                        />
                        <Select
                            label="Category"
                            value={form.categoryId}
                            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                            options={[{ value: "", label: "— Select Category —" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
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
                                onChange={(e) => setForm({ ...form, status: e.target.value as "active" | "inactive" | "lost" })}
                                options={[
                                    { value: "active", label: "Active" },
                                    { value: "inactive", label: "Inactive" },
                                    { value: "lost", label: "Lost" },
                                ]}
                            />
                        )}
                    </div>
                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                        <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
                            {editing ? "Save Changes" : "Create Book"}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Physical Copies / Accession Modal */}
            <Modal
                open={!!copiesBook}
                onClose={() => setCopiesBook(null)}
                title={`Accession Copies — ${copiesBook?.title ?? ""}`}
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
                        className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-800/40 p-3.5 rounded-xl border border-slate-800"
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

                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-xl">
                        {copyRows.length === 0 ? (
                            <p className="p-6 text-center text-sm text-slate-500">No physical copies encoded yet.</p>
                        ) : (
                            copyRows.map((cp) => (
                                <div key={cp.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                                    <div>
                                        <p className="font-mono font-semibold text-white">{cp.accessionId}</p>
                                        <p className="text-xs text-slate-400">
                                            {cp.location} • {cp.sourceLibraryName}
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
                title="Delete Book"
                message={`Are you sure you want to remove "${deleteTarget?.title}" from the catalog?`}
                confirmLabel="Delete"
                loading={deleteMut.isPending}
            />
        </div>
    );
}
