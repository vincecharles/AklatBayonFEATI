"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

interface TxnRow extends Record<string, unknown> {
    id: string;
    studentId: string;
    bookId: string;
    bookTitle: string;
    bookIsbn: string;
    callNumber: string;
    studentName: string;
    studentNumber: string;
    studentSection: string;
    dateIssued: string;
    dateDue: string;
    dateReturned: string | null;
    renewalCount: number;
    status: string;
    computedStatus: string;
    isOverdue: boolean;
    daysOverdue: number;
}

function CirculationContent() {
    const searchParams = useSearchParams();
    const initialFilter = (searchParams.get("filter") as "all" | "borrowed" | "overdue" | "returned") || "all";

    const [filter, setFilter] = useState<"all" | "borrowed" | "overdue" | "returned">(initialFilter);
    const [issueOpen, setIssueOpen] = useState(false);
    const [selectedStudentId, setSelectedStudentId] = useState("");
    const [selectedBookId, setSelectedBookId] = useState("");
    const [customLoanDays, setCustomLoanDays] = useState("");

    const utils = trpc.useUtils();
    const { data: txns = [], isLoading } = trpc.circulation.listAll.useQuery({ status: filter });
    const { data: students = [] } = trpc.students.list.useQuery({ status: "active" });
    const { data: books = [] } = trpc.books.list.useQuery({ status: "active" });
    const { data: policyPreview } = trpc.circulation.previewPolicy.useQuery(
        { studentId: selectedStudentId },
        { enabled: !!selectedStudentId }
    );

    const borrowMut = trpc.circulation.borrow.useMutation({
        onSuccess: () => {
            toast.success("Book checked out successfully.");
            utils.circulation.listAll.invalidate();
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
            setIssueOpen(false);
            setCustomLoanDays("");
        },
        onError: (e) => toast.error(e.message),
    });

    const returnMut = trpc.circulation.returnBook.useMutation({
        onSuccess: (res) => {
            if (res.generatedFineAmount > 0) {
                toast.warning(`Book returned. Overdue fine assessed: PHP ${res.generatedFineAmount.toFixed(2)}`);
            } else {
                toast.success("Book returned and copy restored to shelf.");
            }
            utils.circulation.listAll.invalidate();
            utils.books.list.invalidate();
            utils.fines.list.invalidate();
            utils.dashboard.stats.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const renewMut = trpc.circulation.renew.useMutation({
        onSuccess: (updated) => {
            toast.success(`Loan renewed! New due date: ${updated.dateDue}`);
            utils.circulation.listAll.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const availableBooks = books.filter((b) => b.available > 0);

    const openIssueModal = () => {
        setSelectedStudentId(students[0]?.id ?? "");
        setSelectedBookId(availableBooks[0]?.id ?? "");
        setCustomLoanDays("");
        setIssueOpen(true);
    };

    const columns: Column<TxnRow>[] = [
        {
            key: "bookTitle",
            label: "Book",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-semibold text-white">{r.bookTitle}</p>
                    <p className="text-xs text-slate-400 font-mono">{r.callNumber} • {r.bookIsbn}</p>
                </div>
            ),
        },
        {
            key: "studentName",
            label: "Borrower",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-medium text-slate-200">{r.studentName}</p>
                    <p className="text-xs text-slate-400">{r.studentNumber} • {r.studentSection}</p>
                </div>
            ),
        },
        { key: "dateIssued", label: "Issued", sortable: true },
        {
            key: "dateDue",
            label: "Due Date",
            sortable: true,
            render: (r) => (
                <div>
                    <p className={r.isOverdue ? "text-red-400 font-semibold" : "text-slate-300"}>{r.dateDue}</p>
                    {r.isOverdue && <p className="text-[11px] text-red-400">{r.daysOverdue} day(s) overdue</p>}
                </div>
            ),
        },
        {
            key: "renewalCount",
            label: "Renewals",
            render: (r) => <span className="text-xs text-slate-400">{r.renewalCount}</span>,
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
                    <h1 className="text-2xl font-bold text-white">Circulation Desk</h1>
                    <p className="text-sm text-slate-400">
                        Issue, return, and renew books with role-based borrowing limits and automatic overdue checks.
                    </p>
                </div>
                <Button onClick={openIssueModal}>+ Issue Book</Button>
            </div>

            {/* Filter pills */}
            <div className="flex flex-wrap gap-2">
                {(["all", "borrowed", "overdue", "returned"] as const).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setFilter(tab)}
                        className={`px-4 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                            filter === tab
                                ? "bg-[#7c3aed] text-white badge-keep-white"
                                : "bg-[var(--ab-surface)] text-[var(--ab-on-surface-dim)] border border-[var(--ab-outline)] hover:border-[#7c3aed] hover:text-[#7c3aed]"
                        }`}
                    >
                        {tab === "borrowed" ? "Active Loans" : tab}
                    </button>
                ))}
            </div>

            <DataTable<TxnRow>
                columns={columns}
                data={txns as TxnRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["bookTitle", "bookIsbn", "studentName", "studentNumber"]}
                searchPlaceholder="Search book title, ISBN, or borrower..."
                actions={(row) =>
                    row.status === "borrowed" ? (
                        <>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => renewMut.mutate({ transactionId: row.id })}
                                loading={renewMut.isPending}
                            >
                                Renew
                            </Button>
                            <Button
                                size="sm"
                                variant="primary"
                                onClick={() => returnMut.mutate({ transactionId: row.id })}
                                loading={returnMut.isPending}
                            >
                                Return
                            </Button>
                        </>
                    ) : (
                        <span className="text-xs text-slate-500">Returned {row.dateReturned}</span>
                    )
                }
            />

            {/* Issue Book Modal */}
            <Modal open={issueOpen} onClose={() => setIssueOpen(false)} title="Issue Book to Borrower">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        borrowMut.mutate({
                            studentId: selectedStudentId,
                            bookId: selectedBookId,
                            loanDays: customLoanDays ? Number(customLoanDays) : undefined,
                        });
                    }}
                    className="space-y-4"
                >
                    <Select
                        label="Borrower"
                        required
                        value={selectedStudentId}
                        onChange={(e) => setSelectedStudentId(e.target.value)}
                        options={students.map((s) => ({
                            value: s.id,
                            label: `${s.name} (${s.studentId} • ${s.section ?? "College"})`,
                        }))}
                    />

                    {policyPreview && (
                        <div
                            className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                                policyPreview.blocked || policyPreview.activeBookIds?.includes(selectedBookId)
                                    ? "bg-red-500/10 border-red-500/30 text-red-300"
                                    : "bg-slate-800/60 border-slate-700 text-slate-300"
                            }`}
                        >
                            <p className="font-semibold text-white">
                                Borrowing Policy ({policyPreview.roleKey.replace("_", " ")})
                            </p>
                            <p>
                                Active Loans: {policyPreview.activeLoanCount} / {policyPreview.maxBooks} max • Standard Loan:{" "}
                                {policyPreview.loanDays} days • Fine Rate: PHP {policyPreview.finePerDay}/day
                            </p>
                            <p>
                                Unpaid Fines: PHP {policyPreview.pendingFines.toFixed(2)} (Block threshold: PHP{" "}
                                {policyPreview.fineBlockThreshold.toFixed(2)})
                            </p>
                            {policyPreview.overdueLoanCount > 0 && (
                                <p className="font-semibold text-red-400">
                                    Blocked: Borrower has {policyPreview.overdueLoanCount} overdue unreturned book(s).
                                </p>
                            )}
                            {policyPreview.activeBookIds?.includes(selectedBookId) && (
                                <p className="font-semibold text-red-400">
                                    Blocked: Borrower already has an active loan for this selected title/edition.
                                </p>
                            )}
                        </div>
                    )}

                    <Select
                        label="Available Book"
                        required
                        value={selectedBookId}
                        onChange={(e) => setSelectedBookId(e.target.value)}
                        options={
                            availableBooks.length > 0
                                ? availableBooks.map((b) => ({
                                      value: b.id,
                                      label: `${b.title} (${b.available}/${b.copies} avail • ${b.callNumber ?? b.isbn})`,
                                  }))
                                : [{ value: "", label: "No available books on shelf" }]
                        }
                    />

                    <Input
                        label="Override Loan Duration (Days, Optional)"
                        type="number"
                        min={1}
                        max={120}
                        placeholder={policyPreview ? `Default: ${policyPreview.loanDays} days` : "7"}
                        value={customLoanDays}
                        onChange={(e) => setCustomLoanDays(e.target.value)}
                    />

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                        <Button type="button" variant="ghost" onClick={() => setIssueOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={
                                !selectedStudentId ||
                                !selectedBookId ||
                                policyPreview?.blocked ||
                                policyPreview?.activeBookIds?.includes(selectedBookId)
                            }
                            loading={borrowMut.isPending}
                        >
                            Confirm Checkout
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

export default function CirculationPage() {
    return (
        <Suspense fallback={<div className="text-slate-400 p-6">Loading circulation desk...</div>}>
            <CirculationContent />
        </Suspense>
    );
}
