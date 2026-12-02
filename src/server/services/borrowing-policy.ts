import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import type { db as DbType } from "@/db";
import { users, roles, settings, fines, auditLogs } from "@/db/schema";
import {
    DEFAULT_FINE_BLOCK_THRESHOLD,
    DEFAULT_FINE_PER_DAY,
    DEFAULT_LOAN_DAYS,
    DEFAULT_MAX_BOOKS,
    DEFAULT_MAX_RENEWALS,
    DEFAULT_RESERVATION_EXPIRY_HOURS,
    type BorrowerRoleKey,
} from "@/lib/constants";
import { checkProfanity } from "@/lib/profanity";
import { genId } from "@/lib/id";

type Database = typeof DbType;

export interface BorrowerPolicy {
    roleKey: BorrowerRoleKey;
    maxBooks: number;
    loanDays: number;
    maxRenewals: number;
    finePerDay: number;
    fineBlockThreshold: number;
    maxReservations: number;
    reservationExpiryHours: number;
}

export async function getSettingsMap(database: Database): Promise<Map<string, string>> {
    const rows = await database.select().from(settings);
    return new Map(rows.map((r) => [r.key, r.value]));
}

export async function resolveBorrowerRoleKey(database: Database, studentRecordId: string): Promise<BorrowerRoleKey> {
    const [linkedUser] = await database.select().from(users).where(eq(users.studentId, studentRecordId));
    if (!linkedUser) return "student";

    const [role] = await database.select().from(roles).where(eq(roles.id, linkedUser.roleId));
    if (!role) return "student";

    const name = role.name.toLowerCase();
    if (name.includes("head librarian")) return "head_librarian";
    if (name.includes("librarian")) return "librarian_staff";
    if (name.includes("student assistant")) return "student_assistant";
    if (name.includes("faculty")) {
        const sub = (linkedUser.facultySubtype ?? "teaching").toLowerCase();
        if (sub.includes("non")) return "faculty_nonteaching";
        if (sub.includes("chair") || sub.includes("head")) return "faculty_deptchair";
        return "faculty_teaching";
    }
    return "student";
}

export async function getBorrowerPolicy(database: Database, studentRecordId: string): Promise<BorrowerPolicy> {
    const [roleKey, map] = await Promise.all([
        resolveBorrowerRoleKey(database, studentRecordId),
        getSettingsMap(database),
    ]);

    const num = (key: string, fallback: number) => {
        const raw = map.get(key);
        if (!raw) return fallback;
        const parsed = Number(raw);
        return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    };

    const isFaculty = roleKey.startsWith("faculty") || roleKey.includes("librarian");

    return {
        roleKey,
        maxBooks: num(`borrow_${roleKey}_max_books`, DEFAULT_MAX_BOOKS),
        loanDays: num(`borrow_${roleKey}_loan_days`, DEFAULT_LOAN_DAYS),
        maxRenewals: num(`borrow_${roleKey}_max_renewals`, DEFAULT_MAX_RENEWALS),
        finePerDay: num(`borrow_${roleKey}_fine_per_day`, num("fine_per_day", DEFAULT_FINE_PER_DAY)),
        fineBlockThreshold: num("fine_block_threshold", DEFAULT_FINE_BLOCK_THRESHOLD),
        maxReservations: isFaculty ? num("reservation_max_faculty", 5) : num("reservation_max_student", 2),
        reservationExpiryHours: num("reservation_expiry_hours", DEFAULT_RESERVATION_EXPIRY_HOURS),
    };
}

export async function getStudentPendingFinesTotal(database: Database, studentRecordId: string): Promise<number> {
    const rows = await database.select().from(fines).where(eq(fines.studentId, studentRecordId));
    return rows
        .filter((f) => f.status === "pending")
        .reduce((sum, f) => sum + (parseFloat(f.amount) || 0), 0);
}

/**
 * Counts chargeable overdue days between dueDateStr and returnOrTodayStr,
 * excluding Sundays per the FEATI University Library Procedural Manual.
 */
export function countChargeableOverdueDays(dueDateStr: string, endDateStr: string): number {
    const due = new Date(`${dueDateStr}T00:00:00`);
    const end = new Date(`${endDateStr}T00:00:00`);
    if (isNaN(due.getTime()) || isNaN(end.getTime()) || end <= due) return 0;

    let count = 0;
    const cursor = new Date(due);
    cursor.setDate(cursor.getDate() + 1);
    while (cursor <= end) {
        if (cursor.getDay() !== 0) {
            count++;
        }
        cursor.setDate(cursor.getDate() + 1);
    }
    return count;
}

export function assertNoProfanity(payload: Record<string, unknown>) {
    const check = checkProfanity(payload);
    if (check.found) {
        throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Inappropriate language detected in "${check.field}". Please revise and try again.`,
        });
    }
}

export async function recordAudit(
    database: Database,
    userName: string | null | undefined,
    action: string,
    entity: string,
    details?: string
) {
    try {
        await database.insert(auditLogs).values({
            id: genId(),
            user: userName || "System",
            action,
            entity,
            details: details ?? null,
        });
    } catch {
        // Non-blocking audit logging
    }
}
