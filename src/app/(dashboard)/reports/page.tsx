"use client";

import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";

export default function ReportsPage() {
    const { data, isLoading } = trpc.reports.summary.useQuery();

    if (isLoading || !data) {
        return <p className="text-slate-400 p-6">Generating library analytical reports...</p>;
    }

    const exportDelinquentsCsv = () => {
        const header = "Student Number,Name,Section,Overdue Books,Unpaid Fines (PHP)\n";
        const body = data.delinquentList
            .map(
                (d) =>
                    `"${d.studentNumber}","${d.name}","${d.section}",${d.overdueBooks},${d.unpaidFines.toFixed(2)}`
            )
            .join("\n");
        const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "feati-library-delinquent-list.csv";
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Library Reports &amp; Clearance List</h1>
                    <p className="text-sm text-slate-400">
                        Circulation totals, top borrowed titles, stock valuation, and semestral Library Delinquent List.
                    </p>
                </div>
                <Button variant="outline" onClick={exportDelinquentsCsv}>
                    Export Delinquent List CSV
                </Button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase">Total Loans Logged</p>
                    <p className="text-2xl font-bold text-white mt-1">{data.totals.transactions}</p>
                    <p className="text-xs text-slate-500 mt-1">{data.totals.returnedLoans} returned</p>
                </div>
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase">Unsettled Fines</p>
                    <p className="text-2xl font-bold text-amber-400 mt-1">PHP {data.totals.pendingFines.toFixed(2)}</p>
                    <p className="text-xs text-slate-500 mt-1">PHP {data.totals.collectedFines.toFixed(2)} collected</p>
                </div>
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase">Acquisitions Value</p>
                    <p className="text-2xl font-bold text-emerald-400 mt-1">
                        PHP {data.totals.totalIncomingValue.toFixed(2)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        PHP {data.totals.totalOutgoingValue.toFixed(2)} withdrawn
                    </p>
                </div>
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs text-slate-400 uppercase">Recorded RFID Visits</p>
                    <p className="text-2xl font-bold text-blue-400 mt-1">{data.totals.totalVisits}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Most Borrowed Books */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-800">
                        <h2 className="text-base font-semibold text-white">Most Borrowed Titles</h2>
                    </div>
                    <div className="divide-y divide-slate-800/60">
                        {data.topBooks.map((b, idx) => (
                            <div key={b.bookId} className="px-5 py-3 flex items-center justify-between text-sm">
                                <div>
                                    <p className="font-medium text-white">
                                        {idx + 1}. {b.title}
                                    </p>
                                    <p className="text-xs text-slate-400 font-mono">{b.callNumber} • {b.isbn}</p>
                                </div>
                                <span className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-300 text-xs font-bold">
                                    {b.borrowCount} loan(s)
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Delinquent List */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-800">
                        <h2 className="text-base font-semibold text-white">
                            Library Delinquent &amp; Clearance Hold List
                        </h2>
                    </div>
                    <div className="divide-y divide-slate-800/60">
                        {data.delinquentList.length === 0 ? (
                            <p className="p-8 text-center text-sm text-slate-500">
                                All borrowers are currently cleared with zero unpaid fines or overdue items.
                            </p>
                        ) : (
                            data.delinquentList.map((d) => (
                                <div key={d.studentId} className="px-5 py-3 flex items-center justify-between text-sm">
                                    <div>
                                        <p className="font-semibold text-white">{d.name}</p>
                                        <p className="text-xs text-slate-400">
                                            {d.studentNumber} • {d.section}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs font-semibold text-amber-400">
                                            PHP {d.unpaidFines.toFixed(2)} unpaid
                                        </p>
                                        <p className="text-xs text-red-400">{d.overdueBooks} overdue item(s)</p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
