"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

interface FineRow extends Record<string, unknown> {
    id: string;
    studentId: string;
    studentName: string;
    studentNumber: string;
    bookTitle: string;
    amount: string;
    reason: string | null;
    status: string;
}

export default function FinesPage() {
    const utils = trpc.useUtils();
    const { data: fines = [], isLoading } = trpc.fines.list.useQuery();
    const { data: students = [] } = trpc.students.list.useQuery({ status: "active" });

    const [assessOpen, setAssessOpen] = useState(false);
    const [studentId, setStudentId] = useState("");
    const [amount, setAmount] = useState("50");
    const [reason, setReason] = useState("Overdue circulation book");

    const processMut = trpc.fines.processOverdue.useMutation({
        onSuccess: (res) => {
            toast.success(`Overdue scan complete: ${res.processedCount} fine record(s) created or updated.`);
            utils.fines.list.invalidate();
            utils.dashboard.stats.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const createMut = trpc.fines.create.useMutation({
        onSuccess: () => {
            toast.success("Fine assessed.");
            utils.fines.list.invalidate();
            utils.dashboard.stats.invalidate();
            setAssessOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const collectMut = trpc.fines.collect.useMutation({
        onSuccess: () => {
            toast.success("Fine marked as paid.");
            utils.fines.list.invalidate();
            utils.dashboard.stats.invalidate();
        },
    });

    const waiveMut = trpc.fines.waive.useMutation({
        onSuccess: () => {
            toast.info("Fine waived.");
            utils.fines.list.invalidate();
            utils.dashboard.stats.invalidate();
        },
    });

    const pendingTotal = fines
        .filter((f) => f.status === "pending")
        .reduce((s, f) => s + (parseFloat(f.amount) || 0), 0);
    const paidTotal = fines
        .filter((f) => f.status === "paid")
        .reduce((s, f) => s + (parseFloat(f.amount) || 0), 0);

    const columns: Column<FineRow>[] = [
        {
            key: "studentName",
            label: "Borrower",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-semibold text-white">{r.studentName}</p>
                    <p className="text-xs text-slate-400 font-mono">{r.studentNumber}</p>
                </div>
            ),
        },
        { key: "bookTitle", label: "Related Item", sortable: true },
        { key: "reason", label: "Reason", render: (r) => r.reason || "—" },
        {
            key: "amount",
            label: "Amount",
            sortable: true,
            render: (r) => <span className="font-semibold text-amber-300">PHP {Number(r.amount).toFixed(2)}</span>,
        },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Fine Management</h1>
                    <p className="text-sm text-slate-400">
                        Compute overdue fees (excluding Sundays), record counter payments, or waive penalties.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => processMut.mutate()} loading={processMut.isPending}>
                        Scan &amp; Compute Overdue Fines
                    </Button>
                    <Button
                        onClick={() => {
                            setStudentId(students[0]?.id ?? "");
                            setAssessOpen(true);
                        }}
                    >
                        + Assess Manual Fine
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                    <p className="text-xs uppercase text-slate-400 font-semibold">Total Pending Fines</p>
                    <p className="text-2xl font-bold text-amber-400 mt-1">PHP {pendingTotal.toFixed(2)}</p>
                </div>
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                    <p className="text-xs uppercase text-slate-400 font-semibold">Total Collected Fines</p>
                    <p className="text-2xl font-bold text-emerald-400 mt-1">PHP {paidTotal.toFixed(2)}</p>
                </div>
            </div>

            <DataTable<FineRow>
                columns={columns}
                data={fines as FineRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["studentName", "studentNumber", "bookTitle", "reason"]}
                actions={(row) =>
                    row.status === "pending" ? (
                        <>
                            <Button size="sm" onClick={() => collectMut.mutate({ id: row.id })}>
                                Mark Paid
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => waiveMut.mutate({ id: row.id })}>
                                Waive
                            </Button>
                        </>
                    ) : null
                }
            />

            <Modal open={assessOpen} onClose={() => setAssessOpen(false)} title="Assess Library Fine">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        createMut.mutate({ studentId, amount: Number(amount), reason });
                    }}
                    className="space-y-4"
                >
                    <Select
                        label="Student"
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        options={students.map((s) => ({ value: s.id, label: `${s.name} (${s.studentId})` }))}
                    />
                    <Input
                        label="Amount (PHP)"
                        type="number"
                        step="0.01"
                        min="1"
                        required
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                    />
                    <Input
                        label="Reason (e.g. Lost book processing fee PHP 70, Damaged binding)"
                        required
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                    />
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setAssessOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={createMut.isPending}>
                            Save Fine
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
