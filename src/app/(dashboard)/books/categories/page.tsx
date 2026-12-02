"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

interface CategoryRow extends Record<string, unknown> {
    id: string;
    name: string;
    description: string | null;
    parentId: string | null;
}

export default function CategoriesPage() {
    const utils = trpc.useUtils();
    const { data: categories = [], isLoading } = trpc.books.listCategories.useQuery();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<CategoryRow | null>(null);
    const [delTarget, setDelTarget] = useState<CategoryRow | null>(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [parentId, setParentId] = useState("");

    const catMap = new Map(categories.map((c) => [c.id, c.name]));

    const createMut = trpc.books.createCategory.useMutation({
        onSuccess: () => {
            toast.success("Category created.");
            utils.books.listCategories.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const updateMut = trpc.books.updateCategory.useMutation({
        onSuccess: () => {
            toast.success("Category updated.");
            utils.books.listCategories.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const deleteMut = trpc.books.deleteCategory.useMutation({
        onSuccess: () => {
            toast.success("Category deleted.");
            utils.books.listCategories.invalidate();
            setDelTarget(null);
        },
        onError: (e) => toast.error(e.message),
    });

    const columns: Column<CategoryRow>[] = [
        { key: "name", label: "Category Name", sortable: true, className: "font-semibold text-white" },
        {
            key: "parentId",
            label: "Parent Category",
            render: (r) => (r.parentId ? catMap.get(r.parentId) ?? "—" : "Top-Level"),
        },
        { key: "description", label: "Description", render: (r) => r.description || "—" },
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Categories</h1>
                    <p className="text-sm text-slate-400">Organize hierarchical subject categories across collections.</p>
                </div>
                <Button
                    onClick={() => {
                        setEditing(null);
                        setName("");
                        setDescription("");
                        setParentId("");
                        setOpen(true);
                    }}
                >
                    + Add Category
                </Button>
            </div>

            <DataTable<CategoryRow>
                columns={columns}
                data={categories as CategoryRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["name", "description"]}
                actions={(row) => (
                    <>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setEditing(row);
                                setName(row.name);
                                setDescription(row.description ?? "");
                                setParentId(row.parentId ?? "");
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

            <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Category" : "Add Category"}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (editing) {
                            updateMut.mutate({ id: editing.id, name, description: description || null, parentId: parentId || null });
                        } else {
                            createMut.mutate({ name, description: description || undefined, parentId: parentId || null });
                        }
                    }}
                    className="space-y-4"
                >
                    <Input label="Category Name" required value={name} onChange={(e) => setName(e.target.value)} />
                    <Select
                        label="Parent Category"
                        value={parentId}
                        onChange={(e) => setParentId(e.target.value)}
                        options={[
                            { value: "", label: "None (Top-Level)" },
                            ...categories.filter((c) => c.id !== editing?.id).map((c) => ({ value: c.id, label: c.name })),
                        ]}
                    />
                    <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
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
                title="Delete Category"
                message={`Delete category "${delTarget?.name}"?`}
                loading={deleteMut.isPending}
            />
        </div>
    );
}
