"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Select } from "@/components/ui/input";

interface MyFineRow extends Record<string, unknown> {
    id: string;
    bookTitle: string;
    amount: string;
    reason: string | null;
    status: string;
    createdAt: Date | string;
}

export default function MyFinesPage() {
    const { data: session } = useSession();
    const linkedStudentId = session?.user?.studentId ?? "";
    const [selectedStudentId, setSelectedStudentId] = useState("");
    const effectiveStudentId = linkedStudentId || selectedStudentId;

    const { data: students = [] } = trpc.students.list.useQuery(
        { status: "active" },
        { enabled: !linkedStudentId }
    );

    const { data: fines = [], isLoading } = trpc.fines.list.useQuery(
        { studentId: effectiveStudentId },
        { enabled: Boolean(effectiveStudentId) }
    );

    const { data: policy } = trpc.circulation.previewPolicy.useQuery(
        { studentId: effectiveStudentId },
        { enabled: Boolean(effectiveStudentId) }
    );

    const pendingTotal = fines
        .filter((f) => f.status === "pending")
        .reduce((sum, f) => sum + (parseFloat(f.amount) || 0), 0);
    const paidTotal = fines
        .filter((f) => f.status === "paid")
        .reduce((sum, f) => sum + (parseFloat(f.amount) || 0), 0);

    const columns: Column<MyFineRow>[] = [
        {
            key: "bookTitle",
            label: "Item / Assessment",
            sortable: true,
            render: (r) => <span className="font-semibold text-white">{r.bookTitle}</span>,
        },
        {
            key: "reason",
            label: "Assessment Details",
            render: (r) => r.reason || "Overdue circulation fine",
        },
        {
            key: "amount",
            label: "Amount",
            sortable: true,
            render: (r) => <span className="font-semibold text-amber-300">PHP {Number(r.amount).toFixed(2)}</span>,
        },
        {
            key: "status",
            label: "Status",
            render: (r) => <StatusBadge status={r.status} />,
        },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">My Library Fines</h1>
                <p className="text-sm text-slate-400">
                    Review unpaid overdue balances, settled receipts, and FEATI University Library clearance status.
                </p>
            </div>

            {!linkedStudentId && (
                <div className="bg-blue-950/40 border border-blue-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-sm font-semibold text-blue-200">
                            Staff Account View ({session?.user?.roleName})
                        </p>
                        <p className="text-xs text-blue-300/80 mt-0.5">
                            Select a patron record to view how their personal fine statement appears in self-service.
                        </p>
                    </div>
                    <div className="w-full sm:w-72">
                        <Select
                            value={selectedStudentId}
                            onChange={(e) => setSelectedStudentId(e.target.value)}
                            options={[
                                { value: "", label: "Select patron record..." },
                                ...students.map((s) => ({
                                    value: s.id,
                                    label: `${s.name} (${s.studentId})`,
                                })),
                            ]}
                        />
                    </div>
                </div>
            )}

            {effectiveStudentId ? (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                            <p className="text-xs uppercase text-slate-400 font-semibold">Unpaid Balance</p>
                            <p className={`text-2xl font-bold mt-1 ${pendingTotal > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                                PHP {pendingTotal.toFixed(2)}
                            </p>
                        </div>
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                            <p className="text-xs uppercase text-slate-400 font-semibold">Total Settled</p>
                            <p className="text-2xl font-bold text-slate-200 mt-1">PHP {paidTotal.toFixed(2)}</p>
                        </div>
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                            <p className="text-xs uppercase text-slate-400 font-semibold">Clearance Standing</p>
                            <p className={`text-lg font-bold mt-1.5 ${policy?.blocked ? "text-red-400" : "text-emerald-400"}`}>
                                {policy?.blocked ? "Blocked (Settle at Circulation Counter)" : "Good Standing"}
                            </p>
                        </div>
                    </div>

                    <DataTable<MyFineRow>
                        columns={columns}
                        data={fines as MyFineRow[]}
                        keyField="id"
                        loading={isLoading}
                        searchFields={["bookTitle", "reason"]}
                        emptyMessage="No fines on record. Your library clearance is clear."
                    />
                </>
            ) : (
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center text-slate-400 text-sm">
                    Select a patron record above to view personal fine statements.
                </div>
            )}

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-2">
                <h2 className="text-sm font-semibold text-white">FEATI University Library Fine Policy</h2>
                <ul className="text-xs text-slate-400 space-y-1 list-disc list-inside">
                    <li>General Circulation Books: PHP 5.00 per overdue day (Sundays and official holidays excluded).</li>
                    <li>Reserve Books: PHP 10.00 per overdue day for overnight loans not returned on time.</li>
                    <li>Lost Books: Current replacement cost plus PHP 70.00 cataloging and processing fee.</li>
                    <li>Payments are settled at the FEATI University Finance Office / Library Circulation Desk.</li>
                </ul>
            </div>
        </div>
    );
}
