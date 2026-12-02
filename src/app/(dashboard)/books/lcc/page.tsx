"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { StatusBadge } from "@/components/ui/data-table";

export default function LccBrowserPage() {
    const [selectedLetter, setSelectedLetter] = useState<string>("");
    const [selectedSub, setSelectedSub] = useState<string>("");

    const { data: lccClasses = [], isLoading: loadingClasses } = trpc.books.listLccClasses.useQuery();
    const activePrefix = selectedSub || selectedLetter;
    const { data: matchingBooks = [], isLoading: loadingBooks } = trpc.books.publicCatalog.useQuery({
        lccPrefix: activePrefix || undefined,
    });

    const activeClass = lccClasses.find((c) => c.letter === selectedLetter);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">Library of Congress Classification (LCC) Browser</h1>
                <p className="text-sm text-slate-400">
                    Navigate FEATI University Library holdings across all 21 LCC classes and subclasses.
                </p>
            </div>

            {loadingClasses ? (
                <p className="text-slate-400 text-sm">Loading LCC classification schedule...</p>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-3">
                    {lccClasses.map((cls) => {
                        const isSelected = selectedLetter === cls.letter;
                        return (
                            <button
                                key={cls.id}
                                onClick={() => {
                                    setSelectedLetter(isSelected ? "" : cls.letter);
                                    setSelectedSub("");
                                }}
                                className={`text-left p-3.5 rounded-2xl border transition-all ${
                                    isSelected
                                        ? "bg-blue-600/20 border-blue-500 text-white shadow-lg shadow-blue-500/10"
                                        : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700"
                                }`}
                            >
                                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 font-bold text-base mb-2">
                                    {cls.letter}
                                </span>
                                <p className="text-xs font-semibold leading-snug line-clamp-2">{cls.name}</p>
                            </button>
                        );
                    })}
                </div>
            )}

            {activeClass && Array.isArray(activeClass.subclasses) && (
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-white">
                            Class {activeClass.letter}: {activeClass.name} — Subclasses
                        </h2>
                        <button
                            onClick={() => {
                                setSelectedLetter("");
                                setSelectedSub("");
                            }}
                            className="text-xs text-blue-400 hover:underline"
                        >
                            Clear Filter
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {(activeClass.subclasses as string[]).map((sub) => {
                            const code = sub.split("-")[0].trim();
                            const active = selectedSub === code;
                            return (
                                <button
                                    key={sub}
                                    onClick={() => setSelectedSub(active ? "" : code)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                                        active
                                            ? "bg-blue-600 text-white border-blue-500"
                                            : "bg-slate-800/70 text-slate-300 border-slate-700 hover:text-white"
                                    }`}
                                >
                                    {sub}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Filtered Holdings */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-white">
                        {activePrefix ? `Holdings under LCC "${activePrefix}"` : "All LCC-Classified Holdings"}
                    </h2>
                    <span className="text-xs text-slate-400">{matchingBooks.length} title(s)</span>
                </div>
                <div className="divide-y divide-slate-800/60">
                    {loadingBooks ? (
                        <p className="p-8 text-center text-sm text-slate-400">Loading books...</p>
                    ) : matchingBooks.length === 0 ? (
                        <p className="p-8 text-center text-sm text-slate-500">
                            No cataloged books currently start with call number prefix &ldquo;{activePrefix}&rdquo;.
                        </p>
                    ) : (
                        matchingBooks.map((bk) => (
                            <div key={bk.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 font-mono text-xs font-semibold">
                                            {bk.callNumber || "Unassigned"}
                                        </span>
                                        <span className="text-xs text-slate-500">{bk.categoryName}</span>
                                    </div>
                                    <p className="text-sm font-semibold text-white mt-1">{bk.title}</p>
                                    <p className="text-xs text-slate-400">
                                        {bk.authorName} • {bk.publisherName} {bk.year ? `(${bk.year})` : ""} • ISBN {bk.isbn}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-xs font-medium text-slate-300">
                                        {bk.available}/{bk.copies} available
                                    </span>
                                    <StatusBadge status={bk.available > 0 ? "available" : "borrowed"} />
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
