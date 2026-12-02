import { defineConfig } from "drizzle-kit";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

for (const filename of [".env.local", ".env"]) {
    const envPath = resolve(__dirname || ".", filename);
    if (existsSync(envPath)) {
        const lines = readFileSync(envPath, "utf-8").split("\n");
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith("#")) continue;
            const eqIdx = trimmed.indexOf("=");
            if (eqIdx === -1) continue;
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
            if (!process.env[key] && val) process.env[key] = val;
        }
    }
}

const connectionUrl = process.env.NETLIFY_DATABASE_URL ?? process.env.DATABASE_URL;

if (!connectionUrl) {
    throw new Error(
        "No database URL found.\n" +
        "Add DATABASE_URL to your .env.local or .env file."
    );
}

export default defineConfig({
    dialect: "postgresql",
    dbCredentials: { url: connectionUrl },
    schema: "./src/db/schema.ts",
    out: "./migrations",
});
