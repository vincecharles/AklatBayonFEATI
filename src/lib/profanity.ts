// Profanity filter — isomorphic (server tRPC validation + client forms)
// Uses word-boundary regexes so legitimate library terms ("classic", "Dickens", "assessment") never false-positive.

const BLOCKLIST: readonly string[] = [
    // English
    "fuck", "shit", "asshole", "bastard", "bitch", "dick", "piss",
    "cock", "cunt", "whore", "slut", "nigger", "faggot", "retard",
    "motherfucker", "bullshit", "jackass", "douchebag",
    // Filipino
    "putangina", "putang", "puta", "gago", "gaga", "tangina", "tanga", "bobo", "boba",
    "ulol", "tarantado", "pakyu", "punyeta", "lintik",
    "hinayupak", "kupal", "kingina", "siraulo",
    "ungas", "inutil", "gunggong", "engot", "ogag",
] as const;

const SKIP_FIELDS: readonly string[] = [
    "id", "createdAt", "updatedAt", "created_at", "updated_at",
    "password", "roleId", "role_id", "rfidId", "rfid_id", "email",
    "status", "type", "url", "isbn", "callNumber", "accessionId",
] as const;

const PATTERNS = BLOCKLIST.map((word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return {
        word,
        regex: new RegExp(`(?:^|\\s|[^a-z0-9])${escaped}(?:$|\\s|[^a-z0-9])`, "i"),
    };
});

export interface ProfanityResult {
    found: boolean;
    word?: string;
    field?: string;
}

export function checkProfanity(obj: Record<string, unknown>): ProfanityResult {
    for (const [field, value] of Object.entries(obj)) {
        if (SKIP_FIELDS.includes(field)) continue;
        if (typeof value !== "string") continue;

        for (const { word, regex } of PATTERNS) {
            if (regex.test(value)) {
                return { found: true, word, field };
            }
        }
    }
    return { found: false };
}

export { BLOCKLIST, SKIP_FIELDS };
