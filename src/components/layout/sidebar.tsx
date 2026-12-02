"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { hasAnyPermission } from "@/lib/permissions";
import { trpc } from "@/trpc/client";

interface SidebarProps {
    mobileOpen: boolean;
    onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
    const pathname = usePathname();
    const { data: session } = useSession();

    const perms = session?.user?.permissions ?? [];
    const roleName = session?.user?.roleName ?? "Guest";
    const isGuest = session?.user?.roleId === "guest" || roleName === "Guest";
    const isAdmin = roleName === "System Administrator" || roleName === "Head Librarian";

    const can = (list: string[]) => isAdmin || hasAnyPermission(perms, list);

    const { data: stats } = trpc.dashboard.stats.useQuery(undefined, {
        enabled: Boolean(session) && !isGuest,
        staleTime: 30_000,
    });

    const userGroupPaths = ["/students", "/users"];
    const bookGroupPaths = [
        "/books/authors",
        "/books/publishers",
        "/books/categories",
        "/books/loc-search",
        "/books/lcc",
        "/books/ai-search",
    ];
    const setupGroupPaths = ["/settings", "/profile"];

    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
        users: userGroupPaths.includes(pathname),
        books: bookGroupPaths.includes(pathname),
        setup: setupGroupPaths.includes(pathname),
    });

    const toggleGroup = (key: string) =>
        setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

    const pendingRequests = stats?.activeReservations ?? 0;
    const overdueCount = stats?.overdueLoansCount ?? 0;

    return (
        <aside
            id="sidebar-nav"
            className={`astral-sidebar ${mobileOpen ? "sidebar-open" : ""}`}
        >
            <div className="sidebar-nav-items">
                {/* ── GENERAL ── */}
                <p className="sidebar-section-label">General</p>
                <Link
                    href="/dashboard"
                    onClick={onCloseMobile}
                    className={`sidebar-link ${pathname === "/dashboard" ? "active" : ""}`}
                >
                    <span
                        className="material-symbols-outlined sidebar-link-icon"
                        style={pathname === "/dashboard" ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    >
                        grid_view
                    </span>
                    <span>Dashboard</span>
                </Link>
                <Link
                    href="/catalog"
                    onClick={onCloseMobile}
                    className={`sidebar-link ${pathname === "/catalog" ? "active" : ""}`}
                >
                    <span className="material-symbols-outlined sidebar-link-icon">auto_stories</span>
                    <span>Central Repository</span>
                </Link>

                {/* ── MANAGEMENT ── */}
                {!isGuest && can(["can_manage_users", "can_manage_students"]) && (
                    <>
                        <p className="sidebar-section-label">Management</p>
                        <div>
                            <button
                                type="button"
                                onClick={() => toggleGroup("users")}
                                className={`sidebar-link ${userGroupPaths.includes(pathname) ? "active" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-link-icon">people</span>
                                <span>User Management</span>
                                <span
                                    className={`material-symbols-outlined sidebar-arrow ${
                                        openGroups.users ? "rotate-180" : ""
                                    }`}
                                >
                                    expand_more
                                </span>
                            </button>
                            {openGroups.users && (
                                <div className="sidebar-submenu">
                                    {can(["can_manage_students"]) && (
                                        <Link
                                            href="/students"
                                            onClick={onCloseMobile}
                                            className={`sidebar-sublink ${pathname === "/students" ? "active" : ""}`}
                                        >
                                            <span className="material-symbols-outlined sidebar-sublink-icon">
                                                school
                                            </span>
                                            <span>Students</span>
                                        </Link>
                                    )}
                                    {can(["can_manage_users"]) && (
                                        <Link
                                            href="/users"
                                            onClick={onCloseMobile}
                                            className={`sidebar-sublink ${pathname === "/users" ? "active" : ""}`}
                                        >
                                            <span className="material-symbols-outlined sidebar-sublink-icon">
                                                badge
                                            </span>
                                            <span>Employees</span>
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}

                {/* ── INVENTORY ── */}
                <p className="sidebar-section-label">Inventory</p>
                {!isGuest && (
                    <Link
                        href="/books"
                        onClick={onCloseMobile}
                        className={`sidebar-link ${pathname === "/books" ? "active" : ""}`}
                    >
                        <span
                            className="material-symbols-outlined sidebar-link-icon"
                            style={pathname === "/books" ? { fontVariationSettings: "'FILL' 1" } : undefined}
                        >
                            inventory
                        </span>
                        <span>Book Masterfile</span>
                    </Link>
                )}

                <div>
                    <button
                        type="button"
                        onClick={() => toggleGroup("books")}
                        className={`sidebar-link ${bookGroupPaths.includes(pathname) ? "active" : ""}`}
                    >
                        <span className="material-symbols-outlined sidebar-link-icon">edit_note</span>
                        <span>Book Management</span>
                        <span
                            className={`material-symbols-outlined sidebar-arrow ${
                                openGroups.books ? "rotate-180" : ""
                            }`}
                        >
                            expand_more
                        </span>
                    </button>
                    {openGroups.books && (
                        <div className="sidebar-submenu">
                            {!isGuest && can(["can_add_categories", "can_add_books"]) && (
                                <>
                                    <Link
                                        href="/books/authors"
                                        onClick={onCloseMobile}
                                        className={`sidebar-sublink ${pathname === "/books/authors" ? "active" : ""}`}
                                    >
                                        <span className="material-symbols-outlined sidebar-sublink-icon">edit</span>
                                        <span>Authors</span>
                                    </Link>
                                    <Link
                                        href="/books/publishers"
                                        onClick={onCloseMobile}
                                        className={`sidebar-sublink ${pathname === "/books/publishers" ? "active" : ""}`}
                                    >
                                        <span className="material-symbols-outlined sidebar-sublink-icon">
                                            apartment
                                        </span>
                                        <span>Publishers</span>
                                    </Link>
                                    <Link
                                        href="/books/categories"
                                        onClick={onCloseMobile}
                                        className={`sidebar-sublink ${pathname === "/books/categories" ? "active" : ""}`}
                                    >
                                        <span className="material-symbols-outlined sidebar-sublink-icon">sell</span>
                                        <span>Categories</span>
                                    </Link>
                                </>
                            )}
                            {!isGuest && (
                                <>
                                    {can(["can_add_books", "can_edit_books", "can_browse_catalog"]) && (
                                        <Link
                                            href="/books/loc-search"
                                            onClick={onCloseMobile}
                                            className={`sidebar-sublink ${
                                                pathname === "/books/loc-search" ? "active" : ""
                                            }`}
                                        >
                                            <span className="material-symbols-outlined sidebar-sublink-icon">
                                                account_balance
                                            </span>
                                            <span>LOC Search</span>
                                        </Link>
                                    )}
                                    <Link
                                        href="/books/lcc"
                                        onClick={onCloseMobile}
                                        className={`sidebar-sublink ${pathname === "/books/lcc" ? "active" : ""}`}
                                    >
                                        <span className="material-symbols-outlined sidebar-sublink-icon">
                                            account_tree
                                        </span>
                                        <span>LCC Browser</span>
                                    </Link>
                                </>
                            )}
                            <Link
                                href="/books/ai-search"
                                onClick={onCloseMobile}
                                className={`sidebar-sublink ${pathname === "/books/ai-search" ? "active" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-sublink-icon">auto_awesome</span>
                                <span>AI Search</span>
                            </Link>
                        </div>
                    )}
                </div>

                {!isGuest && can(["can_view_inventory", "can_manage_incoming", "can_manage_outgoing"]) && (
                    <Link
                        href="/inventory"
                        onClick={onCloseMobile}
                        className={`sidebar-link ${pathname === "/inventory" ? "active" : ""}`}
                    >
                        <span className="material-symbols-outlined sidebar-link-icon">south_west</span>
                        <span>Incoming &amp; Outgoing</span>
                    </Link>
                )}

                {/* ── OPERATIONS ── */}
                {!isGuest && (
                    <>
                        <p className="sidebar-section-label">Operations</p>
                        <Link
                            href="/reservations"
                            onClick={onCloseMobile}
                            className={`sidebar-link ${pathname === "/reservations" ? "active" : ""}`}
                        >
                            <span className="material-symbols-outlined sidebar-link-icon">handshake</span>
                            <span className="flex-1">Borrowing Requests</span>
                            {pendingRequests > 0 && <span className="sidebar-badge">{pendingRequests}</span>}
                        </Link>

                        {can(["can_issue_books", "can_return_books"]) && (
                            <Link
                                href="/circulation"
                                onClick={onCloseMobile}
                                className={`sidebar-link ${pathname === "/circulation" ? "active" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-link-icon">
                                    assignment_return
                                </span>
                                <span>Returns &amp; Circulation</span>
                            </Link>
                        )}

                        <Link
                            href="/history"
                            onClick={onCloseMobile}
                            className={`sidebar-link ${pathname === "/history" ? "active" : ""}`}
                        >
                            <span className="material-symbols-outlined sidebar-link-icon">history</span>
                            <span>Borrowing History</span>
                        </Link>

                        {can(["can_issue_books", "can_return_books", "can_manage_fines"]) && (
                            <Link
                                href="/circulation?status=overdue"
                                onClick={onCloseMobile}
                                className={`sidebar-link ${overdueCount > 0 ? "sidebar-link-red" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-link-icon">error_outline</span>
                                <span className="flex-1">Overdue Books</span>
                                {overdueCount > 0 && (
                                    <span className="sidebar-badge sidebar-badge-red">{overdueCount}</span>
                                )}
                            </Link>
                        )}

                        {can(["can_manage_fines", "can_view_reports"]) ? (
                            <Link
                                href="/fines"
                                onClick={onCloseMobile}
                                className={`sidebar-link ${pathname === "/fines" ? "active" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-link-icon">payments</span>
                                <span>Fines Management</span>
                            </Link>
                        ) : (
                            <Link
                                href="/my-fines"
                                onClick={onCloseMobile}
                                className={`sidebar-link ${pathname === "/my-fines" ? "active" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-link-icon">receipt_long</span>
                                <span>My Fines</span>
                            </Link>
                        )}

                        {can(["can_view_attendance", "can_view_audit_logs", "can_issue_books"]) && (
                            <Link
                                href="/attendance"
                                onClick={onCloseMobile}
                                className={`sidebar-link ${pathname === "/attendance" ? "active" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-link-icon">how_to_reg</span>
                                <span>Attendance Logs</span>
                            </Link>
                        )}
                    </>
                )}

                {/* ── SYSTEMS ADMIN ── */}
                {!isGuest &&
                    can([
                        "can_view_reports",
                        "can_manage_roles",
                        "can_manage_settings",
                        "can_view_audit_logs",
                    ]) && (
                        <>
                            <p className="sidebar-section-label">Systems Admin</p>
                            {can(["can_view_reports"]) && (
                                <Link
                                    href="/reports"
                                    onClick={onCloseMobile}
                                    className={`sidebar-link ${pathname === "/reports" ? "active" : ""}`}
                                >
                                    <span className="material-symbols-outlined sidebar-link-icon">analytics</span>
                                    <span>Reports</span>
                                </Link>
                            )}
                            {can(["can_manage_roles"]) && (
                                <Link
                                    href="/roles"
                                    onClick={onCloseMobile}
                                    className={`sidebar-link ${pathname === "/roles" ? "active" : ""}`}
                                >
                                    <span className="material-symbols-outlined sidebar-link-icon">
                                        admin_panel_settings
                                    </span>
                                    <span>Role Management</span>
                                </Link>
                            )}
                            {can(["can_manage_settings"]) && (
                                <Link
                                    href="/settings"
                                    onClick={onCloseMobile}
                                    className={`sidebar-link ${pathname === "/settings" ? "active" : ""}`}
                                >
                                    <span className="material-symbols-outlined sidebar-link-icon">policy</span>
                                    <span>Borrowing Policies</span>
                                </Link>
                            )}
                            {can(["can_view_audit_logs"]) && (
                                <Link
                                    href="/audit-logs"
                                    onClick={onCloseMobile}
                                    className={`sidebar-link ${pathname === "/audit-logs" ? "active" : ""}`}
                                >
                                    <span className="material-symbols-outlined sidebar-link-icon">receipt_long</span>
                                    <span>Audit Logs</span>
                                </Link>
                            )}

                            <div>
                                <button
                                    type="button"
                                    onClick={() => toggleGroup("setup")}
                                    className={`sidebar-link ${setupGroupPaths.includes(pathname) ? "active" : ""}`}
                                >
                                    <span className="material-symbols-outlined sidebar-link-icon">settings</span>
                                    <span>System Setup</span>
                                    <span
                                        className={`material-symbols-outlined sidebar-arrow ${
                                            openGroups.setup ? "rotate-180" : ""
                                        }`}
                                    >
                                        expand_more
                                    </span>
                                </button>
                                {openGroups.setup && (
                                    <div className="sidebar-submenu">
                                        <Link
                                            href="/profile"
                                            onClick={onCloseMobile}
                                            className={`sidebar-sublink ${pathname === "/profile" ? "active" : ""}`}
                                        >
                                            <span className="material-symbols-outlined sidebar-sublink-icon">
                                                person
                                            </span>
                                            <span>My Profile</span>
                                        </Link>
                                        {can(["can_manage_settings"]) && (
                                            <Link
                                                href="/settings"
                                                onClick={onCloseMobile}
                                                className={`sidebar-sublink ${
                                                    pathname === "/settings" ? "active" : ""
                                                }`}
                                            >
                                                <span className="material-symbols-outlined sidebar-sublink-icon">
                                                    tune
                                                </span>
                                                <span>System Configuration</span>
                                            </Link>
                                        )}
                                    </div>
                                )}
                            </div>

                            {can(["can_view_audit_logs"]) && (
                                <Link
                                    href="/api-docs"
                                    onClick={onCloseMobile}
                                    className={`sidebar-link ${pathname === "/api-docs" ? "active" : ""}`}
                                >
                                    <span className="material-symbols-outlined sidebar-link-icon">api</span>
                                    <span>API Documentation</span>
                                </Link>
                            )}
                            {can(["can_manage_settings", "can_add_books"]) && (
                                <Link
                                    href="/harvest"
                                    onClick={onCloseMobile}
                                    className={`sidebar-link ${pathname === "/harvest" ? "active" : ""}`}
                                >
                                    <span className="material-symbols-outlined sidebar-link-icon">hub</span>
                                    <span>Library Harvest</span>
                                </Link>
                            )}
                        </>
                    )}

                {/* Patron Account Link if not Systems Admin */}
                {!isGuest &&
                    !can([
                        "can_view_reports",
                        "can_manage_roles",
                        "can_manage_settings",
                        "can_view_audit_logs",
                    ]) && (
                        <>
                            <p className="sidebar-section-label">Account</p>
                            <Link
                                href="/profile"
                                onClick={onCloseMobile}
                                className={`sidebar-link ${pathname === "/profile" ? "active" : ""}`}
                            >
                                <span className="material-symbols-outlined sidebar-link-icon">person</span>
                                <span>My Profile</span>
                            </Link>
                        </>
                    )}
            </div>

            {/* Footer: Sign Out + Session Card */}
            <div
                className="mt-auto space-y-3 pt-4 px-3 pb-4 border-t"
                style={{ borderColor: "var(--ab-outline)" }}
            >
                <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="flex items-center justify-center gap-2 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 transition-colors dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30 cursor-pointer"
                >
                    <span className="material-symbols-outlined text-lg">logout</span>
                    <span>Sign Out</span>
                </button>
                <div
                    className="p-3.5 rounded-xl border"
                    style={{
                        background: "var(--ab-primary-container)",
                        borderColor: "var(--ab-outline-dim)",
                    }}
                >
                    <p className="text-xs font-semibold mb-0.5" style={{ color: "var(--ab-primary)" }}>
                        AklatBayon System
                    </p>
                    <p className="text-[10px] leading-tight" style={{ color: "var(--ab-on-surface-dim)" }}>
                        Session Active
                        <br />
                        {roleName}
                    </p>
                </div>
            </div>
        </aside>
    );
}
