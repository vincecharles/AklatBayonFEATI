"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { trpc } from "@/trpc/client";
import { toast } from "@/components/ui/toast";

const TAG_COLORS = [
    "bg-orange-500/10 text-orange-400 border-orange-500/20",
    "bg-purple-500/10 text-purple-400 border-purple-500/20",
    "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    "bg-blue-500/10 text-blue-400 border-blue-500/20",
    "bg-pink-500/10 text-pink-400 border-pink-500/20",
];

const COVER_HUES = [0, 25, 240, 280, 160, 340, 200, 60];

function CentralRepositoryContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: session } = useSession();
    const utils = trpc.useUtils();

    const initialQ = searchParams.get("q") ?? "";
    const [search, setSearch] = useState(initialQ);
    const [categoryId, setCategoryId] = useState("");
    const [authorId, setAuthorId] = useState("");
    const [publisherId, setPublisherId] = useState("");
    const [sortBy, setSortBy] = useState("title-az");
    const [yearMin, setYearMin] = useState("");
    const [yearMax, setYearMax] = useState("");
    const [availableOnly, setAvailableOnly] = useState(false);

    const { data: meta } = trpc.books.publicMeta.useQuery();
    const { data: rawBooks = [], isLoading } = trpc.books.publicCatalog.useQuery({
        search: search.trim() || undefined,
        categoryId: categoryId || undefined,
        availableOnly,
    });

    const aiMut = trpc.books.aiDiscovery.useMutation({
        onError: (e) => toast.error(e.message),
    });

    const reserveMut = trpc.reservations.create.useMutation({
        onSuccess: () => {
            toast.success("Reservation placed! You will be notified when the copy is ready for pickup.");
            utils.books.publicCatalog.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const filteredBooks = useMemo(() => {
        let list = [...rawBooks];
        if (authorId) list = list.filter((b) => b.authorId === authorId);
        if (publisherId) list = list.filter((b) => b.publisherId === publisherId);
        if (yearMin) list = list.filter((b) => (b.year ?? 0) >= Number(yearMin));
        if (yearMax) list = list.filter((b) => (b.year ?? 9999) <= Number(yearMax));

        if (sortBy === "title-az") list.sort((a, b) => a.title.localeCompare(b.title));
        else if (sortBy === "title-za") list.sort((a, b) => b.title.localeCompare(a.title));
        else if (sortBy === "newest") list.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
        else if (sortBy === "oldest") list.sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
        return list;
    }, [rawBooks, authorId, publisherId, yearMin, yearMax, sortBy]);

    const featuredBook = rawBooks[0];

    const handleReserve = (bookId: string) => {
        if (!session || session.user.roleId === "guest") {
            router.push("/login?callbackUrl=/catalog");
            return;
        }
        if (session.user.studentId) {
            reserveMut.mutate({ studentId: session.user.studentId, bookId });
        } else {
            router.push("/reservations");
        }
    };

    const runAiSearch = () => {
        const q = search.trim() || "engineering networks algorithms";
        aiMut.mutate({ query: q, availableOnly });
    };

    return (
        <div
            className="min-h-screen pb-20"
            style={{ background: "#111125", color: "#e2e0fc" }}
        >
            <style>{`
                .repo-search-glow {
                    box-shadow: 0 0 30px rgba(255,181,153,0.15), 0 0 60px rgba(255,181,153,0.05);
                }
                .repo-search-glow:focus-within {
                    box-shadow: 0 0 40px rgba(255,181,153,0.25), 0 0 80px rgba(255,181,153,0.08);
                }
                .repo-book-card {
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .repo-book-card:hover {
                    transform: translateY(-6px);
                    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
                }
            `}</style>

            {/* Hero Discovery Section */}
            <div
                className="relative text-center py-16 px-4 mb-8 overflow-hidden"
                style={{
                    background: "linear-gradient(180deg, #111125 0%, #1a1a2e 50%, #111125 100%)",
                }}
            >
                <div
                    className="pointer-events-none absolute inset-0 opacity-30"
                    style={{
                        background:
                            "radial-gradient(ellipse at center, rgba(255,181,153,0.14) 0%, transparent 70%)",
                    }}
                />
                <div className="relative z-10 max-w-2xl mx-auto">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-orange-500/10 border border-orange-500/20 rounded-full mb-6">
                        <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
                        <span className="text-[10px] font-bold text-orange-400 uppercase tracking-[0.2em]">
                            AI-Powered Discovery
                        </span>
                    </div>

                    <h1 className="text-4xl sm:text-5xl font-black tracking-tighter leading-[1.15] pb-1 bg-gradient-to-r from-white via-orange-100 to-orange-300 bg-clip-text text-transparent mb-4">
                        Central Repository
                    </h1>
                    <p className="text-slate-400 text-sm sm:text-base mb-8">
                        Explore the collective wisdom of the AklatBayon FEATI archives. Discover indexed volumes and scholarly manuscripts.
                    </p>

                    {/* Glowing Search Bar */}
                    <div className="repo-search-glow max-w-xl mx-auto bg-[#1a1a2e] border border-orange-500/20 rounded-2xl p-1 transition-all">
                        <div className="flex items-center min-w-0">
                            <span className="material-symbols-outlined text-orange-400 pl-3 sm:pl-4 text-xl shrink-0">
                                search
                            </span>
                            <input
                                type="text"
                                id="search-input"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search the repository..."
                                className="min-w-0 flex-1 bg-transparent py-3 sm:py-3.5 px-2.5 sm:px-4 text-white placeholder-slate-500 focus:outline-none text-sm sm:text-lg"
                            />
                            <button
                                type="button"
                                onClick={runAiSearch}
                                className="mr-1 sm:mr-2 px-3 sm:px-4 py-2 sm:py-2.5 shrink-0 whitespace-nowrap bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs sm:text-sm font-bold rounded-xl hover:from-orange-400 hover:to-orange-500 transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-sm">auto_awesome</span>
                                {aiMut.isPending ? "Thinking..." : "AI Search"}
                            </button>
                        </div>
                    </div>

                    {/* Category Filter Pills */}
                    <div className="flex flex-wrap gap-2 justify-center mt-6">
                        <button
                            type="button"
                            onClick={() => setCategoryId("")}
                            className={`px-3 py-1.5 text-xs font-bold rounded-full border transition-all cursor-pointer ${
                                categoryId === ""
                                    ? "bg-orange-500 text-white border-orange-400"
                                    : "bg-white/5 text-slate-300 border-white/10 hover:opacity-80"
                            }`}
                        >
                            All ({meta?.stats.totalTitles ?? rawBooks.length})
                        </button>
                        {(meta?.categories ?? []).map((c, idx) => (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => setCategoryId(categoryId === c.id ? "" : c.id)}
                                className={`px-3 py-1.5 text-xs font-bold rounded-full border transition-all cursor-pointer ${
                                    categoryId === c.id
                                        ? "ring-2 ring-orange-400 " + TAG_COLORS[idx % TAG_COLORS.length]
                                        : TAG_COLORS[idx % TAG_COLORS.length] + " hover:opacity-80"
                                }`}
                            >
                                {c.name}
                            </button>
                        ))}
                    </div>

                    {aiMut.data && (
                        <div className="mt-6 text-left bg-[#1a1a2e]/95 border border-orange-500/25 rounded-2xl p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-orange-400 mb-1 flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-sm">auto_awesome</span>
                                AI Discovery Synthesis
                            </p>
                            <p className="text-sm text-slate-200 leading-relaxed">{aiMut.data.synthesis}</p>
                        </div>
                    )}
                </div>
            </div>

            <main className="max-w-[1640px] w-full mx-auto px-4 sm:px-6 lg:px-10">
                {/* Action Nav Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#4ade80]" />
                        <span className="text-xs text-emerald-400 uppercase tracking-wider font-semibold">
                            System Online
                        </span>
                    </div>
                    <div className="flex items-center gap-4 sm:gap-5">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#ffb599] hover:underline"
                        >
                            <span className="material-symbols-outlined text-lg">badge</span>
                            RFID Tap
                        </Link>
                        {session ? (
                            <Link
                                href="/dashboard"
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#ffb599] hover:underline"
                            >
                                <span className="material-symbols-outlined text-lg">grid_view</span>
                                Dashboard
                            </Link>
                        ) : (
                            <Link
                                href="/login"
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#ffb599] hover:underline"
                            >
                                <span className="material-symbols-outlined text-lg">login</span>
                                Login
                            </Link>
                        )}
                    </div>
                </div>

                {/* Quick Filters Row */}
                <div className="flex flex-wrap gap-2.5 sm:gap-3 items-center mb-8 py-4 px-4 sm:px-5 bg-[#1a1a2e] border border-[#3a3a52]/60 rounded-2xl overflow-hidden">
                    <span className="text-xs text-slate-400 uppercase tracking-wider font-bold w-full sm:w-auto mr-1">
                        Quick Filters:
                    </span>
                    <select
                        aria-label="Category Filter"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="w-full sm:w-auto max-w-full sm:max-w-[200px] min-w-0 truncate bg-[#1e1e32] border border-[#3a3a52] text-[#e2e0fc] text-xs py-2 px-3.5 rounded-full focus:outline-none"
                    >
                        <option value="">All Categories</option>
                        {(meta?.categories ?? []).map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Author Filter"
                        value={authorId}
                        onChange={(e) => setAuthorId(e.target.value)}
                        className="w-full sm:w-auto max-w-full sm:max-w-[210px] min-w-0 truncate bg-[#1e1e32] border border-[#3a3a52] text-[#e2e0fc] text-xs py-2 px-3.5 rounded-full focus:outline-none"
                    >
                        <option value="">Author</option>
                        {(meta?.authors ?? []).map((a) => (
                            <option key={a.id} value={a.id}>
                                {a.name}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Publisher Filter"
                        value={publisherId}
                        onChange={(e) => setPublisherId(e.target.value)}
                        className="w-full sm:w-auto max-w-full sm:max-w-[210px] min-w-0 truncate bg-[#1e1e32] border border-[#3a3a52] text-[#e2e0fc] text-xs py-2 px-3.5 rounded-full focus:outline-none"
                    >
                        <option value="">Publisher</option>
                        {(meta?.publishers ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Sort Order"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="w-full sm:w-auto max-w-full min-w-0 bg-[#1e1e32] border border-[#3a3a52] text-[#e2e0fc] text-xs py-2 px-3.5 rounded-full focus:outline-none"
                    >
                        <option value="title-az">Title A-Z</option>
                        <option value="title-za">Title Z-A</option>
                        <option value="newest">Newest First</option>
                        <option value="oldest">Oldest First</option>
                    </select>

                    <div className="flex items-center gap-2 lg:ml-auto">
                        <input
                            type="number"
                            placeholder="Year Min"
                            value={yearMin}
                            onChange={(e) => setYearMin(e.target.value)}
                            className="bg-[#1e1e32] border border-[#3a3a52] text-[#e2e0fc] text-xs py-2 px-3 rounded-full w-22 sm:w-24 focus:outline-none"
                        />
                        <span className="text-slate-500 text-xs">to</span>
                        <input
                            type="number"
                            placeholder="Year Max"
                            value={yearMax}
                            onChange={(e) => setYearMax(e.target.value)}
                            className="bg-[#1e1e32] border border-[#3a3a52] text-[#e2e0fc] text-xs py-2 px-3 rounded-full w-22 sm:w-24 focus:outline-none"
                        />
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={availableOnly}
                            onChange={(e) => setAvailableOnly(e.target.checked)}
                            className="w-4 h-4 rounded accent-orange-500"
                        />
                        <span className="text-xs text-slate-300 font-medium">Available only</span>
                    </label>
                </div>

                {/* Oracle's Pick Featured Banner */}
                {featuredBook && !search && !categoryId && (
                    <div className="mb-10">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 rounded-lg bg-gradient-to-r from-orange-500/20 to-purple-500/20 border border-orange-500/20">
                                <span className="material-symbols-outlined text-orange-400">
                                    auto_awesome
                                </span>
                            </div>
                            <div>
                                <h2 className="text-xl font-extrabold text-white tracking-tight">
                                    Oracle&apos;s Pick
                                </h2>
                                <p className="text-xs text-slate-400">
                                    Featured selection from the FEATI University Library archives
                                </p>
                            </div>
                        </div>

                        <div className="bg-gradient-to-r from-[#1a1a2e] to-[#28283d] border border-orange-500/15 rounded-2xl p-6 flex flex-col md:flex-row gap-6 items-center">
                            <div
                                className="w-36 h-48 rounded-xl flex items-center justify-center flex-shrink-0"
                                style={{
                                    background: "linear-gradient(135deg, hsl(25,40%,20%), hsl(25,50%,30%))",
                                }}
                            >
                                <span className="material-symbols-outlined text-6xl text-orange-400/40">
                                    auto_stories
                                </span>
                            </div>
                            <div className="flex-1">
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-orange-500/10 border border-orange-500/20 rounded-full text-[10px] font-bold text-orange-400 mb-3">
                                    <span className="material-symbols-outlined text-xs">auto_awesome</span>
                                    Featured Holding · {featuredBook.callNumber || "LCC"}
                                </div>
                                <h3 className="text-2xl font-bold text-white mb-2">{featuredBook.title}</h3>
                                <p className="text-sm text-slate-300 mb-2">
                                    {featuredBook.authorName} · {featuredBook.publisherName}{" "}
                                    {featuredBook.year ? `· ${featuredBook.year}` : ""}
                                </p>
                                <p className="text-xs text-slate-400 mb-4">
                                    Category: {featuredBook.categoryName} | ISBN: {featuredBook.isbn}
                                </p>
                                <div className="flex flex-wrap items-center gap-3">
                                    <span
                                        className={`text-xs px-3 py-1 rounded-full font-bold border ${
                                            featuredBook.available > 0
                                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                                                : "bg-red-500/10 text-red-400 border-red-500/25"
                                        }`}
                                    >
                                        {featuredBook.available > 0 ? "Available" : "Checked Out"}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                        {featuredBook.available} of {featuredBook.copies} copies on shelf
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleReserve(featuredBook.id)}
                                        className="ml-auto px-4 py-2 rounded-xl text-xs font-bold bg-orange-500/15 border border-orange-500/30 text-[#ffb599] hover:bg-orange-500/25 transition-colors cursor-pointer"
                                    >
                                        {session && session.user.roleId !== "guest"
                                            ? "Place Hold"
                                            : "Sign In to Reserve"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Book Cards Grid */}
                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
                        {Array.from({ length: 10 }).map((_, idx) => (
                            <div
                                key={idx}
                                className="h-72 rounded-2xl bg-[#1a1a2e] border border-[#3a3a52]/40 animate-pulse"
                            />
                        ))}
                    </div>
                ) : filteredBooks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-[#9b99b8]">
                        <span className="material-symbols-outlined text-5xl mb-3">search</span>
                        <p className="text-base">No volumes found in the repository.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
                        {filteredBooks.map((b, idx) => {
                            const isAvail = b.available > 0;
                            const pct = b.copies > 0 ? Math.round((b.available / b.copies) * 100) : 0;
                            const barColor = pct > 50 ? "#4ade80" : pct > 20 ? "#fbbf24" : "#f87171";
                            const hue = COVER_HUES[idx % COVER_HUES.length];

                            return (
                                <div
                                    key={b.id}
                                    className="repo-book-card bg-[#1a1a2e] rounded-2xl overflow-hidden border border-[#3a3a52]/50 flex flex-col"
                                >
                                    <div
                                        className="h-32 w-full flex items-center justify-center relative"
                                        style={{
                                            background: `linear-gradient(135deg, hsl(${hue},30%,15%) 0%, hsl(${hue},40%,25%) 100%)`,
                                        }}
                                    >
                                        <span
                                            className="material-symbols-outlined text-5xl"
                                            style={{ color: `hsl(${hue},60%,65%)`, opacity: 0.35 }}
                                        >
                                            menu_book
                                        </span>
                                        <div className="absolute top-3 right-3">
                                            <span
                                                className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full"
                                                style={{
                                                    background: isAvail
                                                        ? "rgba(74,222,128,0.15)"
                                                        : "rgba(248,113,113,0.15)",
                                                    color: isAvail ? "#4ade80" : "#f87171",
                                                    border: `1px solid ${
                                                        isAvail ? "rgba(74,222,128,0.3)" : "rgba(248,113,113,0.3)"
                                                    }`,
                                                }}
                                            >
                                                {isAvail ? "AVAILABLE" : "BORROWED"}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="p-5 flex-1 flex flex-col">
                                        {b.callNumber && (
                                            <div className="inline-block self-start text-[10px] text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-md mb-2 font-bold font-mono">
                                                {b.callNumber}
                                            </div>
                                        )}
                                        <h3 className="text-base font-bold text-white mb-2 leading-tight">
                                            {b.title}
                                        </h3>

                                        <div className="space-y-1 text-xs text-slate-400 mb-4">
                                            <div className="flex items-center gap-1.5">
                                                <span className="material-symbols-outlined text-sm text-slate-500">
                                                    edit
                                                </span>
                                                <span className="truncate">{b.authorName}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-slate-500">
                                                <span className="material-symbols-outlined text-sm">
                                                    apartment
                                                </span>
                                                <span className="truncate">{b.publisherName}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-slate-500">
                                                <span className="material-symbols-outlined text-sm">label</span>
                                                <span className="truncate">{b.categoryName}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-slate-500">
                                                <span className="material-symbols-outlined text-sm">barcode</span>
                                                <span className="font-mono">{b.isbn}</span>
                                            </div>
                                            {b.year && (
                                                <div className="flex items-center gap-1.5 text-slate-500">
                                                    <span className="material-symbols-outlined text-sm">event</span>
                                                    <span>{b.year}</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="mt-auto">
                                            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
                                                <span>
                                                    {b.available} of {b.copies} available
                                                </span>
                                                <span>{pct}%</span>
                                            </div>
                                            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mb-3">
                                                <div
                                                    className="h-full rounded-full transition-all"
                                                    style={{ width: `${pct}%`, background: barColor }}
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleReserve(b.id)}
                                                className="w-full py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-orange-500/20 hover:text-[#ffb599] border border-white/10 transition-colors cursor-pointer"
                                            >
                                                {session && session.user.roleId !== "guest"
                                                    ? "Reserve Volume"
                                                    : "Sign In to Reserve"}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>

            {/* Fixed Bottom Telemetry Status Bar */}
            <div
                className="fixed bottom-0 left-0 right-0 flex flex-wrap items-center justify-center px-4 gap-x-6 sm:gap-x-10 gap-y-1 py-2.5 sm:py-3 z-40 border-t border-[#3a3a52]/70 text-[11px] sm:text-xs text-[#9b99b8]"
                style={{ background: "rgba(26, 26, 46, 0.85)", backdropFilter: "blur(12px)" }}
            >
                <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#4ade80]" />
                    System Online
                </div>
                <div>
                    Available Shelf Volumes:{" "}
                    <span className="text-[#e2e0fc] font-bold">
                        {meta?.stats.availableVolumes ?? 0} / {meta?.stats.totalVolumes ?? 0}
                    </span>
                </div>
                <div className="hidden sm:block">
                    Indexed Titles:{" "}
                    <span className="text-[#ffb599] font-bold">{meta?.stats.totalTitles ?? rawBooks.length}</span>
                </div>
            </div>
        </div>
    );
}

export default function PublicCatalogPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#111125]" />}>
            <CentralRepositoryContent />
        </Suspense>
    );
}
