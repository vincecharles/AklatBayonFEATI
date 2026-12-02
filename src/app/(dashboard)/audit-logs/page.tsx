"use client";

import { trpc } from "@/trpc/client";
import { DataTable, type Column } from "@/components/ui/data-table";
import { formatDateTime } from "@/lib/dates";

interface AuditRow extends Record<string, unknown> {
    id: string;
    user: string;
    action: string;
    entity: string;
    details: string | null;
    createdAt: string | Date;
}

export default function AuditLogsPage() {
    const { data: logs = [], isLoading } = trpc.audit.list.useQuery({ limit: 250 });

    const columns: Column<AuditRow>[] = [
        {
            key: "createdAt",
            label: "Timestamp",
            render: (r) => <span className="text-xs text-slate-400">{formatDateTime(r.createdAt)}</span>,
        },
        { key: "user", label: "Actor", sortable: true, className: "font-semibold text-white" },
        {
            key: "action",
            label: "Action",
            sortable: true,
            render: (r) => (
                <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 font-mono text-xs">
                    {r.action}
                </span>
            ),
        },
        { key: "entity", label: "Entity", sortable: true, className: "font-mono text-xs text-slate-300" },
        { key: "details", label: "Details", render: (r) => r.details || "—" },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">System Audit Logs</h1>
                <p className="text-sm text-slate-400">
                    Chronological record of logins, cataloging updates, circulation transactions, fine settlements, and policy changes.
                </p>
            </div>

            <DataTable<AuditRow>
                columns={columns}
                data={logs as AuditRow[]}
                keyField="id"
                loading={isLoading}
                pageSize={15}
                searchFields={["user", "action", "entity", "details"]}
                searchPlaceholder="Filter audit trail by actor, action, or entity..."
            />
        </div>
    );
}
