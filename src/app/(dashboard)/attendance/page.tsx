"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

interface AttRow extends Record<string, unknown> {
    id: string;
    name: string;
    rfidId: string | null;
    studentId: string | null;
    role: string | null;
    date: string | null;
    timeIn: string | null;
    timeOut: string | null;
}

export default function AttendancePage() {
    const [rfidInput, setRfidInput] = useState("");
    const [dateFilter, setDateFilter] = useState("");

    const utils = trpc.useUtils();
    const { data: logs = [], isLoading } = trpc.attendance.list.useQuery({
        date: dateFilter || undefined,
    });

    const tapMut = trpc.attendance.tapRfid.useMutation({
        onSuccess: (res) => {
            if (res.mode === "entry") {
                toast.success(`Checked in: ${res.record.name} (${res.record.timeIn})`);
            } else {
                toast.info(`Checked out: ${res.record.name} (${res.record.timeOut})`);
            }
            setRfidInput("");
            utils.attendance.list.invalidate();
            utils.dashboard.stats.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const exitMut = trpc.attendance.logExit.useMutation({
        onSuccess: () => {
            toast.info("Visitor checked out.");
            utils.attendance.list.invalidate();
        },
    });

    const uniqueVisitors = new Set(logs.map((l) => l.rfidId || l.name)).size;
    const insideCount = logs.filter((l) => !l.timeOut).length;

    const exportCsv = () => {
        const header = "Date,Name,Role,RFID,Student ID,Time In,Time Out\n";
        const body = logs
            .map(
                (r) =>
                    `"${r.date ?? ""}","${r.name}","${r.role ?? ""}","${r.rfidId ?? ""}","${r.studentId ?? ""}","${
                        r.timeIn ?? ""
                    }","${r.timeOut ?? ""}"`
            )
            .join("\n");
        const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `aklatbayon-attendance-${dateFilter || "all"}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const columns: Column<AttRow>[] = [
        { key: "date", label: "Date", sortable: true },
        {
            key: "name",
            label: "Visitor Name",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-semibold text-white">{r.name}</p>
                    <p className="text-xs text-slate-400">{r.role || "Visitor"}</p>
                </div>
            ),
        },
        {
            key: "rfidId",
            label: "RFID / Student ID",
            render: (r) => (
                <span className="font-mono text-xs text-blue-300">
                    {r.rfidId || r.studentId || "—"}
                </span>
            ),
        },
        { key: "timeIn", label: "Time In", render: (r) => r.timeIn || "—" },
        { key: "timeOut", label: "Time Out", render: (r) => r.timeOut || "Inside Library" },
        {
            key: "status",
            label: "Status",
            render: (r) => <StatusBadge status={r.timeOut ? "returned" : "active"} />,
        },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">RFID Attendance Monitoring</h1>
                    <p className="text-sm text-slate-400">
                        Tap RFID-enabled campus ID cards or enter Student ID to log entry and exit timestamps.
                    </p>
                </div>
                <Button variant="outline" onClick={exportCsv}>
                    Export CSV
                </Button>
            </div>

            {/* RFID Terminal Input Card */}
            <div className="bg-gradient-to-r from-blue-950/70 to-slate-900 border border-blue-500/25 rounded-2xl p-5">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!rfidInput.trim()) return;
                        tapMut.mutate({ identifier: rfidInput });
                    }}
                    className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
                >
                    <div className="flex-1">
                        <Input
                            label="RFID Reader Terminal Input (USB Keyboard-Wedge or Student No.)"
                            placeholder="Tap card or try RFID-STU-001, RFID-FAC-001, or 2024-0002..."
                            value={rfidInput}
                            onChange={(e) => setRfidInput(e.target.value)}
                        />
                    </div>
                    <Button type="submit" loading={tapMut.isPending}>
                        Record RFID Tap
                    </Button>
                </form>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs uppercase text-slate-400 font-semibold">Total Visits Shown</p>
                    <p className="text-2xl font-bold text-white mt-1">{logs.length}</p>
                </div>
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs uppercase text-slate-400 font-semibold">Unique Visitors</p>
                    <p className="text-2xl font-bold text-blue-400 mt-1">{uniqueVisitors}</p>
                </div>
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                    <p className="text-xs uppercase text-slate-400 font-semibold">Currently Inside Library</p>
                    <p className="text-2xl font-bold text-emerald-400 mt-1">{insideCount}</p>
                </div>
            </div>

            <DataTable<AttRow>
                columns={columns}
                data={logs as AttRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["name", "rfidId", "studentId", "role"]}
                toolbar={
                    <div className="flex items-center gap-2">
                        <Input
                            type="date"
                            value={dateFilter}
                            onChange={(e) => setDateFilter(e.target.value)}
                        />
                        {dateFilter && (
                            <Button size="sm" variant="ghost" onClick={() => setDateFilter("")}>
                                Clear
                            </Button>
                        )}
                    </div>
                }
                actions={(row) =>
                    !row.timeOut ? (
                        <Button size="sm" variant="outline" onClick={() => exitMut.mutate({ id: row.id })}>
                            Log Exit
                        </Button>
                    ) : null
                }
            />
        </div>
    );
}
