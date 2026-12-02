// Date utilities — consolidated from circulation.ts and store.js
// Isomorphic: used by server routers and client components

/**
 * Returns today's date as `YYYY-MM-DD` string.
 */
export function today(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Add (or subtract) days from a `YYYY-MM-DD` date string.
 */
export function addDays(dateStr: string, days: number): string {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Format a date for display: "Sep 28, 2026"
 */
export function formatDate(dateStr: string | Date | null | undefined): string {
    if (!dateStr) return "—";
    const d = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/**
 * Format a timestamp for display: "Sep 28, 2026 1:30 PM"
 */
export function formatDateTime(dateStr: string | Date | null | undefined): string {
    if (!dateStr) return "—";
    const d = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", {
        year: "numeric", month: "short", day: "numeric",
        hour: "numeric", minute: "2-digit",
    });
}

/**
 * Get relative time description: "2 days ago", "in 3 days", etc.
 */
export function relativeTime(dateStr: string | Date): string {
    const d = typeof dateStr === "string" ? new Date(dateStr) : dateStr;
    const now = new Date();
    const diffMs = d.getTime() - now.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "today";
    if (diffDays === 1) return "tomorrow";
    if (diffDays === -1) return "yesterday";
    if (diffDays > 0) return `in ${diffDays} days`;
    return `${Math.abs(diffDays)} days ago`;
}

/**
 * Check if a date string is overdue (before today).
 */
export function isOverdue(dateStr: string): boolean {
    return dateStr < today();
}
