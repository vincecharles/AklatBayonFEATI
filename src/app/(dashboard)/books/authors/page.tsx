"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

interface AuthorRow extends Record<string, unknown> {
    id: string;
    name: string;
    bio: string | null;
}

export default function AuthorsPage() {
    const utils = trpc.useUtils();
    const { data: authors = [], isLoading } = trpc.books.listAuthors.useQuery();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<AuthorRow | null>(null);
    const [delTarget, setDelTarget] = useState<AuthorRow | null>(null);
    const [name, setName] = useState("");
    const [bio, setBio] = useState("");

    const createMut = trpc.books.createAuthor.useMutation({
        onSuccess: () => {
            toast.success("Author created.");
            utils.books.listAuthors.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const updateMut = trpc.books.updateAuthor.useMutation({
        onSuccess: () => {
            toast.success("Author updated.");
            utils.books.listAuthors.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const deleteMut = trpc.books.deleteAuthor.useMutation({
        onSuccess: () => {
            toast.success("Author removed.");
            utils.books.listAuthors.invalidate();
            setDelTarget(null);
        },
        onError: (e) => toast.error(e.message),
    });

    const columns: Column<AuthorRow>[] = [
        { key: "name", label: "Author Name", sortable: true, className: "font-semibold text-white" },
        { key: "bio", label: "Biography / Notes", render: (r) => r.bio || "—" },
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Authors</h1>
                    <p className="text-sm text-slate-400">Manage catalog author authority records.</p>
                </div>
                <Button
                    onClick={() => {
                        setEditing(null);
                        setName("");
                        setBio("");
                        setOpen(true);
                    }}
                >
                    + Add Author
                </Button>
            </div>

            <DataTable<AuthorRow>
                columns={columns}
                data={authors as AuthorRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["name", "bio"]}
                actions={(row) => (
                    <>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setEditing(row);
                                setName(row.name);
                                setBio(row.bio ?? "");
                                setOpen(true);
                            }}
                        >
                            Edit
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-400" onClick={() => setDelTarget(row)}>
                            Delete
                        </Button>
                    </>
                )}
            />

            <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Author" : "New Author"}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (editing) updateMut.mutate({ id: editing.id, name, bio: bio || null });
                        else createMut.mutate({ name, bio: bio || undefined });
                    }}
                    className="space-y-4"
                >
                    <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
                    <Textarea label="Biography / Notes" value={bio} onChange={(e) => setBio(e.target.value)} />
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
                            Save
                        </Button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={!!delTarget}
                onClose={() => setDelTarget(null)}
                onConfirm={() => delTarget && deleteMut.mutate({ id: delTarget.id })}
                title="Delete Author"
                message={`Delete author "${delTarget?.name}"?`}
                loading={deleteMut.isPending}
            />
        </div>
    );
}
