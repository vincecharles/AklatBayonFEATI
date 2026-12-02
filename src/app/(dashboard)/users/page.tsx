"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

interface UserRow extends Record<string, unknown> {
    id: string;
    name: string;
    username: string;
    email: string | null;
    roleId: string;
    roleName: string;
    facultySubtype: string | null;
    rfidId: string | null;
    studentId: string | null;
    status: string;
}

export default function UsersPage() {
    const utils = trpc.useUtils();
    const { data: users = [], isLoading } = trpc.users.list.useQuery();
    const { data: roles = [] } = trpc.users.listRoles.useQuery();

    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<UserRow | null>(null);
    const [form, setForm] = useState({
        name: "",
        username: "",
        password: "",
        email: "",
        roleId: "r3",
        facultySubtype: "",
        rfidId: "",
        status: "active" as "active" | "inactive",
    });

    const createMut = trpc.users.create.useMutation({
        onSuccess: () => {
            toast.success("User account created with bcrypt password hash.");
            utils.users.list.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const updateMut = trpc.users.update.useMutation({
        onSuccess: () => {
            toast.success("User account updated.");
            utils.users.list.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const columns: Column<UserRow>[] = [
        {
            key: "name",
            label: "Name & Username",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-semibold text-white">{r.name}</p>
                    <p className="text-xs text-slate-400">@{r.username} {r.email ? `• ${r.email}` : ""}</p>
                </div>
            ),
        },
        {
            key: "roleName",
            label: "Role",
            sortable: true,
            render: (r) => (
                <div>
                    <span className="text-slate-200 font-medium">{r.roleName}</span>
                    {r.facultySubtype && <p className="text-xs text-slate-400">{r.facultySubtype}</p>}
                </div>
            ),
        },
        {
            key: "rfidId",
            label: "RFID Card ID",
            render: (r) => (
                <span className="font-mono text-xs text-blue-300">{r.rfidId || "Unassigned"}</span>
            ),
        },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Staff &amp; System Accounts</h1>
                    <p className="text-sm text-slate-400">
                        Manage librarian, faculty, administrator, and student accounts and bind RFID card IDs.
                    </p>
                </div>
                <Button
                    onClick={() => {
                        setEditing(null);
                        setForm({
                            name: "",
                            username: "",
                            password: "",
                            email: "",
                            roleId: roles[0]?.id ?? "r3",
                            facultySubtype: "",
                            rfidId: "",
                            status: "active",
                        });
                        setOpen(true);
                    }}
                >
                    + Create Account
                </Button>
            </div>

            <DataTable<UserRow>
                columns={columns}
                data={users as UserRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["name", "username", "roleName", "rfidId"]}
                actions={(row) => (
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            setEditing(row);
                            setForm({
                                name: row.name,
                                username: row.username,
                                password: "",
                                email: row.email ?? "",
                                roleId: row.roleId,
                                facultySubtype: row.facultySubtype ?? "",
                                rfidId: row.rfidId ?? "",
                                status: (row.status as "active" | "inactive") || "active",
                            });
                            setOpen(true);
                        }}
                    >
                        Edit
                    </Button>
                )}
            />

            <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit User Account" : "Create User Account"}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (editing) {
                            updateMut.mutate({
                                id: editing.id,
                                data: {
                                    name: form.name,
                                    email: form.email || null,
                                    roleId: form.roleId,
                                    facultySubtype: form.facultySubtype || null,
                                    rfidId: form.rfidId || null,
                                    status: form.status,
                                },
                            });
                        } else {
                            createMut.mutate({
                                name: form.name,
                                username: form.username,
                                password: form.password,
                                email: form.email || undefined,
                                roleId: form.roleId,
                                facultySubtype: form.facultySubtype || undefined,
                                rfidId: form.rfidId || undefined,
                            });
                        }
                    }}
                    className="space-y-4"
                >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Full Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                        <Input
                            label="Username"
                            required
                            disabled={!!editing}
                            value={form.username}
                            onChange={(e) => setForm({ ...form, username: e.target.value })}
                        />
                        {!editing && (
                            <Input
                                label="Initial Password (min 6 chars)"
                                type="password"
                                required
                                minLength={6}
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                            />
                        )}
                        <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        <Select
                            label="System Role"
                            value={form.roleId}
                            onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                            options={roles.map((r) => ({ value: r.id, label: r.name }))}
                        />
                        <Input
                            label="RFID Card UID"
                            placeholder="e.g. RFID-STAFF-005"
                            value={form.rfidId}
                            onChange={(e) => setForm({ ...form, rfidId: e.target.value })}
                        />
                        <Select
                            label="Faculty Subtype (if Faculty)"
                            value={form.facultySubtype}
                            onChange={(e) => setForm({ ...form, facultySubtype: e.target.value })}
                            options={[
                                { value: "", label: "N/A" },
                                { value: "Teaching", label: "Teaching Faculty" },
                                { value: "Non-Teaching", label: "Non-Teaching Staff" },
                                { value: "Department Chair", label: "Department Chair / Head" },
                            ]}
                        />
                        {editing && (
                            <Select
                                label="Account Status"
                                value={form.status}
                                onChange={(e) => setForm({ ...form, status: e.target.value as "active" | "inactive" })}
                                options={[
                                    { value: "active", label: "Active" },
                                    { value: "inactive", label: "Inactive" },
                                ]}
                            />
                        )}
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={createMut.isPending || updateMut.isPending}>
                            Save Account
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
