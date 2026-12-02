"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/data-table";
import { toast } from "@/components/ui/toast";
import { canonicalIsbn, normalizeTitleKey } from "@/lib/isbn";

type InvTab = "overview" | "incoming" | "outgoing";

interface DraftLineItem {
    key: string;
    mode: "existing" | "new_edition";
    bookId: string;
    title: string;
    isbn: string;
    authorId: string;
    publisherId: string;
    categoryId: string;
    callNumber: string;
    year: string;
    confirmNewEdition: boolean;
    quantity: string;
    unitPrice: string;
}

interface ViewSlipState {
    direction: "incoming" | "outgoing";
    docNumber: string;
    date: string;
    referenceNumber: string | null;
    purpose: string | null;
    supplier: string | null;
    preparedByName: string;
    status: string;
    grandTotal: string;
    items: { bookId: string; title: string; isbn?: string; quantity: number; unitPrice: number; total: number }[];
}

function InventoryContent() {
    const searchParams = useSearchParams();
    const initialTabParam = searchParams.get("tab");
    const initialTab: InvTab =
        initialTabParam === "incoming" || initialTabParam === "outgoing" ? initialTabParam : "overview";

    const [tab, setTab] = useState<InvTab>(initialTab);
    const [overviewSearch, setOverviewSearch] = useState("");
    const [modalDir, setModalDir] = useState<"incoming" | "outgoing" | null>(null);
    const [viewSlip, setViewSlip] = useState<ViewSlipState | null>(null);

    const utils = trpc.useUtils();
    const { data: incoming = [] } = trpc.inventory.listIncoming.useQuery();
    const { data: outgoing = [] } = trpc.inventory.listOutgoing.useQuery();
    const { data: books = [] } = trpc.books.list.useQuery();
    const { data: authors = [] } = trpc.books.listAuthors.useQuery();
    const { data: publishers = [] } = trpc.books.listPublishers.useQuery();
    const { data: categories = [] } = trpc.books.listCategories.useQuery();

    const [docNumber, setDocNumber] = useState("");
    const [refNumber, setRefNumber] = useState("");
    const [purpose, setPurpose] = useState("New Purchase");
    const [supplier, setSupplier] = useState("");
    const [lines, setLines] = useState<DraftLineItem[]>([]);

    const invalidateAll = () => {
        utils.inventory.listIncoming.invalidate();
        utils.inventory.listOutgoing.invalidate();
        utils.books.list.invalidate();
        utils.dashboard.stats.invalidate();
    };

    const createIncMut = trpc.inventory.createIncoming.useMutation({
        onSuccess: (rec) => {
            toast.success(
                rec.status === "draft"
                    ? `Draft ${rec.incomingNumber} saved (stock unchanged until posted).`
                    : `Incoming ${rec.incomingNumber} posted and stock incremented.`
            );
            invalidateAll();
            setModalDir(null);
        },
        onError: (e) => toast.error(e.message),
    });

    const postIncMut = trpc.inventory.postIncoming.useMutation({
        onSuccess: (rec) => {
            toast.success(`Posted ${rec.incomingNumber}: stock committed.`);
            invalidateAll();
        },
        onError: (e) => toast.error(e.message),
    });

    const voidIncMut = trpc.inventory.voidIncoming.useMutation({
        onSuccess: (rec) => {
            toast.info(`Voided ${rec.incomingNumber} and reversed stock.`);
            invalidateAll();
        },
        onError: (e) => toast.error(e.message),
    });

    const createOutMut = trpc.inventory.createOutgoing.useMutation({
        onSuccess: (rec) => {
            toast.success(
                rec.status === "draft"
                    ? `Draft ${rec.outgoingNumber} saved.`
                    : `Outgoing ${rec.outgoingNumber} posted and shelf stock deducted.`
            );
            invalidateAll();
            setModalDir(null);
        },
        onError: (e) => toast.error(e.message),
    });

    const postOutMut = trpc.inventory.postOutgoing.useMutation({
        onSuccess: (rec) => {
            toast.success(`Posted ${rec.outgoingNumber}: stock deducted.`);
            invalidateAll();
        },
        onError: (e) => toast.error(e.message),
    });

    const voidOutMut = trpc.inventory.voidOutgoing.useMutation({
        onSuccess: (rec) => {
            toast.info(`Voided ${rec.outgoingNumber} and restored stock.`);
            invalidateAll();
        },
        onError: (e) => toast.error(e.message),
    });

    const makeDefaultLine = (): DraftLineItem => {
        const firstBook = books[0];
        return {
            key: Math.random().toString(36).slice(2),
            mode: "existing",
            bookId: firstBook?.id ?? "",
            title: firstBook?.title ?? "",
            isbn: "",
            authorId: authors[0]?.id ?? "",
            publisherId: publishers[0]?.id ?? "",
            categoryId: categories[0]?.id ?? "",
            callNumber: "",
            year: String(new Date().getFullYear()),
            confirmNewEdition: false,
            quantity: "2",
            unitPrice: "450",
        };
    };

    const openCreateModal = (dir: "incoming" | "outgoing") => {
        const prefix = dir === "incoming" ? "IN" : "OUT";
        const nextSeq = String((dir === "incoming" ? incoming.length : outgoing.length) + 1).padStart(4, "0");
        setDocNumber(`${prefix}-${new Date().getFullYear()}-${nextSeq}`);
        setRefNumber(`${dir === "incoming" ? "DR" : "AUTH"}-${new Date().getFullYear()}-${nextSeq}`);
        setPurpose(dir === "incoming" ? "New Purchase" : "Damaged / Weeded Withdrawal");
        setSupplier(dir === "incoming" ? "C & E Publishing" : "Withdrawn Section (4F)");
        setLines([
            {
                ...makeDefaultLine(),
                unitPrice: dir === "incoming" ? "450" : "0",
            },
        ]);
        setModalDir(dir);
    };

    const updateLine = (key: string, patch: Partial<DraftLineItem>) => {
        setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    };

    const addLine = () => setLines((prev) => [...prev, makeDefaultLine()]);
    const removeLine = (key: string) =>
        setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.key !== key) : prev));

    const grandTotalPreview = useMemo(
        () =>
            lines.reduce(
                (sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0),
                0
            ),
        [lines]
    );

    const submitSlip = (asDraft: boolean) => {
        if (!refNumber.trim()) {
            toast.error("Reference / Delivery Receipt number is required.");
            return;
        }
        if (modalDir === "incoming") {
            if (!supplier.trim()) {
                toast.error("Supplier / Donor name is required.");
                return;
            }
            createIncMut.mutate({
                incomingNumber: docNumber,
                referenceNumber: refNumber,
                purpose,
                supplier,
                asDraft,
                items: lines.map((l) => {
                    const existingBk = books.find((b) => b.id === l.bookId);
                    return {
                        mode: l.mode,
                        bookId: l.mode === "existing" ? l.bookId : undefined,
                        title: l.mode === "existing" ? existingBk?.title ?? "Book" : l.title,
                        isbn: l.mode === "new_edition" ? l.isbn : existingBk?.isbn,
                        authorId: l.mode === "new_edition" ? l.authorId || undefined : undefined,
                        publisherId: l.mode === "new_edition" ? l.publisherId || undefined : undefined,
                        categoryId: l.mode === "new_edition" ? l.categoryId || undefined : undefined,
                        callNumber: l.mode === "new_edition" ? l.callNumber || undefined : undefined,
                        year: l.mode === "new_edition" && l.year ? Number(l.year) : undefined,
                        confirmNewEdition: l.confirmNewEdition,
                        quantity: Math.max(1, Number(l.quantity) || 1),
                        unitPrice: Math.max(0, Number(l.unitPrice) || 0),
                    };
                }),
            });
        } else if (modalDir === "outgoing") {
            createOutMut.mutate({
                outgoingNumber: docNumber,
                referenceNumber: refNumber,
                purpose,
                supplier,
                asDraft,
                items: lines.map((l) => {
                    const existingBk = books.find((b) => b.id === l.bookId);
                    return {
                        bookId: l.bookId,
                        title: existingBk?.title ?? "Book",
                        quantity: Math.max(1, Number(l.quantity) || 1),
                        unitPrice: Math.max(0, Number(l.unitPrice) || 0),
                    };
                }),
            });
        }
    };

    const exportCsv = (dir: "incoming" | "outgoing") => {
        const list = dir === "incoming" ? incoming : outgoing;
        if (list.length === 0) {
            toast.warning("No records to export.");
            return;
        }
        const headers = [
            dir === "incoming" ? "Incoming #" : "Outgoing #",
            "Date",
            "Reference #",
            "Purpose",
            dir === "incoming" ? "Supplier" : "Destination",
            "Line Items",
            "Grand Total (PHP)",
            "Status",
            "Prepared By",
        ];
        const csvRows = list.map((r) => {
            const docNo = "incomingNumber" in r ? r.incomingNumber : r.outgoingNumber;
            return [
                docNo,
                r.date,
                r.referenceNumber ?? "",
                r.purpose ?? "",
                r.supplier ?? "",
                String(r.parsedItems.length),
                Number(r.grandTotal).toFixed(2),
                r.status === "completed" ? "Posted" : r.status,
                r.preparedByName,
            ]
                .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                .join(",");
        });
        const blob = new Blob([[headers.join(","), ...csvRows].join("\n")], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${dir}_inventory_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const printSlipWindow = (slip: ViewSlipState) => {
        const win = window.open("", "_blank", "width=760,height=900");
        if (!win) return;
        const rowsHtml = slip.items
            .map(
                (it, idx) => `
            <tr>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb">${idx + 1}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:600">${it.title}${
                    it.isbn ? `<br/><span style="font-weight:400;font-size:11px;color:#6b7280">ISBN: ${it.isbn}</span>` : ""
                }</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center">${it.quantity}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right">PHP ${it.unitPrice.toFixed(2)}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:600">PHP ${it.total.toFixed(2)}</td>
            </tr>`
            )
            .join("");

        win.document.write(`<!DOCTYPE html><html><head><title>${slip.docNumber}</title></head>
        <body style="font-family:Arial,sans-serif;padding:32px;color:#111">
            <div style="border-bottom:3px solid #7c3aed;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between">
                <div>
                    <h1 style="margin:0;color:#7c3aed;font-size:22px">AklatBayon</h1>
                    <p style="margin:2px 0 0;font-size:12px;color:#6b7280">FEATI University Library · Official Inventory Slip</p>
                </div>
                <div style="text-align:right">
                    <strong style="font-size:18px">${slip.docNumber}</strong><br/>
                    <span style="font-size:11px;text-transform:uppercase;color:#6b7280">${
                        slip.direction === "incoming" ? "Incoming Delivery Slip" : "Outgoing Withdrawal Slip"
                    } (${slip.status === "completed" ? "POSTED" : slip.status.toUpperCase()})</span>
                </div>
            </div>
            <p style="font-size:13px;line-height:1.7">
                <strong>Date:</strong> ${slip.date} &nbsp;|&nbsp;
                <strong>Reference #:</strong> ${slip.referenceNumber || "N/A"} &nbsp;|&nbsp;
                <strong>Purpose:</strong> ${slip.purpose || "N/A"}<br/>
                <strong>${slip.direction === "incoming" ? "Supplier / Donor" : "Destination"}:</strong> ${
            slip.supplier || "N/A"
        } &nbsp;|&nbsp;
                <strong>Prepared By:</strong> ${slip.preparedByName}
            </p>
            <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:13px">
                <thead>
                    <tr style="background:#f3f4f6">
                        <th style="padding:8px;text-align:left">#</th>
                        <th style="padding:8px;text-align:left">Title &amp; ISBN</th>
                        <th style="padding:8px;text-align:center">Qty</th>
                        <th style="padding:8px;text-align:right">Unit Price</th>
                        <th style="padding:8px;text-align:right">Total</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <h3 style="text-align:right;margin-top:16px">Grand Total: PHP ${Number(slip.grandTotal).toFixed(2)}</h3>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:48px;text-align:center;font-size:12px;color:#6b7280">
                <div style="border-top:1px solid #9ca3af;padding-top:8px">Prepared By: ${slip.preparedByName}</div>
                <div style="border-top:1px solid #9ca3af;padding-top:8px">Verified &amp; Approved By (Head Librarian)</div>
            </div>
            <script>window.onload = () => window.print();</script>
        </body></html>`);
        win.document.close();
    };

    // Overview metrics
    const activeBooks = books.filter((b) => b.status !== "inactive");
    const totalCopies = activeBooks.reduce((s, b) => s + b.copies, 0);
    const totalAvail = activeBooks.reduce((s, b) => s + b.available, 0);
    const checkedOut = Math.max(0, totalCopies - totalAvail);
    const postedIncomingCount = incoming.filter((r) => r.status === "completed").length;
    const postedOutgoingCount = outgoing.filter((r) => r.status === "completed").length;

    const filteredOverviewBooks = activeBooks.filter((b) => {
        if (!overviewSearch.trim()) return true;
        const q = overviewSearch.toLowerCase();
        return (
            b.title.toLowerCase().includes(q) ||
            b.isbn.toLowerCase().includes(q) ||
            b.authorName.toLowerCase().includes(q) ||
            b.publisherName.toLowerCase().includes(q)
        );
    });

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="astral-page-title flex items-center gap-2">
                        <span
                            className="material-symbols-outlined text-[#7c3aed]"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                            inventory_2
                        </span>
                        Book Inventory
                    </h1>
                    <p className="astral-page-subtitle">
                        Track stock levels, incoming supplier/donor deliveries (with ISO 2108 ISBN edition checks), and outgoing withdrawals.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={() => openCreateModal("incoming")}>
                        <span className="material-symbols-outlined text-base">south_west</span>
                        Add Incoming
                    </Button>
                    <Button variant="danger" onClick={() => openCreateModal("outgoing")}>
                        <span className="material-symbols-outlined text-base">north_east</span>
                        Add Outgoing
                    </Button>
                </div>
            </div>

            {/* 3 Tabs: Overview, Incoming Books, Outgoing Books */}
            <div className="flex flex-wrap gap-2">
                {(
                    [
                        { id: "overview", label: "Overview" },
                        { id: "incoming", label: `Incoming Books (${incoming.length})` },
                        { id: "outgoing", label: `Outgoing Books (${outgoing.length})` },
                    ] as const
                ).map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                            tab === t.id
                                ? "bg-[#7c3aed] text-white badge-keep-white"
                                : "bg-[var(--ab-surface)] text-[var(--ab-on-surface-dim)] border border-[var(--ab-outline)] hover:border-[#7c3aed] hover:text-[#7c3aed]"
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* TAB 1: OVERVIEW */}
            {tab === "overview" && (
                <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(124,58,237,0.1)", color: "#7c3aed" }}
                                >
                                    <span className="material-symbols-outlined">menu_book</span>
                                </div>
                            </div>
                            <p className="stat-label">Total Titles</p>
                            <p className="stat-value">{activeBooks.length}</p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(16,185,129,0.1)", color: "#10b981" }}
                                >
                                    <span className="material-symbols-outlined">content_copy</span>
                                </div>
                            </div>
                            <p className="stat-label">Total Copies</p>
                            <p className="stat-value">{totalCopies}</p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(59,130,246,0.1)", color: "#3b82f6" }}
                                >
                                    <span className="material-symbols-outlined">check_circle</span>
                                </div>
                            </div>
                            <p className="stat-label">Available</p>
                            <p className="stat-value">{totalAvail}</p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(245,158,11,0.1)", color: "#f59e0b" }}
                                >
                                    <span className="material-symbols-outlined">swap_horiz</span>
                                </div>
                            </div>
                            <p className="stat-label">Checked Out</p>
                            <p className="stat-value">{checkedOut}</p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(16,185,129,0.1)", color: "#10b981" }}
                                >
                                    <span className="material-symbols-outlined">south_west</span>
                                </div>
                            </div>
                            <p className="stat-label">Posted Incoming</p>
                            <p className="stat-value">{postedIncomingCount}</p>
                        </div>
                        <div className="astral-stat-card">
                            <div className="mb-3">
                                <div
                                    className="stat-icon"
                                    style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}
                                >
                                    <span className="material-symbols-outlined">north_east</span>
                                </div>
                            </div>
                            <p className="stat-label">Posted Outgoing</p>
                            <p className="stat-value">{postedOutgoingCount}</p>
                        </div>
                    </div>

                    <div className="astral-card">
                        <div className="astral-card-header flex-wrap gap-3">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-[#7c3aed] text-lg">list</span>
                                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                    Book Stock Overview
                                </h2>
                            </div>
                            <div className="w-full sm:w-64">
                                <Input
                                    placeholder="Search title, ISBN, publisher..."
                                    value={overviewSearch}
                                    onChange={(e) => setOverviewSearch(e.target.value)}
                                    icon={<span className="material-symbols-outlined text-lg">search</span>}
                                />
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="astral-table">
                                <thead>
                                    <tr>
                                        <th>Title &amp; Publisher</th>
                                        <th>ISBN</th>
                                        <th>Copies</th>
                                        <th>Available</th>
                                        <th>LCC Call #</th>
                                        <th style={{ minWidth: 150 }}>Shelf Availability</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredOverviewBooks.map((b) => {
                                        const pct = b.copies > 0 ? Math.round((b.available / b.copies) * 100) : 0;
                                        const color = pct > 50 ? "#10b981" : pct > 0 ? "#f59e0b" : "#ef4444";
                                        return (
                                            <tr key={b.id}>
                                                <td>
                                                    <p className="font-semibold">{b.title}</p>
                                                    <p className="text-xs" style={{ color: "var(--ab-on-surface-dim)" }}>
                                                        {b.authorName} · {b.publisherName}
                                                        {b.year ? ` (${b.year})` : ""}
                                                    </p>
                                                </td>
                                                <td className="font-mono text-xs">{b.isbn}</td>
                                                <td>{b.copies}</td>
                                                <td>{b.available}</td>
                                                <td className="font-mono text-xs">{b.callNumber || "—"}</td>
                                                <td>
                                                    <div className="flex items-center gap-2">
                                                        <div
                                                            className="w-full rounded-full h-2 overflow-hidden"
                                                            style={{ background: "var(--ab-outline)" }}
                                                        >
                                                            <div
                                                                className="h-2 rounded-full"
                                                                style={{ width: `${pct}%`, background: color }}
                                                            />
                                                        </div>
                                                        <span
                                                            className="text-xs font-semibold whitespace-nowrap"
                                                            style={{ color }}
                                                        >
                                                            {pct}%
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2 & 3: INCOMING / OUTGOING TABLES */}
            {(tab === "incoming" || tab === "outgoing") && (
                <div className="astral-card">
                    <div className="astral-card-header">
                        <div className="flex items-center gap-2">
                            <span
                                className={`material-symbols-outlined text-lg ${
                                    tab === "incoming" ? "text-emerald-600" : "text-red-500"
                                }`}
                            >
                                {tab === "incoming" ? "south_west" : "north_east"}
                            </span>
                            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                {tab === "incoming" ? "Incoming Deliveries" : "Outgoing Withdrawals"}
                            </h2>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => exportCsv(tab)}>
                            <span className="material-symbols-outlined text-sm">download</span>
                            Export CSV
                        </Button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="astral-table">
                            <thead>
                                <tr>
                                    <th>{tab === "incoming" ? "Incoming #" : "Outgoing #"}</th>
                                    <th>Date</th>
                                    <th>Reference #</th>
                                    <th>Purpose</th>
                                    <th>{tab === "incoming" ? "Supplier / Donor" : "Destination"}</th>
                                    <th>Items</th>
                                    <th>Grand Total</th>
                                    <th>Status</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(tab === "incoming" ? incoming : outgoing).length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="py-10 text-center text-slate-400">
                                            No {tab} records yet.
                                        </td>
                                    </tr>
                                ) : (
                                    (tab === "incoming" ? incoming : outgoing).map((r) => {
                                        const docNo =
                                            "incomingNumber" in r ? r.incomingNumber : r.outgoingNumber;
                                        return (
                                            <tr key={r.id}>
                                                <td className="font-mono text-xs font-bold text-[#7c3aed]">
                                                    {docNo}
                                                </td>
                                                <td>{r.date}</td>
                                                <td className="font-mono text-xs">{r.referenceNumber || "—"}</td>
                                                <td>{r.purpose || "—"}</td>
                                                <td>{r.supplier || "—"}</td>
                                                <td>{r.parsedItems.length}</td>
                                                <td className="font-semibold">
                                                    ₱{Number(r.grandTotal).toFixed(2)}
                                                </td>
                                                <td>
                                                    <StatusBadge
                                                        status={r.status === "completed" ? "active" : r.status}
                                                    />
                                                </td>
                                                <td className="text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                setViewSlip({
                                                                    direction: tab,
                                                                    docNumber: docNo,
                                                                    date: r.date,
                                                                    referenceNumber: r.referenceNumber,
                                                                    purpose: r.purpose,
                                                                    supplier: r.supplier,
                                                                    preparedByName: r.preparedByName,
                                                                    status: r.status,
                                                                    grandTotal: r.grandTotal,
                                                                    items: r.parsedItems,
                                                                })
                                                            }
                                                        >
                                                            View / Print
                                                        </Button>
                                                        {r.status === "draft" && (
                                                            <Button
                                                                size="sm"
                                                                onClick={() =>
                                                                    tab === "incoming"
                                                                        ? postIncMut.mutate({ id: r.id })
                                                                        : postOutMut.mutate({ id: r.id })
                                                                }
                                                                loading={postIncMut.isPending || postOutMut.isPending}
                                                            >
                                                                Post
                                                            </Button>
                                                        )}
                                                        {r.status !== "voided" && (
                                                            <Button
                                                                size="sm"
                                                                variant="danger"
                                                                onClick={() =>
                                                                    tab === "incoming"
                                                                        ? voidIncMut.mutate({ id: r.id })
                                                                        : voidOutMut.mutate({ id: r.id })
                                                                }
                                                                loading={voidIncMut.isPending || voidOutMut.isPending}
                                                            >
                                                                Void
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* CREATE INCOMING / OUTGOING MODAL */}
            <Modal
                open={modalDir !== null}
                onClose={() => setModalDir(null)}
                title={
                    modalDir === "incoming"
                        ? "Record Incoming Book Delivery"
                        : "Record Outgoing Stock Withdrawal"
                }
                size="xl"
            >
                <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <Input
                            label="Slip Number"
                            required
                            value={docNumber}
                            onChange={(e) => setDocNumber(e.target.value)}
                        />
                        <Input
                            label="Reference / DR No."
                            required
                            value={refNumber}
                            onChange={(e) => setRefNumber(e.target.value)}
                            placeholder="e.g. DR-2026-0104"
                        />
                        <Select
                            label="Purpose"
                            value={purpose}
                            onChange={(e) => setPurpose(e.target.value)}
                            options={
                                modalDir === "incoming"
                                    ? [
                                          { value: "New Purchase", label: "New Purchase" },
                                          { value: "CHED Program Acquisition", label: "CHED Program Acquisition" },
                                          { value: "Donation", label: "Donation / Gift" },
                                          { value: "Replacement Copy", label: "Replacement Copy" },
                                      ]
                                    : [
                                          { value: "Damaged / Weeded Withdrawal", label: "Damaged / Weeded Withdrawal" },
                                          { value: "Book Retirement (Outdated Edition)", label: "Book Retirement (Outdated Edition)" },
                                          { value: "Lost / Unrecovered Write-off", label: "Lost / Unrecovered Write-off" },
                                          { value: "Consortium Transfer", label: "Consortium Transfer" },
                                      ]
                            }
                        />
                        <Input
                            label={modalDir === "incoming" ? "Supplier / Company / Donor" : "Destination"}
                            required
                            value={supplier}
                            onChange={(e) => setSupplier(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center justify-between pt-2">
                        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--ab-on-surface-dim)" }}>
                            Line Items ({lines.length})
                        </p>
                        <Button type="button" size="sm" variant="outline" onClick={addLine}>
                            + Add Item Row
                        </Button>
                    </div>

                    <div className="space-y-3">
                        {lines.map((line, idx) => {
                            const canon = canonicalIsbn(line.isbn);
                            const exactDupBook =
                                modalDir === "incoming" && line.mode === "new_edition" && canon.length >= 5
                                    ? books.find((b) => canonicalIsbn(b.isbn) === canon)
                                    : undefined;

                            const sameWorkDiffIsbn =
                                modalDir === "incoming" &&
                                line.mode === "new_edition" &&
                                !exactDupBook &&
                                normalizeTitleKey(line.title).length >= 2
                                    ? books.find(
                                          (b) =>
                                              b.status !== "inactive" &&
                                              normalizeTitleKey(b.title) === normalizeTitleKey(line.title) &&
                                              (line.publisherId ? b.publisherId === line.publisherId : true)
                                      )
                                    : undefined;

                            const selectedOutBook =
                                modalDir === "outgoing" ? books.find((b) => b.id === line.bookId) : undefined;
                            const outExceedsAvail =
                                selectedOutBook && Number(line.quantity) > selectedOutBook.available;

                            return (
                                <div
                                    key={line.key}
                                    className="p-4 rounded-xl border space-y-3"
                                    style={{
                                        background: "var(--ab-surface-low)",
                                        borderColor: "var(--ab-outline)",
                                    }}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-[#7c3aed]">
                                            Item #{idx + 1}
                                        </span>

                                        {modalDir === "incoming" && (
                                            <div className="flex items-center gap-1.5 text-xs">
                                                <button
                                                    type="button"
                                                    onClick={() => updateLine(line.key, { mode: "existing" })}
                                                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                                                        line.mode === "existing"
                                                            ? "bg-[#7c3aed] text-white badge-keep-white"
                                                            : "border border-[var(--ab-outline)]"
                                                    }`}
                                                >
                                                    Existing Catalog ISBN
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updateLine(line.key, { mode: "new_edition" })}
                                                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                                                        line.mode === "new_edition"
                                                            ? "bg-[#7c3aed] text-white badge-keep-white"
                                                            : "border border-[var(--ab-outline)]"
                                                    }`}
                                                >
                                                    + New Book / New Edition (Different ISBN)
                                                </button>
                                            </div>
                                        )}

                                        {lines.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeLine(line.key)}
                                                className="text-xs text-red-500 font-semibold hover:underline cursor-pointer"
                                            >
                                                Remove
                                            </button>
                                        )}
                                    </div>

                                    {line.mode === "existing" || modalDir === "outgoing" ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                            <div className="sm:col-span-2">
                                                <Select
                                                    label="Catalog Book (Title · Year · ISBN · Shelf Stock)"
                                                    value={line.bookId}
                                                    onChange={(e) =>
                                                        updateLine(line.key, { bookId: e.target.value })
                                                    }
                                                    options={activeBooks.map((b) => ({
                                                        value: b.id,
                                                        label: `${b.title} (${b.year ?? "n.d."} · ISBN ${b.isbn} · ${b.publisherName} · Avail: ${b.available}/${b.copies})`,
                                                    }))}
                                                />
                                            </div>
                                            <Input
                                                label="Quantity"
                                                type="number"
                                                min={1}
                                                required
                                                value={line.quantity}
                                                onChange={(e) =>
                                                    updateLine(line.key, { quantity: e.target.value })
                                                }
                                            />
                                            <Input
                                                label="Unit Price (PHP)"
                                                type="number"
                                                min={0}
                                                step="0.01"
                                                required
                                                value={line.unitPrice}
                                                onChange={(e) =>
                                                    updateLine(line.key, { unitPrice: e.target.value })
                                                }
                                            />
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                <div className="sm:col-span-2">
                                                    <Input
                                                        label="Book Title"
                                                        required
                                                        value={line.title}
                                                        onChange={(e) =>
                                                            updateLine(line.key, {
                                                                title: e.target.value,
                                                                confirmNewEdition: false,
                                                            })
                                                        }
                                                    />
                                                </div>
                                                <Input
                                                    label="New Edition ISBN"
                                                    required
                                                    value={line.isbn}
                                                    onChange={(e) =>
                                                        updateLine(line.key, {
                                                            isbn: e.target.value,
                                                            confirmNewEdition: false,
                                                        })
                                                    }
                                                    placeholder="e.g. 978-971-98-1234-0"
                                                />
                                                <Select
                                                    label="Author"
                                                    value={line.authorId}
                                                    onChange={(e) =>
                                                        updateLine(line.key, { authorId: e.target.value })
                                                    }
                                                    options={authors.map((a) => ({
                                                        value: a.id,
                                                        label: a.name,
                                                    }))}
                                                />
                                                <Select
                                                    label="Publisher"
                                                    value={line.publisherId}
                                                    onChange={(e) =>
                                                        updateLine(line.key, {
                                                            publisherId: e.target.value,
                                                            confirmNewEdition: false,
                                                        })
                                                    }
                                                    options={[
                                                        { value: "", label: `Use Supplier (${supplier || "Auto"})` },
                                                        ...publishers.map((p) => ({
                                                            value: p.id,
                                                            label: p.name,
                                                        })),
                                                    ]}
                                                />
                                                <Select
                                                    label="Category"
                                                    value={line.categoryId}
                                                    onChange={(e) =>
                                                        updateLine(line.key, { categoryId: e.target.value })
                                                    }
                                                    options={categories.map((c) => ({
                                                        value: c.id,
                                                        label: c.name,
                                                    }))}
                                                />
                                                <Input
                                                    label="Copyright Year"
                                                    type="number"
                                                    value={line.year}
                                                    onChange={(e) =>
                                                        updateLine(line.key, { year: e.target.value })
                                                    }
                                                />
                                                <Input
                                                    label="Quantity"
                                                    type="number"
                                                    min={1}
                                                    required
                                                    value={line.quantity}
                                                    onChange={(e) =>
                                                        updateLine(line.key, { quantity: e.target.value })
                                                    }
                                                />
                                                <Input
                                                    label="Unit Price (PHP)"
                                                    type="number"
                                                    min={0}
                                                    step="0.01"
                                                    required
                                                    value={line.unitPrice}
                                                    onChange={(e) =>
                                                        updateLine(line.key, { unitPrice: e.target.value })
                                                    }
                                                />
                                            </div>

                                            {/* Duplicate ISBN Alert with One-Click Switch */}
                                            {exactDupBook && (
                                                <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                    <div>
                                                        <strong className="text-red-500">
                                                            Exact ISBN Match Found:
                                                        </strong>{" "}
                                                        <span>
                                                            &quot;{exactDupBook.title}&quot; ({exactDupBook.isbn}) is already in the catalog. Add copies to that record instead of creating a duplicate.
                                                        </span>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() =>
                                                            updateLine(line.key, {
                                                                mode: "existing",
                                                                bookId: exactDupBook.id,
                                                            })
                                                        }
                                                    >
                                                        Use Existing ISBN
                                                    </Button>
                                                </div>
                                            )}

                                            {/* Soft RDA Edition Verification Alert */}
                                            {sameWorkDiffIsbn && (
                                                <div className="p-3 rounded-xl border border-amber-500/35 bg-amber-500/10 text-xs space-y-1.5">
                                                    <p className="font-bold text-amber-600 dark:text-amber-400">
                                                        Same Title &amp; Publisher Found Under Different ISBN ({sameWorkDiffIsbn.isbn})
                                                    </p>
                                                    <p>
                                                        Per ISO 2108 / RDA, a different ISBN from the same publisher/supplier indicates a revised edition, paperback/hardbound variant, or separate volume (not a duplicate).
                                                    </p>
                                                    <label className="flex items-center gap-2 font-semibold cursor-pointer pt-0.5">
                                                        <input
                                                            type="checkbox"
                                                            checked={line.confirmNewEdition}
                                                            onChange={(e) =>
                                                                updateLine(line.key, {
                                                                    confirmNewEdition: e.target.checked,
                                                                })
                                                            }
                                                            className="w-4 h-4 rounded accent-[#7c3aed]"
                                                        />
                                                        <span>
                                                            Confirm cataloging this delivery item as a separate edition/ISBN
                                                        </span>
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {outExceedsAvail && selectedOutBook && (
                                        <p className="text-xs text-red-500 font-semibold">
                                            Warning: Only {selectedOutBook.available} copy/copies are currently on the shelf ({selectedOutBook.copies - selectedOutBook.available} borrowed by patrons). Posting will be blocked until quantity is {selectedOutBook.available} or less.
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t"
                        style={{ borderColor: "var(--ab-outline)" }}
                    >
                        <p className="text-sm font-bold">
                            Grand Total:{" "}
                            <span className="text-[#7c3aed]">₱{grandTotalPreview.toFixed(2)}</span>
                        </p>
                        <div className="flex flex-wrap justify-end gap-2">
                            <Button type="button" variant="ghost" onClick={() => setModalDir(null)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                loading={createIncMut.isPending || createOutMut.isPending}
                                onClick={() => submitSlip(true)}
                            >
                                Save as Draft
                            </Button>
                            <Button
                                type="button"
                                loading={createIncMut.isPending || createOutMut.isPending}
                                onClick={() => submitSlip(false)}
                            >
                                Post &amp; Update Stock
                            </Button>
                        </div>
                    </div>
                </div>
            </Modal>

            {/* VIEW / PRINT SLIP MODAL */}
            <Modal
                open={viewSlip !== null}
                onClose={() => setViewSlip(null)}
                title={viewSlip ? `${viewSlip.docNumber} Details` : "Slip Details"}
                size="lg"
                footer={
                    viewSlip ? (
                        <>
                            <Button variant="ghost" onClick={() => setViewSlip(null)}>
                                Close
                            </Button>
                            <Button onClick={() => printSlipWindow(viewSlip)}>
                                <span className="material-symbols-outlined text-base">print</span>
                                Print Slip
                            </Button>
                        </>
                    ) : undefined
                }
            >
                {viewSlip && (
                    <div className="space-y-4 text-sm">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            <div>
                                <p className="text-xs uppercase font-semibold text-slate-400">Date</p>
                                <p className="font-semibold">{viewSlip.date}</p>
                            </div>
                            <div>
                                <p className="text-xs uppercase font-semibold text-slate-400">Reference #</p>
                                <p className="font-mono">{viewSlip.referenceNumber || "—"}</p>
                            </div>
                            <div>
                                <p className="text-xs uppercase font-semibold text-slate-400">Purpose</p>
                                <p className="font-semibold">{viewSlip.purpose || "—"}</p>
                            </div>
                            <div>
                                <p className="text-xs uppercase font-semibold text-slate-400">
                                    {viewSlip.direction === "incoming" ? "Supplier / Donor" : "Destination"}
                                </p>
                                <p className="font-semibold">{viewSlip.supplier || "—"}</p>
                            </div>
                            <div>
                                <p className="text-xs uppercase font-semibold text-slate-400">Prepared By</p>
                                <p className="font-semibold">{viewSlip.preparedByName}</p>
                            </div>
                            <div>
                                <p className="text-xs uppercase font-semibold text-slate-400">Status</p>
                                <StatusBadge
                                    status={viewSlip.status === "completed" ? "active" : viewSlip.status}
                                />
                            </div>
                        </div>

                        <div className="astral-card">
                            <table className="astral-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Book Title</th>
                                        <th>Qty</th>
                                        <th>Unit Price</th>
                                        <th>Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {viewSlip.items.map((it, idx) => (
                                        <tr key={idx}>
                                            <td>{idx + 1}</td>
                                            <td>
                                                <p className="font-semibold">{it.title}</p>
                                                {it.isbn && (
                                                    <p className="text-xs font-mono text-slate-400">
                                                        ISBN {it.isbn}
                                                    </p>
                                                )}
                                            </td>
                                            <td>{it.quantity}</td>
                                            <td>₱{it.unitPrice.toFixed(2)}</td>
                                            <td className="font-semibold">₱{it.total.toFixed(2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <p className="text-right text-base font-bold">
                            Grand Total:{" "}
                            <span className="text-[#7c3aed]">
                                ₱{Number(viewSlip.grandTotal).toFixed(2)}
                            </span>
                        </p>
                    </div>
                )}
            </Modal>
        </div>
    );
}

export default function InventoryPage() {
    return (
        <Suspense fallback={<div className="p-8 text-sm text-slate-400">Loading inventory...</div>}>
            <InventoryContent />
        </Suspense>
    );
}
