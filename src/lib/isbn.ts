/**
 * ISO 2108 ISBN-10 / ISBN-13 normalization and canonical equivalence helpers.
 * Used across Book Cataloging, Incoming/Outgoing Inventory, and OAI-PMH Harvesting.
 */

export function cleanIsbn(raw: string): string {
    return raw
        .replace(/^isbn(?:-1[03])?[:\s]*/i, "")
        .replace(/[-\s]/g, "")
        .trim()
        .toUpperCase();
}

/**
 * Converts a 10-character ISBN into its mathematical 13-digit 978-prefix equivalent
 * so ISBN-10 and ISBN-13 forms of the exact same edition are detected as duplicates.
 */
export function isbn10ToIsbn13(isbn10: string): string | null {
    if (!/^\d{9}[\dX]$/.test(isbn10)) return null;
    const core12 = `978${isbn10.slice(0, 9)}`;
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        const digit = Number(core12[i]);
        sum += i % 2 === 0 ? digit : digit * 3;
    }
    const check = (10 - (sum % 10)) % 10;
    return `${core12}${check}`;
}

/**
 * Returns a canonical normalized key for comparing two ISBN strings:
 * - Strips hyphens, spaces, and "ISBN:" prefixes
 * - Converts valid ISBN-10 values into their canonical 978 ISBN-13 equivalent
 */
export function canonicalIsbn(raw: string): string {
    const cleaned = cleanIsbn(raw);
    if (cleaned.length === 10) {
        const converted = isbn10ToIsbn13(cleaned);
        if (converted) return converted;
    }
    return cleaned;
}

export function normalizeTitleKey(title: string): string {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}
