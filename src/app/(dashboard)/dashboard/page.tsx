"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { trpc } from "@/trpc/client";
import { hasAnyPermission } from "@/lib/permissions";
import { StatusBadge } from "@/components/ui/data-table";

const BAR_COLORS = ["#7c3aed", "#a78bfa", "#3b82f6", "#10b981", "#f59e0b", "#ef4444"];
const PROG_COLORS = [
    "#7c3aed", "#3b82f6", "#f59e0b", "#10b981", "#06b6d4",
    "#8b5cf6", "#14b8a6", "#64748b", "#2563eb", "#6366f1",
    "#0d9488", "#0891b2", "#ec4899", "#a855f7", "#d946ef",
    "#ea580c", "#f43e5e", "#ef4444", "#16a34a", "#84cc16",
];

function getActionColor(action: string): string {
    const upper = action.toUpperCase();
    if (upper.includes("ISSUE") || upper.includes("BORROW")) return "#3b82f6";
    if (upper.includes("RETURN") || upper.includes("COLLECT")) return "#10b981";
    if (upper.includes("RESERVE")) return "#f59e0b";
    if (upper.includes("CREATE") || upper.includes("HARVEST")) return "#7c3aed";
    if (upper.includes("DELETE") || upper.includes("EXPIRE")) return "#ef4444";
    return "#8b5cf6";
}

