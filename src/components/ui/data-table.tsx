"use client";

import { useState, useMemo } from "react";
import { Input } from "./input";

export interface Column<T> {
    key: string;
    label: string;
    sortable?: boolean;
    className?: string;
    render?: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
    columns: Column<T>[];
    data: T[];
    keyField: keyof T;
    searchable?: boolean;
    searchFields?: (keyof T)[];
    searchPlaceholder?: string;
    pageSize?: number;
    actions?: (row: T) => React.ReactNode;
    emptyMessage?: string;
    toolbar?: React.ReactNode;
    loading?: boolean;
}

const BADGE_CLASS_MAP: Record<string, string> = {
    active: "astral-badge-active",
    completed: "astral-badge-active",
    good: "astral-badge-active",
    returned: "astral-badge-returned",
    available: "astral-badge-available",
    paid: "astral-badge-paid",
    fulfilled: "astral-badge-fulfilled",
    borrowed: "astral-badge-borrowed",
    pending: "astral-badge-pending",
    draft: "astral-badge-pending",
    reserved: "astral-badge-reserved",
    fair: "astral-badge-fair",
    waived: "astral-badge-waived",
    overdue: "astral-badge-overdue",
    inactive: "astral-badge-inactive",
    voided: "astral-badge-inactive",
    expired: "astral-badge-expired",
    cancelled: "astral-badge-inactive",
    lost: "astral-badge-lost",
    poor: "astral-badge-overdue",
    withdrawn: "astral-badge-inactive",
};

export function StatusBadge({ status }: { status: string }) {
    const key = status.toLowerCase();
    const cls = BADGE_CLASS_MAP[key] || "astral-badge-primary";
    return <span className={`astral-badge capitalize ${cls}`}>{status}</span>;
}

export function DataTable<T extends Record<string, unknown>>({
    columns,
    data,
    keyField,
    searchable = true,
    searchFields,
    searchPlaceholder = "Search...",
    pageSize = 10,
    actions,
    emptyMessage = "No records found.",
    toolbar,
    loading,
}: DataTableProps<T>) {
    const [search, setSearch] = useState("");
    const [sortKey, setSortKey] = useState<string | null>(null);
    const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
    const [page, setPage] = useState(1);

    const filtered = useMemo(() => {
        if (!search.trim()) return data;
        const lower = search.toLowerCase();
        const fields = searchFields || columns.map((c) => c.key as keyof T);
        return data.filter((row) =>
            fields.some((f) => {
                const val = row[f];
                return typeof val === "string" && val.toLowerCase().includes(lower);
            }),
        );
    }, [data, search, searchFields, columns]);

    const sorted = useMemo(() => {
        if (!sortKey) return filtered;
        return [...filtered].sort((a, b) => {
            const aVal = a[sortKey] as string;
            const bVal = b[sortKey] as string;
            if (aVal == null) return 1;
            if (bVal == null) return -1;
            const cmp = String(aVal).localeCompare(String(bVal));
            return sortDir === "asc" ? cmp : -cmp;
        });
    }, [filtered, sortKey, sortDir]);

    const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
    const paginated = sorted.slice((page - 1) * pageSize, page * pageSize);

    const handleSort = (key: string) => {
        if (sortKey === key) {
            setSortDir(sortDir === "asc" ? "desc" : "asc");
        } else {
            setSortKey(key);
            setSortDir("asc");
        }
    };

    const handleSearch = (val: string) => {
        setSearch(val);
        setPage(1);
    };

    return (
        <div className="space-y-4">
            {(searchable || toolbar) && (
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between">
                    {searchable && (
                        <div className="w-full sm:w-72">
                            <Input
                                placeholder={searchPlaceholder}
                                value={search}
                                onChange={(e) => handleSearch(e.target.value)}
                                icon={<span className="material-symbols-outlined text-lg">search</span>}
                            />
                        </div>
                    )}
                    {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
                </div>
            )}

            <div className="astral-card">
                <div className="overflow-x-auto">
                    <table className="astral-table">
                        <thead>
                            <tr>
                                {columns.map((col) => (
                                    <th
                                        key={col.key}
                                        className={`${
                                            col.sortable ? "cursor-pointer select-none hover:text-[#7c3aed]" : ""
                                        } ${col.className || ""}`}
                                        onClick={col.sortable ? () => handleSort(col.key) : undefined}
                                    >
                                        <div className="flex items-center gap-1">
                                            {col.label}
                                            {col.sortable && sortKey === col.key && (
                                                <span className="material-symbols-outlined text-sm">
                                                    {sortDir === "asc" ? "expand_less" : "expand_more"}
                                                </span>
                                            )}
                                        </div>
                                    </th>
                                ))}
                                {actions && <th className="text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={columns.length + (actions ? 1 : 0)} className="py-12 text-center">
                                        <div className="flex items-center justify-center gap-2.5">
                                            <div className="w-5 h-5 border-2 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
                                            <span
                                                className="text-sm"
                                                style={{ color: "var(--ab-on-surface-dim)" }}
                                            >
                                                Loading...
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            ) : paginated.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={columns.length + (actions ? 1 : 0)}
                                        className="py-12 text-center text-sm"
                                        style={{ color: "var(--ab-on-surface-faint)" }}
                                    >
                                        {emptyMessage}
                                    </td>
                                </tr>
                            ) : (
                                paginated.map((row) => (
                                    <tr key={String(row[keyField])}>
                                        {columns.map((col) => (
                                            <td key={col.key} className={col.className || ""}>
                                                {col.render ? col.render(row) : ((row[col.key] as React.ReactNode) ?? "—")}
                                            </td>
                                        ))}
                                        {actions && (
                                            <td className="text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {actions(row)}
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {totalPages > 1 && (
                    <div
                        className="flex items-center justify-between px-4 py-3 border-t"
                        style={{ borderColor: "var(--ab-outline)" }}
                    >
                        <p className="text-xs" style={{ color: "var(--ab-on-surface-faint)" }}>
                            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, sorted.length)} of{" "}
                            {sorted.length}
                        </p>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setPage(Math.max(1, page - 1))}
                                disabled={page === 1}
                                className="w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                style={{ color: "var(--ab-on-surface-dim)" }}
                            >
                                <span className="material-symbols-outlined text-base">chevron_left</span>
                            </button>
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                let p: number;
                                if (totalPages <= 5) p = i + 1;
                                else if (page <= 3) p = i + 1;
                                else if (page >= totalPages - 2) p = totalPages - 4 + i;
                                else p = page - 2 + i;
                                return (
                                    <button
                                        key={p}
                                        type="button"
                                        onClick={() => setPage(p)}
                                        className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                            p === page ? "bg-[#7c3aed] text-white" : ""
                                        }`}
                                        style={p !== page ? { color: "var(--ab-on-surface-dim)" } : undefined}
                                    >
                                        {p}
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                onClick={() => setPage(Math.min(totalPages, page + 1))}
                                disabled={page === totalPages}
                                className="w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-30 cursor-pointer"
                                style={{ color: "var(--ab-on-surface-dim)" }}
                            >
                                <span className="material-symbols-outlined text-base">chevron_right</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
