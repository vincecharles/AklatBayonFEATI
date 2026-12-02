import type { NextAuthConfig } from "next-auth";

// Edge-safe NextAuth configuration used by src/proxy.ts to verify JWT cookies
export const authConfig: NextAuthConfig = {
    trustHost: true,
    pages: {
        signIn: "/login",
    },
    callbacks: {
        authorized({ auth, request: { nextUrl } }) {
            const isLoggedIn = !!auth?.user;
            const pathname = nextUrl.pathname;

            const isPublic =
                pathname === "/" ||
                pathname.startsWith("/welcome") ||
                pathname.startsWith("/catalog") ||
                pathname.startsWith("/login") ||
                pathname.startsWith("/api/auth") ||
                pathname.startsWith("/api/trpc");

            if (isPublic) return true;
            return isLoggedIn;
        },
    },
    providers: [],
};
