"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { trpc } from "@/trpc/client";

const PAGE_TITLES: Record<string, string> = {
    "/books": "Book Masterfile",
    "/books/authors": "Authors",
    "/books/publishers": "Publishers",
    "/books/categories": "Categories",
    "/books/lcc": "LCC Browser",
    "/books/loc-search": "LOC Search",
    "/books/ai-search": "AI Search",
    "/circulation": "Circulation & Returns",
    "/reservations": "Borrowing Requests",
    "/fines": "Fines Management",
    "/my-fines": "My Fines",
    "/history": "Borrowing History",
    "/attendance": "Attendance Logs",
    "/inventory": "Inventory Logistics",
    "/students": "Students",
    "/users": "Employees & Users",
    "/roles": "Role Management",
    "/profile": "My Profile",
    "/reports": "Reports",
    "/settings": "Borrowing Policies",
    "/audit-logs": "Audit Logs",
    "/api-docs": "API Documentation",
    "/harvest": "Library Harvest",
};

interface HeaderProps {
    onMobileMenuToggle: () => void;
}

export function Header({ onMobileMenuToggle }: HeaderProps) {
    const pathname = usePathname();
    const router = useRouter();
    const { data: session } = useSession();

    const [isDark, setIsDark] = useState(
        () => typeof document !== "undefined" && document.documentElement.classList.contains("dark")
    );
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);

    const isGuest = session?.user?.roleId === "guest" || session?.user?.roleName === "Guest";
    const { data: stats } = trpc.dashboard.stats.useQuery(undefined, {
        enabled: Boolean(session) && !isGuest,
        staleTime: 30_000,
    });

    const { data: searchBooks = [] } = trpc.books.publicCatalog.useQuery(
        { search: searchQuery.trim() },
        { enabled: searchOpen && searchQuery.trim().length > 0 }
    );

    const { data: searchStudents = [] } = trpc.students.list.useQuery(
        { search: searchQuery.trim() },
        { enabled: searchOpen && searchQuery.trim().length > 0 && !isGuest }
    );

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setSearchOpen((prev) => !prev);
            } else if (e.key === "Escape") {
                setSearchOpen(false);
                setUserMenuOpen(false);
                setNotifOpen(false);
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);

    const toggleTheme = () => {
        const nextDark = document.documentElement.classList.toggle("dark");
        setIsDark(nextDark);
        try {
            localStorage.setItem("aklatbayon_theme", nextDark ? "dark" : "light");
        } catch {
            // ignore storage errors
        }
    };

    const userName = session?.user?.name ?? "User";
    const roleName = session?.user?.roleName ?? "User";
    const initials = userName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase();

    const pageTitle =
        pathname === "/dashboard"
            ? `${roleName} Dashboard`
            : PAGE_TITLES[pathname] ?? "Dashboard";

    const overdueCount = stats?.overdueLoansCount ?? 0;
    const pendingReqCount = stats?.activeReservations ?? 0;

    return (
        <>
            <header id="top-header" className="astral-header">
                <div className="flex items-center gap-3 min-w-0">
                    <button
                        type="button"
                        onClick={onMobileMenuToggle}
                        className="sidebar-toggle-btn lg:hidden"
                        aria-label="Toggle menu"
                    >
                        <span className="material-symbols-outlined text-xl">menu</span>
                    </button>
                    <Link href="/dashboard" className="header-brand">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/images/logo.png" alt="FEATI Seal" className="header-logo" />
                        <span className="header-app-name">AklatBayon</span>
                    </Link>
                    <span className="header-page-title truncate">{pageTitle}</span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setSearchOpen(true)}
                        className="header-search"
                        id="header-search-trigger"
                    >
                        <span className="material-symbols-outlined header-search-icon">search</span>
                        <span className="header-search-text">Search records...</span>
                        <kbd className="header-search-kbd">⌘K</kbd>
                    </button>

                    {/* Notifications */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setNotifOpen((v) => !v);
                                setUserMenuOpen(false);
                            }}
                            className="header-icon-btn"
                            title="Notifications"
                        >
                            <span className="material-symbols-outlined">notifications</span>
                            {overdueCount > 0 && <span className="header-notif-dot" />}
                        </button>

                        {notifOpen && (
                            <div
                                className="absolute right-0 mt-2 w-72 rounded-2xl p-3 shadow-xl z-50"
                                style={{
                                    background: "var(--ab-surface)",
                                    border: "1px solid var(--ab-outline)",
                                }}
                            >
                                <p
                                    className="text-xs font-bold uppercase tracking-wider px-2 py-1"
                                    style={{ color: "var(--ab-on-surface-dim)" }}
                                >
                                    System Notifications
                                </p>
                                <div className="mt-1 space-y-1">
                                    {overdueCount > 0 ? (
                                        <Link
                                            href="/circulation?status=overdue"
                                            onClick={() => setNotifOpen(false)}
                                            className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-red-500/10 transition-colors"
                                        >
                                            <span className="material-symbols-outlined text-red-500 text-lg">
                                                warning
                                            </span>
                                            <div className="text-xs">
                                                <p className="font-semibold" style={{ color: "var(--ab-on-surface)" }}>
                                                    {overdueCount} Overdue Book(s)
                                                </p>
                                                <p style={{ color: "var(--ab-on-surface-dim)" }}>
                                                    Click to review borrower returns
                                                </p>
                                            </div>
                                        </Link>
                                    ) : null}
                                    {pendingReqCount > 0 ? (
                                        <Link
                                            href="/reservations"
                                            onClick={() => setNotifOpen(false)}
                                            className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-purple-500/10 transition-colors"
                                        >
                                            <span className="material-symbols-outlined text-[#7c3aed] text-lg">
                                                handshake
                                            </span>
                                            <div className="text-xs">
                                                <p className="font-semibold" style={{ color: "var(--ab-on-surface)" }}>
                                                    {pendingReqCount} Active Borrowing Request(s)
                                                </p>
                                                <p style={{ color: "var(--ab-on-surface-dim)" }}>
                                                    Pending hold queue items
                                                </p>
                                            </div>
                                        </Link>
                                    ) : null}
                                    {overdueCount === 0 && pendingReqCount === 0 && (
                                        <p
                                            className="text-xs text-center py-4"
                                            style={{ color: "var(--ab-on-surface-faint)" }}
                                        >
                                            All caught up! No urgent alerts.
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Light / Dark Theme Toggle */}
                    <button
                        type="button"
                        onClick={toggleTheme}
                        className="header-icon-btn"
                        title="Toggle Light/Dark Theme"
                        id="theme-toggle-btn"
                    >
                        <span className="material-symbols-outlined">
                            {isDark ? "light_mode" : "dark_mode"}
                        </span>
                    </button>

                    <div className="header-divider" />

                    {/* User Avatar & Menu */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setUserMenuOpen((v) => !v);
                                setNotifOpen(false);
                            }}
                            className="header-user"
                        >
                            <div className="header-user-info">
                                <span className="header-user-name">{userName}</span>
                                <span className="header-user-role">{roleName}</span>
                            </div>
                            <div className="header-avatar">{initials}</div>
                        </button>

                        {userMenuOpen && (
                            <div
                                className="absolute right-0 mt-2 w-56 rounded-2xl p-2 shadow-xl z-50"
                                style={{
                                    background: "var(--ab-surface)",
                                    border: "1px solid var(--ab-outline)",
                                }}
                            >
                                {!isGuest && (
                                    <Link
                                        href="/profile"
                                        onClick={() => setUserMenuOpen(false)}
                                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-purple-500/10 transition-colors"
                                        style={{ color: "var(--ab-on-surface)" }}
                                    >
                                        <span className="material-symbols-outlined text-base">person</span>
                                        My Profile
                                    </Link>
                                )}
                                <Link
                                    href="/catalog"
                                    onClick={() => setUserMenuOpen(false)}
                                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-purple-500/10 transition-colors"
                                    style={{ color: "var(--ab-on-surface)" }}
                                >
                                    <span className="material-symbols-outlined text-base">auto_stories</span>
                                    Central Repository (OPAC)
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => signOut({ callbackUrl: "/" })}
                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-colors mt-1"
                                >
                                    <span className="material-symbols-outlined text-base">logout</span>
                                    Sign Out
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* ⌘K Global Search Modal */}
            {searchOpen && (
                <div
                    className="search-modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setSearchOpen(false);
                    }}
                >
                    <div className="search-modal-container">
                        <div className="search-modal-header">
                            <span className="material-symbols-outlined search-modal-icon">search</span>
                            <input
                                type="text"
                                autoFocus
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search books, students, ISBN, or call numbers..."
                                className="search-modal-input"
                            />
                            <button
                                type="button"
                                onClick={() => setSearchOpen(false)}
                                className="search-modal-esc cursor-pointer"
                            >
                                ESC
                            </button>
                        </div>

                        <div className="search-modal-body">
                            {!searchQuery.trim() ? (
                                <div className="search-modal-empty">
                                    <span
                                        className="material-symbols-outlined"
                                        style={{ fontSize: 48, color: "var(--ab-on-surface-faint)" }}
                                    >
                                        manage_search
                                    </span>
                                    <p className="search-empty-title">Search AklatBayon</p>
                                    <p className="search-empty-sub">
                                        Search across catalog books, ISBNs, call numbers, and student records
                                    </p>
                                </div>
                            ) : searchBooks.length === 0 && searchStudents.length === 0 ? (
                                <div className="search-modal-empty">
                                    <p className="search-empty-title">No matching records</p>
                                    <p className="search-empty-sub">Try another title, author, or student ID</p>
                                </div>
                            ) : (
                                <>
                                    {searchBooks.length > 0 && (
                                        <div>
                                            <div className="search-section-label">Books</div>
                                            {searchBooks.slice(0, 6).map((b) => (
                                                <button
                                                    key={b.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSearchOpen(false);
                                                        router.push(isGuest ? `/catalog?q=${encodeURIComponent(b.title)}` : "/books");
                                                    }}
                                                    className="search-result-item w-full text-left"
                                                >
                                                    <div
                                                        className="search-result-icon"
                                                        style={{
                                                            background: "rgba(124, 58, 237, 0.1)",
                                                            color: "#7c3aed",
                                                        }}
                                                    >
                                                        <span className="material-symbols-outlined">auto_stories</span>
                                                    </div>
                                                    <div className="search-result-text">
                                                        <span className="search-result-title">{b.title}</span>
                                                        <span className="search-result-sub">
                                                            {b.callNumber || b.isbn} · {b.available}/{b.copies} available
                                                        </span>
                                                    </div>
                                                    <span className="material-symbols-outlined text-sm text-slate-400">
                                                        arrow_forward
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {searchStudents.length > 0 && (
                                        <div>
                                            <div className="search-section-label">Students</div>
                                            {searchStudents.slice(0, 4).map((s) => (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSearchOpen(false);
                                                        router.push("/students");
                                                    }}
                                                    className="search-result-item w-full text-left"
                                                >
                                                    <div
                                                        className="search-result-icon"
                                                        style={{
                                                            background: "rgba(59, 130, 246, 0.1)",
                                                            color: "#3b82f6",
                                                        }}
                                                    >
                                                        <span className="material-symbols-outlined">school</span>
                                                    </div>
                                                    <div className="search-result-text">
                                                        <span className="search-result-title">{s.name}</span>
                                                        <span className="search-result-sub">
                                                            {s.studentId} · {s.section || "Student"}
                                                        </span>
                                                    </div>
                                                    <span className="material-symbols-outlined text-sm text-slate-400">
                                                        arrow_forward
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="search-modal-footer">
                            <span className="text-[11px]" style={{ color: "var(--ab-on-surface-faint)" }}>
                                Click a result to open · ESC to close
                            </span>
                            <span className="text-[10px] font-semibold" style={{ color: "var(--ab-on-surface-faint)" }}>
                                Powered by AklatBayon
                            </span>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
