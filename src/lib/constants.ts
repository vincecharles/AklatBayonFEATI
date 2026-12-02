// Application constants and enums aligned with Neon settings & schema

export const COLLECTIONS = [
    "roles", "permissions", "role_permissions", "users", "students",
    "authors", "publishers", "categories", "books", "book_copies", "transactions",
    "fines", "reservations", "attendance", "audit_logs", "settings",
    "lcc_classes", "inventory_incoming", "inventory_outgoing",
    "library_sources", "harvest_errors",
] as const;

export type CollectionName = (typeof COLLECTIONS)[number];

// Borrowing policy defaults (FEATI University Library Procedural Manual)
export const DEFAULT_LOAN_DAYS = 7;
export const DEFAULT_MAX_BOOKS = 3;
export const DEFAULT_MAX_RENEWALS = 1;
export const DEFAULT_FINE_PER_DAY = 5;
export const DEFAULT_FINE_BLOCK_THRESHOLD = 100;
export const DEFAULT_RESERVATION_EXPIRY_HOURS = 48;

// Status constants
export const BOOK_STATUSES = ["active", "inactive", "lost"] as const;
export const USER_STATUSES = ["active", "inactive"] as const;
export const TRANSACTION_STATUSES = ["borrowed", "returned", "overdue"] as const;
export const FINE_STATUSES = ["pending", "paid", "waived"] as const;
export const RESERVATION_STATUSES = ["active", "available", "fulfilled", "cancelled", "expired"] as const;

export type BookStatus = (typeof BOOK_STATUSES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];
export type FineStatus = (typeof FINE_STATUSES)[number];
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

// Borrowing policy role keys matching `borrow_<roleKey>_*` keys in settings table
export const ROLE_KEYS = {
    HEAD_LIBRARIAN: "head_librarian",
    LIBRARIAN_STAFF: "librarian_staff",
    FACULTY_TEACHING: "faculty_teaching",
    FACULTY_NONTEACHING: "faculty_nonteaching",
    FACULTY_DEPTCHAIR: "faculty_deptchair",
    STUDENT: "student",
    STUDENT_ASSISTANT: "student_assistant",
} as const;

export type BorrowerRoleKey = (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS];
