"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/data-table";
import { toast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/dates";

export default function HarvestPage() {
    const [tab, setTab] = useState<"sources" | "errors">("sources");
    const [open, setOpen] = useState(false);

    const utils = trpc.useUtils();
    const { data: sources = [] } = trpc.harvest.listSources.useQuery();
    const { data: errors = [] } = trpc.harvest.listErrors.useQuery();

    const [form, setForm] = useState({
        name: "",
        url: "",
        protocol: "oai-pmh" as "oai-pmh" | "rest" | "sru",
        metadataPrefix: "oai_dc",
        institution: "",
        region: "NCR",
    });

    const createMut = trpc.harvest.createSource.useMutation({
        onSuccess: () => {
            toast.success("Partner library OAI-PMH endpoint registered.");
            utils.harvest.listSources.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const harvestMut = trpc.harvest.runHarvest.useMutation({
        onSuccess: (res) => {
            toast.success(
                `Harvested ${res.importedCount} Dublin Core record(s) from ${res.sourceName} (${res.errorCount} validation warning(s)).`
            );
            utils.harvest.listSources.invalidate();
            utils.harvest.listErrors.invalidate();
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    const resolveMut = trpc.harvest.resolveError.useMutation({
        onSuccess: () => {
            toast.info("Harvest error updated.");
            utils.harvest.listErrors.invalidate();
        },
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Library Metadata Harvest (OAI-PMH)</h1>
                    <p className="text-sm text-slate-400">
                        Connect to ILC, PAARL, and CELPh partner repositories and ingest Dublin Core XML catalog records.
                    </p>
                </div>
                <Button onClick={() => setOpen(true)}>+ Register Library Source</Button>
            </div>

            <div className="flex gap-2">
                <button
                    onClick={() => setTab("sources")}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        tab === "sources"
                            ? "bg-[#7c3aed] text-white badge-keep-white"
                            : "bg-[var(--ab-surface)] text-[var(--ab-on-surface-dim)] border border-[var(--ab-outline)] hover:border-[#7c3aed] hover:text-[#7c3aed]"
                    }`}
                >
                    Partner Sources ({sources.length})
                </button>
                <button
                    onClick={() => setTab("errors")}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        tab === "errors"
                            ? "bg-[#7c3aed] text-white badge-keep-white"
                            : "bg-[var(--ab-surface)] text-[var(--ab-on-surface-dim)] border border-[var(--ab-outline)] hover:border-[#7c3aed] hover:text-[#7c3aed]"
                    }`}
                >
                    Dead-Letter Error Queue ({errors.filter((e) => e.status === "pending").length})
                </button>
            </div>

            {tab === "sources" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {sources.map((src) => (
                        <div
                            key={src.id}
                            className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-blue-500/15 text-blue-300 uppercase">
                                        {src.protocol} • {src.metadataPrefix}
                                    </span>
                                    <StatusBadge status={src.status} />
                                </div>
                                <h3 className="text-base font-bold text-white pt-1">{src.name}</h3>
                                <p className="text-xs text-slate-400">
                                    {src.institution || "Partner Institution"} • {src.region || "Philippines"}
                                </p>
                                <p className="text-xs font-mono text-slate-500 break-all">{src.url}</p>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                                <div className="text-xs text-slate-400">
                                    Last harvest:{" "}
                                    {src.lastHarvestedAt
                                        ? `${formatDateTime(src.lastHarvestedAt)} (${src.lastHarvestCount} rec)`
                                        : "Never run"}
                                </div>
                                <Button
                                    size="sm"
                                    onClick={() => harvestMut.mutate({ sourceId: src.id })}
                                    loading={harvestMut.isPending}
                                >
                                    Run OAI-PMH Harvest
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl divide-y divide-slate-800">
                    {errors.length === 0 ? (
                        <p className="p-8 text-center text-sm text-slate-500">
                            No harvest validation errors recorded.
                        </p>
                    ) : (
                        errors.map((err) => (
                            <div key={err.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-300 font-mono text-xs">
                                            {err.errorType}
                                        </span>
                                        <span className="text-xs text-slate-400">{err.sourceLibraryName}</span>
                                        <StatusBadge status={err.status} />
                                    </div>
                                    <p className="text-sm text-white">{err.errorMessage}</p>
                                    <p className="text-xs text-slate-500">{formatDateTime(err.createdAt)}</p>
                                </div>
                                {err.status === "pending" && (
                                    <div className="flex gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => resolveMut.mutate({ id: err.id, status: "resolved" })}
                                        >
                                            Mark Resolved
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => resolveMut.mutate({ id: err.id, status: "dismissed" })}
                                        >
                                            Dismiss
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            )}

            <Modal open={open} onClose={() => setOpen(false)} title="Register Partner Library Endpoint">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        createMut.mutate(form);
                    }}
                    className="space-y-4"
                >
                    <Input
                        label="Library Name"
                        required
                        placeholder="e.g. UST Miguel de Benavides Library"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                    <Input
                        label="OAI-PMH / API Base URL"
                        type="url"
                        required
                        placeholder="https://library.example.edu.ph/oai/request"
                        value={form.url}
                        onChange={(e) => setForm({ ...form, url: e.target.value })}
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <Select
                            label="Protocol"
                            value={form.protocol}
                            onChange={(e) => setForm({ ...form, protocol: e.target.value as "oai-pmh" | "rest" | "sru" })}
                            options={[
                                { value: "oai-pmh", label: "OAI-PMH 2.0" },
                                { value: "rest", label: "REST JSON" },
                                { value: "sru", label: "SRU / MARCXML" },
                            ]}
                        />
                        <Input
                            label="Metadata Prefix"
                            value={form.metadataPrefix}
                            onChange={(e) => setForm({ ...form, metadataPrefix: e.target.value })}
                        />
                        <Input
                            label="Institution / Consortium"
                            placeholder="PAARL / CELPh"
                            value={form.institution}
                            onChange={(e) => setForm({ ...form, institution: e.target.value })}
                        />
                        <Input
                            label="Region"
                            value={form.region}
                            onChange={(e) => setForm({ ...form, region: e.target.value })}
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={createMut.isPending}>
                            Register Endpoint
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
