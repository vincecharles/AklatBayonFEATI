import { router, protectedProcedure } from "../trpc";
import {
    books,
    categories,
    students,
    users,
    transactions,
    fines,
    reservations,
    attendance,
    auditLogs,
} from "@/db/schema";
import { desc } from "drizzle-orm";
import { today } from "@/lib/dates";

const FEATI_PROGRAMS = [
    "BSCE",
    "BSEE",
    "BSME",
    "BSEcE",
    "BSAeE",
    "BSRE",
    "BSGE",
    "BSAMT",
    "BSIT",
    "BSCS",
    "BSMarE",
    "BSMT",
    "BSArch",
    "BSBA",
    "BSTM",
    "BSCA",
    "BFA",
    "BAComm",
    "SHS",
    "JHS",
] as const;

export const dashboardRouter = router({
    stats: protectedProcedure.query(async ({ ctx }) => {
        const [
            allBooks,
            allCategories,
            allStudents,
            allUsers,
            allTxns,
            allFines,
            allRes,
            allAtt,
            recentLogs,
        ] = await Promise.all([
            ctx.db.select().from(books),
            ctx.db.select().from(categories).orderBy(categories.name),
            ctx.db.select().from(students),
            ctx.db.select({ id: users.id, status: users.status }).from(users),
            ctx.db.select().from(transactions).orderBy(desc(transactions.createdAt)),
            ctx.db.select().from(fines),
            ctx.db.select().from(reservations).orderBy(desc(reservations.createdAt)),
            ctx.db.select().from(attendance).orderBy(desc(attendance.createdAt)),
            ctx.db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8),
        ]);

        const todayStr = today();
        const activeBooks = allBooks.filter((b) => b.status === "active");
        const totalTitles = activeBooks.length;
        const totalCopies = activeBooks.reduce((sum, b) => sum + b.copies, 0);
        const availableCopies = activeBooks.reduce((sum, b) => sum + b.available, 0);

        const activeLoans = allTxns.filter((t) => t.status === "borrowed");
        const overdueLoans = activeLoans.filter((t) => t.dateDue < todayStr);

        const pendingFineRows = allFines.filter((f) => f.status === "pending");
        const pendingFinesTotal = pendingFineRows.reduce(
            (sum, f) => sum + (parseFloat(f.amount) || 0),
            0
        );
        const collectedFinesTotal = allFines
            .filter((f) => f.status === "paid")
            .reduce((sum, f) => sum + (parseFloat(f.amount) || 0), 0);

        const activeReservations = allRes.filter(
            (r) => r.status === "active" || r.status === "available"
        ).length;

        const bookMap = new Map(allBooks.map((b) => [b.id, b.title]));
        const studentMap = new Map(allStudents.map((s) => [s.id, s]));
        const studentByName = new Map(allStudents.map((s) => [s.name.toLowerCase(), s]));
        const studentByNumber = new Map(allStudents.map((s) => [s.studentId.toLowerCase(), s]));

        const categoryBreakdown = allCategories.map((c) => ({
            name: c.name,
            count: activeBooks.filter((b) => b.categoryId === c.id).length,
            volumes: activeBooks
                .filter((b) => b.categoryId === c.id)
                .reduce((s, b) => s + b.copies, 0),
        }));

        const recentTransactions = allTxns.slice(0, 6).map((t) => ({
            ...t,
            isOverdue: t.status === "borrowed" && t.dateDue < todayStr,
            bookTitle: bookMap.get(t.bookId) ?? "Unknown Book",
            studentName: studentMap.get(t.studentId)?.name ?? "Unknown Borrower",
            studentNumber: studentMap.get(t.studentId)?.studentId ?? "—",
        }));

        const recentRequests = allRes.slice(0, 5).map((r) => {
            const st = studentMap.get(r.studentId);
            return {
                id: r.id,
                status: r.status,
                studentName: st?.name ?? "Unknown Student",
                studentNumber: st?.studentId ?? "—",
                bookTitle: bookMap.get(r.bookId) ?? "Unknown Book",
            };
        });

        const recentReturns = allTxns
            .filter((t) => t.status === "returned")
            .slice(0, 5)
            .map((t) => ({
                id: t.id,
                bookTitle: bookMap.get(t.bookId) ?? "Unknown Book",
                studentName: studentMap.get(t.studentId)?.name ?? "Unknown Borrower",
                dateReturned: t.dateReturned ?? todayStr,
            }));

        // Attendance summary & 20 FEATI programs breakdown
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        const weekStart = new Date(now);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        weekStart.setHours(0, 0, 0, 0);

        let attToday = 0;
        let attWeek = 0;
        let attMonth = 0;
        let attYear = 0;

        for (const a of allAtt) {
            const d = new Date(`${a.date}T00:00:00`);
            if (a.date === todayStr) attToday++;
            if (d >= weekStart) attWeek++;
            if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) attMonth++;
            if (d.getFullYear() === currentYear) attYear++;
        }

        const programAttendance = FEATI_PROGRAMS.map((prog) => {
            const matches = allAtt.filter((a) => {
                const st =
                    (a.studentId ? studentByNumber.get(a.studentId.toLowerCase()) : undefined) ??
                    studentByName.get(a.name.toLowerCase());
                const sec = (st?.section ?? "").toUpperCase();
                return sec.startsWith(prog.toUpperCase());
            });
            const todayCount = matches.filter((a) => a.date === todayStr).length;
            const monthCount = matches.filter((a) => {
                const d = new Date(`${a.date}T00:00:00`);
                return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
            }).length;
            const yearCount = matches.filter((a) => {
                const d = new Date(`${a.date}T00:00:00`);
                return d.getFullYear() === currentYear;
            }).length;
            return {
                program: prog,
                todayCount,
                monthCount,
                yearCount,
            };
        });

        const myStudentId = ctx.session.user.studentId;
        const mySummary = myStudentId
            ? {
                  activeLoans: activeLoans.filter((t) => t.studentId === myStudentId).length,
                  overdueLoans: overdueLoans.filter((t) => t.studentId === myStudentId).length,
                  pendingFines: pendingFineRows
                      .filter((f) => f.studentId === myStudentId)
                      .reduce((s, f) => s + (parseFloat(f.amount) || 0), 0),
                  reservations: allRes.filter(
                      (r) => r.studentId === myStudentId && (r.status === "active" || r.status === "available")
                  ).length,
              }
            : null;

        return {
            totalUsersCount: allUsers.length + allStudents.length,
            totalTitles,
            totalCopies,
            availableCopies,
            borrowedCopies: Math.max(0, totalCopies - availableCopies),
            totalStudents: allStudents.filter((s) => s.status === "active").length,
            activeLoansCount: activeLoans.length,
            overdueLoansCount: overdueLoans.length,
            pendingFinesCount: pendingFineRows.length,
            pendingFinesTotal,
            collectedFinesTotal,
            activeReservations,
            todayVisits: attToday,
            attendanceSummary: {
                today: attToday,
                week: attWeek,
                month: attMonth,
                year: attYear,
            },
            programAttendance,
            categoryBreakdown,
            recentRequests,
            recentReturns,
            recentTransactions,
            recentLogs,
            mySummary,
        };
    }),
});
