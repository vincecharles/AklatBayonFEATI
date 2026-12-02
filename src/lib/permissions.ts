// Permission check helpers — replaces Auth.hasPermission() from auth.js
// Used by both client components and server-side guards

/**
 * Check if a user has a specific permission.
 */
export function hasPermission(permissions: string[], name: string): boolean {
    return permissions.includes(name);
}

/**
 * Check if a user has ANY of the specified permissions.
 */
export function hasAnyPermission(permissions: string[], names: string[]): boolean {
    return names.some((n) => permissions.includes(n));
}

/**
 * Check if a user has ALL of the specified permissions.
 */
export function hasAllPermissions(permissions: string[], names: string[]): boolean {
    return names.every((n) => permissions.includes(n));
}
