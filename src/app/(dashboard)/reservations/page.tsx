"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { trpc } from "@/trpc/client";
import { DataTable, StatusBadge, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/dates";

interface ResRow extends Record<string, unknown> {
    id: string;
    studentId: string;
    bookId: string;
    bookTitle: string;
    bookIsbn: string;
    bookAvailable: number;
    studentName: string;
    studentNumber: string;
    status: string;
    expiresAt: string | Date | null;
    createdAt: string | Date;
}

export default function ReservationsPage() {
    const { data: session } = useSession();
    const myStudentId = session?.user?.studentId ?? null;
    const isStaff = ["System Administrator", "Head Librarian", "Librarian Staff", "Student Assistant"].includes(
        session?.user?.roleName ?? ""
    );

    const utils = trpc.useUtils();
    const { data: reservations = [], isLoading } = trpc.reservations.list.useQuery(
        !isStaff && myStudentId ? { studentId: myStudentId } : undefined
    );
    const { data: students = [] } = trpc.students.list.useQuery({ status: "active" });
    const { data: books = [] } = trpc.books.list.useQuery({ status: "active" });

    const [open, setOpen] = useState(false);
    const [studentId, setStudentId] = useState("");
    const [bookId, setBookId] = useState("");

    const createMut = trpc.reservations.create.useMutation({
        onSuccess: () => {
            toast.success("Reservation placed in queue (48-hour claim window).");
            utils.reservations.list.invalidate();
            utils.dashboard.stats.invalidate();
            setOpen(false);
        },
        onError: (e) => toast.error(e.message),
    });

    const notifyMut = trpc.reservations.notify.useMutation({
        onSuccess: () => {
            toast.success("Patron notified that copy is ready for pickup.");
            utils.reservations.list.invalidate();
        },
    });

    const fulfillMut = trpc.reservations.fulfill.useMutation({
        onSuccess: () => {
            toast.success("Reservation marked fulfilled.");
            utils.reservations.list.invalidate();
        },
    });

    const cancelMut = trpc.reservations.cancel.useMutation({
        onSuccess: () => {
            toast.info("Reservation cancelled.");
            utils.reservations.list.invalidate();
            utils.dashboard.stats.invalidate();
        },
    });

    const columns: Column<ResRow>[] = [
        {
            key: "bookTitle",
            label: "Book Title",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="font-semibold text-white">{r.bookTitle}</p>
                    <p className="text-xs text-slate-400">ISBN {r.bookIsbn} • {r.bookAvailable} avail</p>
                </div>
            ),
        },
        {
            key: "studentName",
            label: "Requester",
            sortable: true,
            render: (r) => (
                <div>
                    <p className="text-slate-200">{r.studentName}</p>
                    <p className="text-xs text-slate-500">{r.studentNumber}</p>
                </div>
            ),
        },
        { key: "expiresAt", label: "Claim Deadline", render: (r) => formatDateTime(r.expiresAt) },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Book Reservations</h1>
                    <p className="text-sm text-slate-400">
                        Manage patron hold requests and 48-hour pickup claim windows.
                    </p>
                </div>
                <Button
                    onClick={() => {
                        setStudentId(myStudentId || students[0]?.id || "");
                        setBookId(books[0]?.id || "");
                        setOpen(true);
                    }}
                >
                    + Reserve Book
                </Button>
            </div>

            <DataTable<ResRow>
                columns={columns}
                data={reservations as ResRow[]}
                keyField="id"
                loading={isLoading}
                searchFields={["bookTitle", "studentName", "studentNumber"]}
                actions={(row) => (
                    <>
                        {isStaff && row.status === "active" && (
                            <Button size="sm" variant="outline" onClick={() => notifyMut.mutate({ id: row.id })}>
                                Notify Ready
                            </Button>
                        )}
                        {isStaff && (row.status === "active" || row.status === "available") && (
                            <Button size="sm" onClick={() => fulfillMut.mutate({ id: row.id })}>
                                Fulfill
                            </Button>
                        )}
                        {(row.status === "active" || row.status === "available") && (
                            <Button size="sm" variant="ghost" className="text-red-400" onClick={() => cancelMut.mutate({ id: row.id })}>
                                Cancel
                            </Button>
                        )}
                    </>
                )}
            />

            <Modal open={open} onClose={() => setOpen(false)} title="Place Book Reservation">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        createMut.mutate({ studentId, bookId });
                    }}
                    className="space-y-4"
                >
                    {isStaff && (
                        <Select
                            label="Student / Borrower"
                            value={studentId}
                            onChange={(e) => setStudentId(e.target.value)}
                            options={students.map((s) => ({ value: s.id, label: `${s.name} (${s.studentId})` }))}
                        />
                    )}
                    <Select
                        label="Book Title"
                        value={bookId}
                        onChange={(e) => setBookId(e.target.value)}
                        options={books.map((b) => ({
                            value: b.id,
                            label: `${b.title} (${b.available}/${b.copies} avail)`,
                        }))}
                    />
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={!studentId || !bookId} loading={createMut.isPending}>
                            Confirm Hold
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
