"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

export default function LocSearchPage() {
    const [inputVal, setInputVal] = useState("aeronautical engineering");
    const [submittedQuery, setSubmittedQuery] = useState("aeronautical engineering");
    const [page, setPage] = useState(1);

    const utils = trpc.useUtils();
    const { data, isFetching } = trpc.books.searchLoc.useQuery(
        { query: submittedQuery, page },
        { enabled: !!submittedQuery }
    );

    const importMut = trpc.books.create.useMutation({
        onSuccess: (bk) => {
            toast.success(`Imported "${bk.title}" into AklatBayon catalog!`);
            utils.books.list.invalidate();
            utils.books.publicCatalog.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputVal.trim()) return;
        setPage(1);
        setSubmittedQuery(inputVal.trim());
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-950/90 to-slate-900 border border-slate-800 rounded-2xl p-6">
                <h1 className="text-2xl font-bold text-white">Library of Congress Copy Cataloging</h1>
                <p className="text-sm text-slate-400 mt-1">
                    Query authoritative bibliographic metadata from loc.gov and import records directly with LCC call numbers.
                </p>

                <form onSubmit={handleSearch} className="mt-4 flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                        <Input
                            value={inputVal}
                            onChange={(e) => setInputVal(e.target.value)}
                            placeholder="Search Library of Congress by title, author, ISBN, or subject..."
                        />
                    </div>
                    <Button type="submit" loading={isFetching}>
                        Search LOC Catalog
                    </Button>
                </form>
            </div>

            {data?.error && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
                    {data.error}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(data?.results ?? []).map((item) => (
                    <div
                        key={item.locId}
                        className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 font-mono text-xs">
                                    LCC: {item.callNumber}
                                </span>
                                {item.year && <span className="text-xs text-slate-400">{item.year}</span>}
                            </div>
                            <h3 className="text-base font-semibold text-white leading-snug">{item.title}</h3>
                            <p className="text-xs text-slate-400">{item.author}</p>
                            {item.subjects.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {item.subjects.map((sub) => (
                                        <span
                                            key={sub}
                                            className="px-2 py-0.5 rounded-md bg-slate-800 text-[11px] text-slate-300"
                                        >
                                            {sub}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                            <span className="text-[11px] font-mono text-slate-500 truncate max-w-[180px]">
                                ID: {item.isbn}
                            </span>
                            <Button
                                size="sm"
                                onClick={() =>
                                    importMut.mutate({
                                        title: item.title.slice(0, 480),
                                        isbn: item.isbn.slice(0, 28),
                                        authorNameNew: item.author.slice(0, 180),
                                        callNumber: item.callNumber.slice(0, 95),
                                        year: item.year ?? undefined,
                                        copies: 1,
                                    })
                                }
                                loading={importMut.isPending}
                            >
                                + Import to Catalog
                            </Button>
                        </div>
                    </div>
                ))}
            </div>

            {data && data.results.length > 0 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={page <= 1 || isFetching}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                        Previous
                    </Button>
                    <span className="text-xs text-slate-400">Page {page}</span>
                    <Button variant="outline" size="sm" disabled={isFetching} onClick={() => setPage((p) => p + 1)}>
                        Next
                    </Button>
                </div>
            )}
        </div>
    );
}
