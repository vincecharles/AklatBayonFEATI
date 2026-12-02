// ID generation — consolidated from all tRPC routers
// Single source of truth for the `genId()` pattern

/**
 * Generate a short unique ID using timestamp + random suffix.
 * Used across all tRPC routers for record creation.
 *
 * Format: base36(timestamp) + base36(random)[0..4]
 * Example: "m1abc2xyz"
 */
export function genId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
