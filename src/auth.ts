import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/db";
import { users, roles, permissions, rolePermissions, auditLogs, attendance } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { genId } from "@/lib/id";
import { today } from "@/lib/dates";

const credentialsSchema = z.object({
    username: z.string().min(1),
    password: z.string().min(1),
});

async function resolveRoleAndPermissions(roleId: string) {
    const [role] = await db.select().from(roles).where(eq(roles.id, roleId));
    const roleName = role?.name ?? "User";

    const allPerms = await db.select().from(permissions);
    if (roleName === "System Administrator") {
        return { roleName, permNames: allPerms.map((p) => p.name) };
    }

    const rpRows = await db
        .select({ permissionId: rolePermissions.permissionId })
        .from(rolePermissions)
        .where(eq(rolePermissions.roleId, roleId));
    const allowedIds = new Set(rpRows.map((r) => r.permissionId));
    const permNames = allPerms.filter((p) => allowedIds.has(p.id)).map((p) => p.name);
    return { roleName, permNames };
}

async function recordTerminalAttendance(user: {
    id: string;
    name: string;
    rfidId: string | null;
    roleName: string;
}) {
    try {
        const dateStr = today();
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const existingOpen = await db
            .select()
            .from(attendance)
            .where(and(eq(attendance.userId, user.id), eq(attendance.date, dateStr)));
        const hasOpen = existingOpen.some((r) => !r.timeOut);
        if (!hasOpen) {
            await db.insert(attendance).values({
                id: genId(),
                userId: user.id,
                name: user.name,
                role: user.roleName,
                rfidId: user.rfidId,
                date: dateStr,
                timeIn: hhmm,
            });
        }
    } catch {
        // Non-blocking attendance log
    }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
    trustHost: true,
    providers: [
        Credentials({
            id: "credentials",
            name: "Username & Password",
            credentials: {
                username: { label: "Username", type: "text" },
                password: { label: "Password", type: "password" },
            },
            authorize: async (credentials) => {
                const parsed = credentialsSchema.safeParse(credentials);
                if (!parsed.success) return null;

                const [user] = await db
                    .select()
                    .from(users)
                    .where(eq(users.username, parsed.data.username));

                if (!user || user.status !== "active") return null;

                let valid = false;
                if (user.password.startsWith("$2")) {
                    valid = await bcrypt.compare(parsed.data.password, user.password);
                } else {
                    valid = user.password === parsed.data.password;
                }

                if (!valid) return null;

                const { roleName, permNames } = await resolveRoleAndPermissions(user.roleId);

                await db
                    .insert(auditLogs)
                    .values({
                        id: genId(),
                        user: user.name,
                        action: "LOGIN",
                        entity: "auth",
                        details: `Signed in via credentials (${roleName})`,
                    })
                    .catch(() => undefined);

                return {
                    id: user.id,
                    name: user.name,
                    email: user.email ?? "",
                    roleId: user.roleId,
                    roleName,
                    rfidId: user.rfidId ?? null,
                    studentId: user.studentId ?? null,
                    facultySubtype: user.facultySubtype ?? null,
                    permissions: permNames,
                };
            },
        }),

        Credentials({
            id: "rfid",
            name: "RFID",
            credentials: {
                rfid: { label: "RFID", type: "text" },
            },
            authorize: async (credentials) => {
                const rfid = z.string().min(1).safeParse(credentials?.rfid);
                if (!rfid.success) return null;

                const [user] = await db
                    .select()
                    .from(users)
                    .where(eq(users.rfidId, rfid.data.trim()));

                if (!user || user.status !== "active") return null;

                const { roleName, permNames } = await resolveRoleAndPermissions(user.roleId);

                await Promise.all([
                    db
                        .insert(auditLogs)
                        .values({
                            id: genId(),
                            user: user.name,
                            action: "RFID_LOGIN",
                            entity: "auth",
                            details: `Signed in via RFID card (${user.rfidId})`,
                        })
                        .catch(() => undefined),
                    recordTerminalAttendance({
                        id: user.id,
                        name: user.name,
                        rfidId: user.rfidId,
                        roleName,
                    }),
                ]);

                return {
                    id: user.id,
                    name: user.name,
                    email: user.email ?? "",
                    roleId: user.roleId,
                    roleName,
                    rfidId: user.rfidId ?? null,
                    studentId: user.studentId ?? null,
                    facultySubtype: user.facultySubtype ?? null,
                    permissions: permNames,
                };
            },
        }),

        Credentials({
            id: "guest",
            name: "Guest",
            credentials: {},
            authorize: async () => {
                return {
                    id: "guest",
                    name: "Guest",
                    email: "",
                    roleId: "guest",
                    roleName: "Guest",
                    rfidId: null,
                    studentId: null,
                    facultySubtype: null,
                    permissions: ["can_browse_catalog"],
                };
            },
        }),
    ],

    callbacks: {
        jwt({ token, user }) {
            if (user) {
                token.id = user.id ?? "";
                token.roleId = user.roleId;
                token.roleName = user.roleName;
                token.rfidId = user.rfidId;
                token.studentId = user.studentId;
                token.facultySubtype = user.facultySubtype;
                token.permissions = user.permissions ?? [];
            }
            return token;
        },
        session({ session, token }) {
            session.user.id = token.id;
            session.user.roleId = token.roleId;
            session.user.roleName = token.roleName;
            session.user.rfidId = token.rfidId;
            session.user.studentId = token.studentId;
            session.user.facultySubtype = token.facultySubtype;
            session.user.permissions = token.permissions ?? [];
            return session;
        },
    },

    pages: {
        signIn: "/login",
    },

    session: {
        strategy: "jwt",
        maxAge: 8 * 60 * 60, // 8 hours
    },
});
