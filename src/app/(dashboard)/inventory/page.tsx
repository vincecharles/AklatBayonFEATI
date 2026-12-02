"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/data-table";
import { toast } from "@/components/ui/toast";

export default function InventoryPage() {
    const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
    const [modalOpen, setModalOpen] = useState(false);

    const utils = trpc.useUtils();
    const { data: incoming = [] } = trpc.inventory.listIncoming.useQuery();
    const { data: outgoing = [] } = trpc.inventory.listOutgoing.useQuery();
    const { data: books = [] } = trpc.books.list.useQuery();

    const [docNumber, setDocNumber] = useState("");
    const [refNumber, setRefNumber] = useState("");
    const [purpose, setPurpose] = useState("New Purchase");
    const [supplier, setSupplier] = useState("");
    const [selectedBookId, setSelectedBookId] = useState("");
    const [qty, setQty] = useState("2");
    const [unitPrice, setUnitPrice] = useState("450");

    const createIncMut = trpc.inventory.createIncoming.useMutation({
        onSuccess: () => {
            toast.success("Incoming delivery recorded and book stock incremented.");
            utils.inventory.listIncoming.invalidate();
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
            setModalOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const createOutMut = trpc.inventory.createOutgoing.useMutation({
        onSuccess: () => {
            toast.success("Outgoing stock removal recorded and book stock updated.");
            utils.inventory.listOutgoing.invalidate();
            utils.books.list.invalidate();
            utils.dashboard.stats.invalidate();
            setModalOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const openModal = () => {
        const prefix = tab === "incoming" ? "IN" : "OUT";
        setDocNumber(`${prefix}-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900 + 100))}`);
        setRefNumber("");
        setPurpose(tab === "incoming" ? "CHED Program Acquisition" : "Damaged / Weeded Withdrawal");
        setSupplier(tab === "incoming" ? "C & E Publishing" : "Withdrawn Section (4F)");
        setSelectedBookId(books[0]?.id ?? "");
        setQty("2");
        setUnitPrice(tab === "incoming" ? "450" : "0");
        setModalOpen(true);
    };

    const rows = tab === "incoming" ? incoming : outgoing;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Inventory Logistics</h1>
                    <p className="text-sm text-slate-400">
                        Track incoming supplier deliveries, donations, and outgoing weeded or damaged book withdrawals.
                    </p>
                </div>
                <Button onClick={openModal}>
                    + Record {tab === "incoming" ? "Incoming Delivery" : "Outgoing Withdrawal"}
                </Button>
            </div>

            <div className="flex gap-2">
                <button
                    onClick={() => setTab("incoming")}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        tab === "incoming"
                            ? "bg-[#7c3aed] text-white badge-keep-white"
                            : "bg-[var(--ab-surface)] text-[var(--ab-on-surface-dim)] border border-[var(--ab-outline)] hover:border-[#7c3aed] hover:text-[#7c3aed]"
                    }`}
                >
                    Incoming Deliveries ({incoming.length})
                </button>
                <button
                    onClick={() => setTab("outgoing")}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        tab === "outgoing"
                            ? "bg-[#7c3aed] text-white badge-keep-white"
                            : "bg-[var(--ab-surface)] text-[var(--ab-on-surface-dim)] border border-[var(--ab-outline)] hover:border-[#7c3aed] hover:text-[#7c3aed]"
                    }`}
                >
                    Outgoing Withdrawals ({outgoing.length})
                </button>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-slate-800 text-left text-xs uppercase text-slate-400">
                                <th className="px-5 py-3">Document No.</th>
                                <th className="px-5 py-3">Date</th>
                                <th className="px-5 py-3">Purpose</th>
                                <th className="px-5 py-3">{tab === "incoming" ? "Supplier / Donor" : "Destination"}</th>
                                <th className="px-5 py-3">Prepared By</th>
                                <th className="px-5 py-3">Grand Total</th>
                                <th className="px-5 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                                        No {tab} records yet.
                                    </td>
                                </tr>
                            ) : (
                                rows.map((r) => {
                                    const num = "incomingNumber" in r ? r.incomingNumber : r.outgoingNumber;
                                    return (
                                        <tr key={r.id} className="hover:bg-slate-800/30">
                                            <td className="px-5 py-3 font-mono text-xs font-semibold text-blue-300">{num}</td>
                                            <td className="px-5 py-3 text-slate-300">{r.date}</td>
                                            <td className="px-5 py-3 text-white font-medium">{r.purpose || "—"}</td>
                                            <td className="px-5 py-3 text-slate-300">{r.supplier || "—"}</td>
                                            <td className="px-5 py-3 text-slate-400">{r.preparedByName}</td>
                                            <td className="px-5 py-3 font-semibold text-emerald-400">
                                                PHP {Number(r.grandTotal).toFixed(2)}
                                            </td>
                                            <td className="px-5 py-3">
                                                <StatusBadge status={r.status} />
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={tab === "incoming" ? "Record Incoming Delivery" : "Record Outgoing Withdrawal"}
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        const bk = books.find((b) => b.id === selectedBookId);
                        if (!bk) return;
                        const items = [
                            {
                                bookId: bk.id,
                                title: bk.title,
                                quantity: Number(qty) || 1,
                                unitPrice: Number(unitPrice) || 0,
                            },
                        ];
                        if (tab === "incoming") {
                            createIncMut.mutate({
                                incomingNumber: docNumber,
                                referenceNumber: refNumber || undefined,
                                purpose,
                                supplier,
                                items,
                            });
                        } else {
                            createOutMut.mutate({
                                outgoingNumber: docNumber,
                                referenceNumber: refNumber || undefined,
                                purpose,
                                supplier,
                                items,
                            });
                        }
                    }}
                    className="space-y-4"
                >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Document Number" required value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
                        <Input label="Reference / DR No." value={refNumber} onChange={(e) => setRefNumber(e.target.value)} />
                        <Input label="Purpose" required value={purpose} onChange={(e) => setPurpose(e.target.value)} />
                        <Input
                            label={tab === "incoming" ? "Supplier / Donor" : "Destination"}
                            required
                            value={supplier}
                            onChange={(e) => setSupplier(e.target.value)}
                        />
                    </div>
                    <Select
                        label="Book Item"
                        value={selectedBookId}
                        onChange={(e) => setSelectedBookId(e.target.value)}
                        options={books.map((b) => ({ value: b.id, label: `${b.title} (Current stock: ${b.copies})` }))}
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Quantity" type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} />
                        <Input
                            label="Unit Price (PHP)"
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={unitPrice}
                            onChange={(e) => setUnitPrice(e.target.value)}
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" loading={createIncMut.isPending || createOutMut.isPending}>
                            Save Record
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
