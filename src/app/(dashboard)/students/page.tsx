"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal, ConfirmDialog } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

interface StudentRow extends Record<string, unknown> {
    id: string;
    studentId: string;
    name: string;
    email: string | null;
    gradeLevel: string | null;
    section: string | null;
    contact: string | null;
    status: string;
}

export default function StudentsPage() {
    const utils = trpc.useUtils();
    const { data: students = [], isLoading } = trpc.students.list.useQuery();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<StudentRow | null>(null);
    const [delTarget, setDelTarget] = useState<StudentRow | null>(null);
    const [form, setForm] = useState({
        studentId: "",
        name: "",
        email: "",
        gradeLevel: "College",
        section: "",
        contact: "",
        status: "active" as "active" | "inactive",
    });

    const createMut = trpc.students.create.useMutation({
        onSuccess: () => {
            toast.success("Student record created.");
            utils.students.list.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const updateMut = trpc.students.update.useMutation({
        onSuccess: () => {
            toast.success("Student record updated.");
            utils.students.list.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const deleteMut = trpc.students.delete.useMutation({
        onSuccess: (res) => {
            toast.success(
                res.archived
                    ? "Student set to Inactive (historical circulation records preserved)."
                    : "Student deleted."
            );
            utils.students.list.invalidate();
            setDelTarget(null);
        },
        onError: (e) => toast.error(e.message),
    });

    const columns: Column<StudentRow>[] = [
        { key: "studentId", label: "Student No.", sortable: true, className: "font-mono text-xs text-blue-300" },
        { key: "name", label: "Student Name", sortable: true, className: "font-semibold text-white" },
        { key: "section", label: "Program & Section", sortable: true, render: (r) => r.section || "—" },
        { key: "gradeLevel", label: "Year / Level", render: (r) => r.gradeLevel || "—" },
        { key: "email", label: "Email", render: (r) => r.email || "—" },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Students</h1>
                    <p className="text-sm text-slate-400">Manage enrolled FEATI University student borrower profiles.</p>
                </div>
                <Button
                    onClick={() => {
                        setEditing(null);
                        setForm({ studentId: "", name: "", email: "", gradeLevel: "College", section: "BSIT-3A", contact: "", status: "active" });
                        setOpen(true);
                    }}
                >
                    + Register Student
                </Button>
            </div>

            <DataTable<StudentRow>
                columns={columns}
                data={students as StudentRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["studentId", "name", "section", "email"]}
                actions={(row) => (
                    <>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                setEditing(row);
                                setForm({
                                    studentId: row.studentId,
                                    name: row.name,
                                    email: row.email ?? "",
                                    gradeLevel: row.gradeLevel ?? "",
                                    section: row.section ?? "",
                                    contact: row.contact ?? "",
                                    status: (row.status as "active" | "inactive") || "active",
                                });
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

            <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Student" : "Register Student"}>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (editing) {
                            updateMut.mutate({
                                id: editing.id,
                                data: {
                                    studentId: form.studentId,
                                    name: form.name,
                                    email: form.email || null,
                                    gradeLevel: form.gradeLevel || null,
                                    section: form.section || null,
                                    contact: form.contact || null,
                                    status: form.status,
                                },
                            });
                        } else {
                            createMut.mutate({
                                studentId: form.studentId,
                                name: form.name,
                                email: form.email || undefined,
                                gradeLevel: form.gradeLevel || undefined,
                                section: form.section || undefined,
                                contact: form.contact || undefined,
                            });
                        }
                    }}
                    className="space-y-4"
                >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                            label="Student Number"
                            required
                            placeholder="e.g. 2026-0042"
                            value={form.studentId}
                            onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                        />
                        <Input
                            label="Full Name"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                        />
                        <Input
                            label="Program & Section"
                            placeholder="e.g. BSIT-4A, BSAE-3B"
                            value={form.section}
                            onChange={(e) => setForm({ ...form, section: e.target.value })}
                        />
                        <Input
                            label="Year / Level"
                            value={form.gradeLevel}
                            onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })}
                        />
                        <Input
                            label="Email"
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                        <Input
                            label="Contact Number"
                            value={form.contact}
                            onChange={(e) => setForm({ ...form, contact: e.target.value })}
                        />
                        {editing && (
                            <Select
                                label="Status"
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
                            Save Student
                        </Button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={!!delTarget}
                onClose={() => setDelTarget(null)}
                onConfirm={() => delTarget && deleteMut.mutate({ id: delTarget.id })}
                title="Delete Student"
                message={`Delete student record for "${delTarget?.name}"?`}
                loading={deleteMut.isPending}
            />
        </div>
    );
}