export default function DashboardPage() {
    const router = useRouter();
    const { data: session } = useSession();
    const [quickSearch, setQuickSearch] = useState("");

    const roleName = session?.user?.roleName ?? "Guest";
    const isGuest = session?.user?.roleId === "guest" || roleName === "Guest";
    const perms = session?.user?.permissions ?? [];
    const isStaffView =
        !isGuest &&
        (roleName === "System Administrator" ||
            roleName === "Head Librarian" ||
            hasAnyPermission(perms, ["can_view_reports", "can_manage_users", "can_view_attendance", "can_issue_books"]));

    const { data: stats, isLoading } = trpc.dashboard.stats.useQuery(undefined, {
        enabled: Boolean(session) && !isGuest,
    });

    // Guest or Patron Limited View (matches dashboard.html #user-dashboard-content)
    if (isGuest || !isStaffView) {
        return (
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="astral-page-title flex items-center gap-2">
                            <span
                                className="material-symbols-outlined text-[#7c3aed]"
                                style={{ fontSize: 26, fontVariationSettings: "'FILL' 1" }}
                            >
                                grid_view
                            </span>
                            {roleName} Dashboard
                        </h1>
                        <p className="astral-page-subtitle">
                            Welcome back, {session?.user?.name ?? "Visitor"}!
                        </p>
                    </div>
                </div>

                {!isGuest && stats?.mySummary && (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(59,130,246,0.1)", color: "#3b82f6" }}
                                >
                                    <span className="material-symbols-outlined">auto_stories</span>
                                </div>
                            </div>
                            <p className="stat-label">My Active Loans</p>
                            <p className="stat-value">{stats.mySummary.activeLoans}</p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}
                                >
                                    <span className="material-symbols-outlined">warning</span>
                                </div>
                            </div>
                            <p className="stat-label">My Overdue Books</p>
                            <p className="stat-value" style={{ color: "#ef4444" }}>
                                {stats.mySummary.overdueLoans}
                            </p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(168,85,247,0.1)", color: "#a855f7" }}
                                >
                                    <span className="material-symbols-outlined">handshake</span>
                                </div>
                            </div>
                            <p className="stat-label">Active Reservations</p>
                            <p className="stat-value">{stats.mySummary.reservations}</p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(245,158,11,0.1)", color: "#f59e0b" }}
                                >
                                    <span className="material-symbols-outlined">payments</span>
                                </div>
                            </div>
                            <p className="stat-label">Unpaid Fines</p>
                            <p className="stat-value">₱{stats.mySummary.pendingFines.toFixed(0)}</p>
                        </div>
                    </div>
                )}

                <div className="astral-card text-center py-14 px-6">
                    <span
                        className="material-symbols-outlined text-[#7c3aed] mb-4"
                        style={{ fontSize: 48 }}
                    >
                        auto_stories
                    </span>
                    <h2
                        className="text-2xl font-bold mb-2"
                        style={{ color: "var(--ab-on-surface)" }}
                    >
                        Welcome to the Astral Repository
                    </h2>
                    <p
                        className="mb-6 max-w-md mx-auto text-sm"
                        style={{ color: "var(--ab-on-surface-dim)" }}
                    >
                        {isGuest
                            ? "You are logged in with guest access. Use the sidebar navigation to browse the Central Repository catalog or try AI-powered book discovery."
                            : "Use the sidebar navigation to browse the Central Repository catalog, place book reservations, renew loans, or check your clearance status."}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                        <Link
                            href="/catalog"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-[#7c3aed] hover:bg-[#5b21b6] text-white font-semibold rounded-xl transition-colors badge-keep-white"
                        >
                            <span className="material-symbols-outlined">search</span>
                            Browse Catalog
                        </Link>
                        {!isGuest && (
                            <Link
                                href="/history"
                                className="astral-btn astral-btn-outline px-5 py-3"
                            >
                                <span className="material-symbols-outlined text-lg">history</span>
                                My Loans &amp; History
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    if (isLoading || !stats) {
        return (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="astral-stat-card h-28 animate-pulse" />
                ))}
            </div>
        );
    }

    // SVG Doughnut math
    const availSeg = stats.availableCopies;
    const onTimeBorrowedSeg = Math.max(0, stats.activeLoansCount - stats.overdueLoansCount);
    const overdueSeg = stats.overdueLoansCount;
    const pieTotal = Math.max(1, availSeg + onTimeBorrowedSeg + overdueSeg);
    const r = 68;
    const circ = 2 * Math.PI * r;
    const availLen = (availSeg / pieTotal) * circ;
    const borrowedLen = (onTimeBorrowedSeg / pieTotal) * circ;
    const overdueLen = (overdueSeg / pieTotal) * circ;

    const maxCatCount = Math.max(1, ...stats.categoryBreakdown.map((c) => c.count));

    return (
        <div>
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                <div>
                    <h1 className="astral-page-title flex items-center gap-2">
                        <span
                            className="material-symbols-outlined text-[#7c3aed]"
                            style={{ fontSize: 26, fontVariationSettings: "'FILL' 1" }}
                        >
                            grid_view
                        </span>
                        {roleName} Dashboard
                    </h1>
                    <p className="astral-page-subtitle">
                        Welcome back, {session?.user?.name}!
                    </p>
                </div>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (quickSearch.trim()) {
                            router.push(`/books?q=${encodeURIComponent(quickSearch.trim())}`);
                        }
                    }}
                    className="flex items-center gap-3 w-full sm:w-auto"
                >
                    <div className="astral-input-icon w-full sm:w-[240px]">
                        <span className="material-symbols-outlined">search</span>
                        <input
                            type="text"
                            value={quickSearch}
                            onChange={(e) => setQuickSearch(e.target.value)}
                            placeholder="Search..."
                            className="astral-input text-sm w-full"
                            style={{ paddingLeft: 40 }}
                        />
                    </div>
                </form>
            </div>

            {/* 6 KPI Stat Cards Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
                <div className="astral-stat-card">
                    <div className="flex items-center justify-between mb-3">
                        <div
                            className="stat-icon"
                            style={{ background: "rgba(124,58,237,0.1)", color: "#7c3aed" }}
                        >
                            <span className="material-symbols-outlined">people</span>
                        </div>
                    </div>
                    <p className="stat-label">Total Users</p>
                    <p className="stat-value">{stats.totalUsersCount.toLocaleString()}</p>
                </div>

                <div className="astral-stat-card">
                    <div className="flex items-center justify-between mb-3">
                        <div
                            className="stat-icon"
                            style={{ background: "rgba(59,130,246,0.1)", color: "#3b82f6" }}
                        >
                            <span className="material-symbols-outlined">auto_stories</span>
                        </div>
                    </div>
                    <p className="stat-label">Total Books</p>
                    <p className="stat-value">{stats.totalTitles.toLocaleString()}</p>
                </div>

                <div className="astral-stat-card">
                    <div className="flex items-center justify-between mb-3">
                        <div
                            className="stat-icon"
                            style={{ background: "rgba(16,185,129,0.1)", color: "#10b981" }}
                        >
                            <span className="material-symbols-outlined">check_circle</span>
                        </div>
                    </div>
                    <p className="stat-label">Available</p>
                    <p className="stat-value">{stats.availableCopies.toLocaleString()}</p>
                </div>

                <div className="astral-stat-card">
                    <div className="flex items-center justify-between mb-3">
                        <div
                            className="stat-icon"
                            style={{ background: "rgba(245,158,11,0.1)", color: "#f59e0b" }}
                        >
                            <span className="material-symbols-outlined">swap_horiz</span>
                        </div>
                    </div>
                    <p className="stat-label">Borrowed</p>
                    <p className="stat-value">{stats.activeLoansCount.toLocaleString()}</p>
                </div>

                <div className="astral-stat-card">
                    <div className="flex items-center justify-between mb-3">
                        <div
                            className="stat-icon"
                            style={{ background: "rgba(168,85,247,0.1)", color: "#a855f7" }}
                        >
                            <span className="material-symbols-outlined">pending_actions</span>
                        </div>
                    </div>
                    <p className="stat-label">Pending Requests</p>
                    <p className="stat-value">{stats.activeReservations}</p>
                </div>

                <div className="astral-stat-card">
                    <div className="flex items-center justify-between mb-3">
                        <div
                            className="stat-icon"
                            style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}
                        >
                            <span className="material-symbols-outlined">warning</span>
                        </div>
                    </div>
                    <p className="stat-label">Overdue Books</p>
                    <p className="stat-value" style={{ color: "#ef4444" }}>
                        {stats.overdueLoansCount}
                    </p>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                {/* Bar Chart: Books by Category */}
                <div className="lg:col-span-2 astral-card">
                    <div className="astral-card-header">
                        <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-gray-700">
                            <span className="material-symbols-outlined text-lg text-[#7c3aed]">
                                bar_chart
                            </span>
                            Borrowing Activity &amp; Collection by Category
                        </h3>
                    </div>
                    <div className="astral-card-body overflow-x-auto">
                        <div className="h-[240px] min-w-[440px] flex items-end gap-3 sm:gap-4 pt-6 pb-2 px-2">
                            {stats.categoryBreakdown.map((cat, idx) => {
                                const heightPct = Math.max(8, Math.round((cat.count / maxCatCount) * 100));
                                const color = BAR_COLORS[idx % BAR_COLORS.length];
                                return (
                                    <div
                                        key={cat.name}
                                        className="flex-1 flex flex-col items-center h-full justify-end gap-2 min-w-0"
                                    >
                                        <span
                                            className="text-xs font-bold"
                                            style={{ color: "var(--ab-on-surface)" }}
                                        >
                                            {cat.count}
                                        </span>
                                        <div className="w-full max-w-[64px] flex-1 flex items-end">
                                            <div
                                                className="w-full rounded-t-lg transition-all duration-500"
                                                style={{
                                                    height: `${heightPct}%`,
                                                    background: color,
                                                }}
                                                title={`${cat.name}: ${cat.count} titles (${cat.volumes} volumes)`}
                                            />
                                        </div>
                                        <span
                                            className="text-[11px] font-medium truncate w-full text-center"
                                            style={{ color: "var(--ab-on-surface-dim)" }}
                                        >
                                            {cat.name}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Doughnut Chart: Management Overview */}
                <div className="astral-card">
                    <div className="astral-card-header">
                        <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-gray-700">
                            <span className="material-symbols-outlined text-lg text-[#7c3aed]">
                                pie_chart
                            </span>
                            Management Overview
                        </h3>
                    </div>
                    <div className="astral-card-body flex flex-col items-center justify-center">
                        <svg width="176" height="176" viewBox="0 0 180 180" className="-rotate-90">
                            <circle
                                cx="90"
                                cy="90"
                                r={r}
                                fill="transparent"
                                stroke="var(--ab-outline)"
                                strokeWidth="22"
                            />
                            <circle
                                cx="90"
                                cy="90"
                                r={r}
                                fill="transparent"
                                stroke="#10b981"
                                strokeWidth="22"
                                strokeDasharray={`${availLen} ${circ}`}
                                strokeDashoffset={0}
                            />
                            <circle
                                cx="90"
                                cy="90"
                                r={r}
                                fill="transparent"
                                stroke="#3b82f6"
                                strokeWidth="22"
                                strokeDasharray={`${borrowedLen} ${circ}`}
                                strokeDashoffset={-availLen}
                            />
                            <circle
                                cx="90"
                                cy="90"
                                r={r}
                                fill="transparent"
                                stroke="#ef4444"
                                strokeWidth="22"
                                strokeDasharray={`${overdueLen} ${circ}`}
                                strokeDashoffset={-(availLen + borrowedLen)}
                            />
                        </svg>
                        <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-xs">
                            <span className="flex items-center gap-1.5" style={{ color: "var(--ab-on-surface-dim)" }}>
                                <span className="w-2.5 h-2.5 rounded-sm bg-[#10b981]" />
                                Available ({availSeg})
                            </span>
                            <span className="flex items-center gap-1.5" style={{ color: "var(--ab-on-surface-dim)" }}>
                                <span className="w-2.5 h-2.5 rounded-sm bg-[#3b82f6]" />
                                Borrowed ({onTimeBorrowedSeg})
                            </span>
                            <span className="flex items-center gap-1.5" style={{ color: "var(--ab-on-surface-dim)" }}>
                                <span className="w-2.5 h-2.5 rounded-sm bg-[#ef4444]" />
                                Overdue ({overdueSeg})
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Borrow Requests + Recent Returns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div className="astral-card">
                    <div className="astral-card-header">
                        <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-gray-700">
                            <span className="material-symbols-outlined text-lg text-[#7c3aed]">
                                handshake
                            </span>
                            Recent Borrow Requests
                        </h3>
                        <Link href="/reservations" className="text-xs text-[#7c3aed] font-semibold hover:underline">
                            View All
                        </Link>
                    </div>
                    <div className="divide-y divide-gray-100">
                        {stats.recentRequests.length === 0 ? (
                            <div className="px-5 py-8 text-center text-gray-400 text-sm">No recent requests</div>
                        ) : (
                            stats.recentRequests.map((r) => {
                                const initials = r.studentName
                                    .split(" ")
                                    .map((n) => n[0])
                                    .join("")
                                    .substring(0, 2)
                                    .toUpperCase();
                                return (
                                    <div key={r.id} className="flex items-center gap-3 px-5 py-3.5">
                                        <div className="w-9 h-9 rounded-lg bg-purple-100 text-[#7c3aed] dark:bg-purple-500/20 dark:text-purple-300 flex items-center justify-center text-xs font-bold">
                                            {initials}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold text-gray-800 truncate">
                                                {r.studentName}
                                            </p>
                                            <p className="text-xs text-gray-400 truncate">
                                                Student ID: {r.studentNumber} · {r.bookTitle}
                                            </p>
                                        </div>
                                        <StatusBadge status={r.status === "active" ? "pending" : r.status} />
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="astral-card">
                    <div className="astral-card-header">
                        <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-gray-700">
                            <span className="material-symbols-outlined text-lg text-emerald-600">
                                assignment_return
                            </span>
                            Recent Returns
                        </h3>
                        <Link href="/circulation" className="text-xs text-[#7c3aed] font-semibold hover:underline">
                            View All
                        </Link>
                    </div>
                    <div className="divide-y divide-gray-100">
                        {stats.recentReturns.length === 0 ? (
                            <div className="px-5 py-8 text-center text-gray-400 text-sm">No recent returns</div>
                        ) : (
                            stats.recentReturns.map((t) => (
                                <div key={t.id} className="flex items-center gap-3 px-5 py-3.5">
                                    <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center">
                                        <span className="material-symbols-outlined text-lg">
                                            assignment_return
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-gray-800 truncate">
                                            {t.bookTitle}
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            {t.studentName} · {t.dateReturned}
                                        </p>
                                    </div>
                                    <StatusBadge status="returned" />
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Critical Alerts */}
            <div className="astral-card mb-6">
                <div className="astral-card-header">
                    <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-gray-700">
                        <span className="material-symbols-outlined text-lg text-red-500">bolt</span>
                        Critical Alerts
                    </h3>
                </div>
                <div className="divide-y divide-gray-100">
                    {stats.overdueLoansCount === 0 && stats.pendingFinesCount === 0 ? (
                        <div className="px-5 py-8 text-center text-gray-400 text-sm">No critical alerts</div>
                    ) : (
                        <>
                            {stats.overdueLoansCount > 0 && (
                                <Link
                                    href="/circulation?status=overdue"
                                    className="flex items-center gap-3 px-5 py-3.5 hover:bg-purple-500/5 transition-colors"
                                >
                                    <div className="w-9 h-9 rounded-lg bg-red-100 text-red-500 dark:bg-red-500/20 flex items-center justify-center">
                                        <span className="material-symbols-outlined text-lg">error</span>
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm font-semibold text-gray-800">
                                            Overdue: {stats.overdueLoansCount} Book(s)
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            Borrower notification and return follow-up required
                                        </p>
                                    </div>
                                    <span className="text-xs text-red-500 font-semibold">
                                        {stats.overdueLoansCount > 3 ? "Critical" : "Warning"}
                                    </span>
                                </Link>
                            )}
                            {stats.pendingFinesCount > 0 && (
                                <Link
                                    href="/fines"
                                    className="flex items-center gap-3 px-5 py-3.5 hover:bg-purple-500/5 transition-colors"
                                >
                                    <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-500 dark:bg-amber-500/20 flex items-center justify-center">
                                        <span className="material-symbols-outlined text-lg">payments</span>
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm font-semibold text-gray-800">
                                            {stats.pendingFinesCount} Pending Fine(s)
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            ₱{stats.pendingFinesTotal.toFixed(0)} total outstanding
                                        </p>
                                    </div>
                                    <span className="text-xs text-amber-600 font-semibold">Action Needed</span>
                                </Link>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Library Attendance Tracker (20 FEATI Programs) */}
            <div className="astral-card mb-6">
                <div className="astral-card-header">
                    <div className="flex items-center gap-2">
                        <span
                            className="material-symbols-outlined text-lg text-[#7c3aed]"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                            groups
                        </span>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                            Library Attendance Tracker
                        </h3>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-400 font-medium">
                            {stats.attendanceSummary.today} visit
                            {stats.attendanceSummary.today !== 1 ? "s" : ""} today
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Live
                        </span>
                    </div>
                </div>
                <div className="astral-card-body">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                        <div className="px-4 py-3 rounded-xl bg-purple-50 border border-purple-100 dark:bg-purple-500/10 dark:border-purple-500/20">
                            <p className="text-2xl font-bold text-purple-700 dark:text-purple-300">
                                {stats.attendanceSummary.today}
                            </p>
                            <p className="text-[11px] text-purple-500 dark:text-purple-400 font-medium uppercase">
                                Today
                            </p>
                        </div>
                        <div className="px-4 py-3 rounded-xl bg-blue-50 border border-blue-100 dark:bg-blue-500/10 dark:border-blue-500/20">
                            <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                                {stats.attendanceSummary.week}
                            </p>
                            <p className="text-[11px] text-blue-500 dark:text-blue-400 font-medium uppercase">
                                This Week
                            </p>
                        </div>
                        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/20">
                            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                                {stats.attendanceSummary.month}
                            </p>
                            <p className="text-[11px] text-emerald-500 dark:text-emerald-400 font-medium uppercase">
                                This Month
                            </p>
                        </div>
                        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 dark:bg-amber-500/10 dark:border-amber-500/20">
                            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                                {stats.attendanceSummary.year}
                            </p>
                            <p className="text-[11px] text-amber-500 dark:text-amber-400 font-medium uppercase">
                                This Year
                            </p>
                        </div>
                    </div>

                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
                        Attendance by Program
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {stats.programAttendance.map((p, idx) => {
                            const color = PROG_COLORS[idx % PROG_COLORS.length];
                            return (
                                <div
                                    key={p.program}
                                    className="rounded-xl border border-gray-200 bg-white overflow-hidden hover:shadow-md transition-shadow"
                                >
                                    <div
                                        className="px-4 py-2.5 flex items-center justify-between border-b"
                                        style={{ borderColor: "var(--ab-outline-dim)" }}
                                    >
                                        <div className="flex items-center gap-2">
                                            <span
                                                className="w-2.5 h-2.5 rounded-full"
                                                style={{ background: color }}
                                            />
                                            <span className="font-bold text-sm text-gray-800">
                                                {p.program}
                                            </span>
                                        </div>
                                        {p.todayCount > 0 ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                                                Present
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-gray-50 text-gray-400 border border-gray-200">
                                                —
                                            </span>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-3 divide-x divide-gray-100">
                                        <div className="px-3 py-2.5 text-center">
                                            <p className="text-lg font-bold text-gray-800">{p.todayCount}</p>
                                            <p className="text-[10px] text-gray-400 uppercase tracking-wide">
                                                Today
                                            </p>
                                        </div>
                                        <div className="px-3 py-2.5 text-center">
                                            <p className="text-lg font-bold text-gray-800">{p.monthCount}</p>
                                            <p className="text-[10px] text-gray-400 uppercase tracking-wide">
                                                Month
                                            </p>
                                        </div>
                                        <div className="px-3 py-2.5 text-center">
                                            <p className="text-lg font-bold text-gray-800">{p.yearCount}</p>
                                            <p className="text-[10px] text-gray-400 uppercase tracking-wide">
                                                Year
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Live System Logs */}
            <div className="astral-card">
                <div className="astral-card-header">
                    <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-gray-700">
                        <span className="material-symbols-outlined text-lg text-gray-400">terminal</span>
                        Live System Logs
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Real-Time
                    </span>
                </div>
                <div className="overflow-x-auto">
                    <table className="astral-table">
                        <thead>
                            <tr>
                                <th>Activity</th>
                                <th>User</th>
                                <th>Details</th>
                                <th>Time</th>
                            </tr>
                        </thead>
                        <tbody>
                            {stats.recentLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="text-center text-gray-400 py-8">
                                        No recent activity.
                                    </td>
                                </tr>
                            ) : (
                                stats.recentLogs.map((log) => {
                                    const initials = (log.user || "SY")
                                        .split(" ")
                                        .map((n) => n[0])
                                        .join("")
                                        .substring(0, 2)
                                        .toUpperCase();
                                    return (
                                        <tr key={log.id}>
                                            <td className="whitespace-nowrap">
                                                <span
                                                    style={{ color: getActionColor(log.action) }}
                                                    className="font-semibold text-xs uppercase"
                                                >
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center text-[10px] font-bold">
                                                        {initials}
                                                    </div>
                                                    <span className="font-medium text-sm">{log.user}</span>
                                                </div>
                                            </td>
                                            <td className="text-gray-500 text-sm">
                                                {log.details || log.entity}
                                            </td>
                                            <td className="text-gray-400 text-xs whitespace-nowrap">
                                                {new Date(log.createdAt).toLocaleString()}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
