import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function createDb(): NeonHttpDatabase<typeof schema> {
    // Prefer explicit DATABASE_URL first, falling back to Netlify's NETLIFY_DATABASE_URL
    const connectionString =
        process.env.DATABASE_URL ??
        process.env.NETLIFY_DATABASE_URL;

    if (!connectionString) {
        const missingUrlClient = (() => {
            throw new Error(
                "No database URL found. Set DATABASE_URL in .env.local or Netlify Environment Variables (or connect the Netlify Neon integration for NETLIFY_DATABASE_URL)."
            );
        }) as unknown as NeonQueryFunction<false, false>;
        return drizzle(missingUrlClient, { schema });
    }

    const sql = neon(connectionString);
    return drizzle(sql, { schema });
}

export const db = createDb();
