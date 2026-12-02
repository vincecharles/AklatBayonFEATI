"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

interface LoanRow extends Record<string, unknown> {
    id: string;
    bookId: string;
    bookTitle: string;
    bookIsbn: string;
    callNumber: string;
    dateIssued: string;
    dateDue: string;
    dateReturned: string | null;
    renewalCount: number;
    status: string;
    computedStatus: string;
    isOverdue: boolean;
    daysOverdue: number;
}

export default function HistoryPage() {
    const { data: session } = useSession();
    const utils = trpc.useUtils();

    const linkedStudentId = session?.user?.studentId ?? "";
    const [selectedStudentId, setSelectedStudentId] = useState("");
    const effectiveStudentId = linkedStudentId || selectedStudentId;

    const { data: students = [] } = trpc.students.list.useQuery(
        { status: "active" },
        { enabled: !linkedStudentId }
    );

    const { data: loans = [], isLoading } = trpc.circulation.listAll.useQuery(
        { status: "all", studentId: effectiveStudentId },
        { enabled: Boolean(effectiveStudentId) }
    );

    const { data: policy } = trpc.circulation.previewPolicy.useQuery(
        { studentId: effectiveStudentId },
        { enabled: Boolean(effectiveStudentId) }
    );

    const renewMut = trpc.circulation.renew.useMutation({
        onSuccess: (updated) => {
            toast.success(`Loan renewed. New due date: ${updated.dateDue}`);
            utils.circulation.listAll.invalidate();
            utils.circulation.previewPolicy.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const activeLoans = loans.filter((l) => l.status === "borrowed");
    const returnedLoans = loans.filter((l) => l.status === "returned");

    const columns: Column<LoanRow>[] = [
        {
            key: "bookTitle",
            label: "Book Title",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-semibold text-white">{r.bookTitle}</p>
                    <p className="text-xs text-slate-400 font-mono">
                        {r.callNumber} · ISBN {r.bookIsbn}
                    </p>
                </div>
            ),
        },
        { key: "dateIssued", label: "Date Borrowed", sortable: true },
        {
            key: "dateDue",
            label: "Due Date",
            sortable: true,
            render: (r) => (
                <div>
                    <p className={r.isOverdue ? "text-red-400 font-semibold" : "text-slate-200"}>{r.dateDue}</p>
                    {r.isOverdue && (
                        <p className="text-[11px] text-red-400">{r.daysOverdue} chargeable day(s) overdue</p>
                    )}
                </div>
            ),
        },
        {
            key: "dateReturned",
            label: "Returned",
            render: (r) => r.dateReturned || "—",
        },
        {
            key: "renewalCount",
            label: "Renewals",
            render: (r) => (
                <span className="text-xs font-mono text-slate-300">
                    {r.renewalCount} / {policy?.maxRenewals ?? 1}
                </span>
            ),
        },
        {
            key: "computedStatus",
            label: "Status",
            render: (r) => <StatusBadge status={r.computedStatus} />,
        },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">My Loans &amp; Reading History</h1>
                    <p className="text-sm text-slate-400">
                        Track active borrowed books, due dates, online renewals, and previously returned items.
                    </p>
                </div>
            </div>

            {!linkedStudentId && (
                <div className="bg-blue-950/40 border border-blue-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-sm font-semibold text-blue-200">
                            Staff Account View ({session?.user?.roleName})
                        </p>
                        <p className="text-xs text-blue-300/80 mt-0.5">
                            Your account is not linked to a single student ID. Select a patron below to preview their personal loan history.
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
                            <p className="text-xs uppercase text-slate-400 font-semibold">Active Loans</p>
                            <p className="text-2xl font-bold text-blue-400 mt-1">
                                {activeLoans.length}
                                {policy ? <span className="text-sm text-slate-500 font-normal"> / {policy.maxBooks} max</span> : null}
                            </p>
                        </div>
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                            <p className="text-xs uppercase text-slate-400 font-semibold">Completed Returns</p>
                            <p className="text-2xl font-bold text-emerald-400 mt-1">{returnedLoans.length}</p>
                        </div>
                        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
                            <p className="text-xs uppercase text-slate-400 font-semibold">Loan Period Privilege</p>
                            <p className="text-2xl font-bold text-white mt-1">
                                {policy ? `${policy.loanDays} Days` : "—"}
                            </p>
                        </div>
                    </div>

                    <DataTable<LoanRow>
                        columns={columns}
                        data={loans as LoanRow[]}
                        keyField="id"
                        loading={isLoading}
                        searchFields={["bookTitle", "bookIsbn", "callNumber"]}
                        emptyMessage="No borrowing transactions recorded yet."
                        actions={(row) =>
                            row.status === "borrowed" ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    loading={renewMut.isPending}
                                    disabled={policy ? row.renewalCount >= policy.maxRenewals || policy.blocked : false}
                                    onClick={() => renewMut.mutate({ transactionId: row.id })}
                                >
                                    Renew Loan
                                </Button>
                            ) : null
                        }
                    />
                </>
            ) : (
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center text-slate-400 text-sm">
                    Select a patron record above to inspect active loans and reading history.
                </div>
            )}
        </div>
    );
}
