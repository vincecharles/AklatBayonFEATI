"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/data-table";

const SAMPLE_PROMPTS = [
    "Books about computer networks and operating systems",
    "Philippine history and Jose Rizal novels",
    "Electrical circuits and engineering mathematics",
    "Clean software architecture",
];

export default function AiSearchPage() {
    const [query, setQuery] = useState("");
    const [availableOnly, setAvailableOnly] = useState(false);

    const searchMut = trpc.books.aiDiscovery.useMutation();

    const runQuery = (q: string) => {
        if (!q.trim()) return;
        setQuery(q);
        searchMut.mutate({ query: q, availableOnly });
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-br from-indigo-950/80 via-slate-900 to-slate-900 border border-indigo-500/25 rounded-2xl p-6 space-y-4">
                <div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        Natural-Language Discovery
                    </span>
                    <h1 className="text-2xl font-bold text-white mt-2">AI-Assisted Catalog Search</h1>
                    <p className="text-sm text-slate-400 mt-1">
                        Ask conversational questions to discover relevant books, LCC shelf call numbers, and real-time availability.
                    </p>
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        runQuery(query);
                    }}
                    className="flex flex-col sm:flex-row gap-3"
                >
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Ask anything about the FEATI library collection..."
                        className="flex-1 h-12 px-4 rounded-xl bg-slate-950/80 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <Button type="submit" size="lg" loading={searchMut.isPending}>
                        Discover Books
                    </Button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                        {SAMPLE_PROMPTS.map((p) => (
                            <button
                                key={p}
                                type="button"
                                onClick={() => runQuery(p)}
                                className="px-3 py-1 rounded-full text-xs bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                            >
                                {p}
                            </button>
                        ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={availableOnly}
                            onChange={(e) => setAvailableOnly(e.target.checked)}
                            className="rounded border-slate-600"
                        />
                        Available on shelf only
                    </label>
                </div>
            </div>

            {searchMut.data && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-3">
                        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                            {searchMut.data.matches.length} Matching Catalog Title(s)
                        </h2>
                        {searchMut.data.matches.length === 0 ? (
                            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
                                No matching books found. Try one of the suggested academic topic prompts above.
                            </div>
                        ) : (
                            searchMut.data.matches.map((bk) => (
                                <div
                                    key={bk.id}
                                    className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 font-mono text-xs">
                                                {bk.callNumber || "Unassigned"}
                                            </span>
                                            <span className="text-xs text-slate-400">{bk.categoryName}</span>
                                        </div>
                                        <h3 className="text-base font-semibold text-white mt-1">{bk.title}</h3>
                                        <p className="text-xs text-slate-400">
                                            {bk.authorName} • {bk.publisherName} • ISBN {bk.isbn}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs text-slate-300">
                                            {bk.available}/{bk.copies} avail
                                        </span>
                                        <StatusBadge status={bk.available > 0 ? "available" : "borrowed"} />
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <div className="bg-slate-900/80 border border-indigo-500/20 rounded-2xl p-5 h-fit space-y-3">
                        <h3 className="text-sm font-semibold text-indigo-300 uppercase tracking-wider">
                            Collection Synthesis
                        </h3>
                        <p className="text-sm text-slate-200 leading-relaxed">{searchMut.data.synthesis}</p>
                    </div>
                </div>
            )}
        </div>
    );
}
