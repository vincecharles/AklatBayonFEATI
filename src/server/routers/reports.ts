import { router, protectedProcedure } from "../trpc";
import {
    books,
    students,
    transactions,
    fines,
    attendance,
    inventoryIncoming,
    inventoryOutgoing,
} from "@/db/schema";
import { today } from "@/lib/dates";

export const reportsRouter = router({
    summary: protectedProcedure.query(async ({ ctx }) => {
        const [allBooks, allStudents, allTxns, allFines, allAtt, allInc, allOut] = await Promise.all([
            ctx.db.select().from(books),
            ctx.db.select().from(students),
            ctx.db.select().from(transactions),
            ctx.db.select().from(fines),
            ctx.db.select().from(attendance),
            ctx.db.select().from(inventoryIncoming),
            ctx.db.select().from(inventoryOutgoing),
        ]);

        const todayStr = today();
        const bookMap = new Map(allBooks.map((b) => [b.id, b]));
        const studentMap = new Map(allStudents.map((s) => [s.id, s]));

        // Top borrowed titles
        const borrowCounts = new Map<string, number>();
        for (const t of allTxns) {
            borrowCounts.set(t.bookId, (borrowCounts.get(t.bookId) ?? 0) + 1);
        }
        const topBooks = Array.from(borrowCounts.entries())
            .map(([bookId, count]) => ({
                bookId,
                title: bookMap.get(bookId)?.title ?? "Unknown Book",
                isbn: bookMap.get(bookId)?.isbn ?? "—",
                callNumber: bookMap.get(bookId)?.callNumber ?? "—",
                borrowCount: count,
            }))
            .sort((a, b) => b.borrowCount - a.borrowCount)
            .slice(0, 10);

        // Delinquent / Overdue borrowers list (FEATI Library Delinquent List policy)
        const delinquentMap = new Map<string, { studentId: string; name: string; studentNumber: string; section: string; overdueBooks: number; unpaidFines: number }>();

        for (const t of allTxns) {
            if (t.status === "borrowed" && t.dateDue < todayStr) {
                const st = studentMap.get(t.studentId);
                const cur = delinquentMap.get(t.studentId) ?? {
                    studentId: t.studentId,
                    name: st?.name ?? "Unknown",
                    studentNumber: st?.studentId ?? "—",
                    section: st?.section ?? "—",
                    overdueBooks: 0,
                    unpaidFines: 0,
                };
                cur.overdueBooks += 1;
                delinquentMap.set(t.studentId, cur);
            }
        }

        for (const f of allFines) {
            if (f.status === "pending") {
                const st = studentMap.get(f.studentId);
                const cur = delinquentMap.get(f.studentId) ?? {
                    studentId: f.studentId,
                    name: st?.name ?? "Unknown",
                    studentNumber: st?.studentId ?? "—",
                    section: st?.section ?? "—",
                    overdueBooks: 0,
                    unpaidFines: 0,
                };
                cur.unpaidFines += parseFloat(f.amount) || 0;
                delinquentMap.set(f.studentId, cur);
            }
        }

        // Attendance breakdown by role
        const visitsByRole = new Map<string, number>();
        for (const a of allAtt) {
            const roleLabel = a.role || "Visitor";
            visitsByRole.set(roleLabel, (visitsByRole.get(roleLabel) ?? 0) + 1);
        }

        const totalIncomingValue = allInc.reduce((s, r) => s + (parseFloat(r.grandTotal) || 0), 0);
        const totalOutgoingValue = allOut.reduce((s, r) => s + (parseFloat(r.grandTotal) || 0), 0);

        return {
            totals: {
                transactions: allTxns.length,
                activeLoans: allTxns.filter((t) => t.status === "borrowed").length,
                returnedLoans: allTxns.filter((t) => t.status === "returned").length,
                overdueLoans: allTxns.filter((t) => t.status === "borrowed" && t.dateDue < todayStr).length,
                pendingFines: allFines.filter((f) => f.status === "pending").reduce((s, f) => s + (parseFloat(f.amount) || 0), 0),
                collectedFines: allFines.filter((f) => f.status === "paid").reduce((s, f) => s + (parseFloat(f.amount) || 0), 0),
                waivedFines: allFines.filter((f) => f.status === "waived").reduce((s, f) => s + (parseFloat(f.amount) || 0), 0),
                totalVisits: allAtt.length,
                totalIncomingValue,
                totalOutgoingValue,
            },
            topBooks,
            delinquentList: Array.from(delinquentMap.values()).sort((a, b) => b.unpaidFines - a.unpaidFines || b.overdueBooks - a.overdueBooks),
            visitsByRole: Array.from(visitsByRole.entries()).map(([role, count]) => ({ role, count })),
        };
    }),
});
