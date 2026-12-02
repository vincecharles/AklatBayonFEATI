"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

interface PublisherRow extends Record<string, unknown> {
    id: string;
    name: string;
    address: string | null;
    contact: string | null;
}

export default function PublishersPage() {
    const utils = trpc.useUtils();
    const { data: publishers = [], isLoading } = trpc.books.listPublishers.useQuery();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<PublisherRow | null>(null);
    const [delTarget, setDelTarget] = useState<PublisherRow | null>(null);
    const [name, setName] = useState("");
    const [address, setAddress] = useState("");
    const [contact, setContact] = useState("");

    const createMut = trpc.books.createPublisher.useMutation({
        onSuccess: () => {
            toast.success("Publisher added.");
            utils.books.listPublishers.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const updateMut = trpc.books.updatePublisher.useMutation({
        onSuccess: () => {
            toast.success("Publisher updated.");
            utils.books.listPublishers.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const deleteMut = trpc.books.deletePublisher.useMutation({
        onSuccess: () => {
            toast.success("Publisher deleted.");
            utils.books.listPublishers.invalidate();
            setDelTarget(null);
        },
        onError: (e) => toast.error(e.message),
    });

    const columns: Column<PublisherRow>[] = [
        { key: "name", label: "Publisher", sortable: true, className: "font-semibold text-white" },
        { key: "address", label: "Address", render: (r) => r.address || "—" },
        { key: "contact", label: "Contact", render: (r) => r.contact || "—" },
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Publishers</h1>
                    <p className="text-sm text-slate-400">Manage academic and Filipiniana book publishers.</p>
                </div>
                <Button
                    onClick={() => {
                        setEditing(null);
                        setName("");
                        setAddress("");
                        setContact("");
                        setOpen(true);
                    }}
                >
                    + Add Publisher
                </Button>
            </div>

            <DataTable<PublisherRow>
                columns={columns}
                data={publishers as PublisherRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["name", "address", "contact"]}
                actions={(row) => (
                    <>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setEditing(row);
                                setName(row.name);
                                setAddress(row.address ?? "");
                                setContact(row.contact ?? "");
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

            <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Publisher" : "Add Publisher"}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (editing) {
                            updateMut.mutate({ id: editing.id, name, address: address || null, contact: contact || null });
                        } else {
                            createMut.mutate({ name, address: address || undefined, contact: contact || undefined });
                        }
                    }}
                    className="space-y-4"
                >
                    <Input label="Publisher Name" required value={name} onChange={(e) => setName(e.target.value)} />
                    <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
                    <Input label="Contact Phone / Email" value={contact} onChange={(e) => setContact(e.target.value)} />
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
                title="Delete Publisher"
                message={`Delete publisher "${delTarget?.name}"?`}
                loading={deleteMut.isPending}
            />
        </div>
    );
}
