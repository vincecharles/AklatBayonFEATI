"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

const ROLE_CLASS_MAP: Record<string, { bg: string; border: string; color: string }> = {
    "System Administrator": { bg: "rgba(239,68,68,.12)", border: "rgba(239,68,68,.25)", color: "#f87171" },
    "Head Librarian": { bg: "rgba(16,185,129,.12)", border: "rgba(16,185,129,.25)", color: "#34d399" },
    "Librarian Staff": { bg: "rgba(16,185,129,.12)", border: "rgba(16,185,129,.25)", color: "#34d399" },
    Faculty: { bg: "rgba(59,130,246,.12)", border: "rgba(59,130,246,.25)", color: "#60a5fa" },
    Student: { bg: "rgba(245,158,11,.12)", border: "rgba(245,158,11,.25)", color: "#fbbf24" },
    "Student Assistant": { bg: "rgba(124,58,237,.14)", border: "rgba(124,58,237,.3)", color: "#a78bfa" },
    Guest: { bg: "rgba(107,114,128,.12)", border: "rgba(107,114,128,.25)", color: "#9ca3af" },
};

export default function WelcomeSplashPage() {
    const router = useRouter();
    const { data: session, status } = useSession();

    useEffect(() => {
        if (status === "unauthenticated") {
            router.replace("/");
            return;
        }
        if (status === "authenticated") {
            const t = setTimeout(() => {
                router.push("/dashboard");
            }, 2200);
            return () => clearTimeout(t);
        }
    }, [status, router]);

    const roleName = session?.user?.roleName ?? "Guest";
    const badgeColors = ROLE_CLASS_MAP[roleName] ?? ROLE_CLASS_MAP.Guest;

    return (
        <div
            className="min-h-screen flex items-center justify-center relative overflow-hidden p-4"
            style={{ background: "#04040e", color: "#ffffff" }}
        >
            <style>{`
                @keyframes welcome-bar-run {
                    from { width: 0; }
                    to { width: 100%; }
                }
            `}</style>
            <div
                className="pointer-events-none fixed inset-0"
                style={{
                    background:
                        "radial-gradient(ellipse 100% 60% at 50% 0%, rgba(0,229,255,.08) 0%, transparent 55%), radial-gradient(ellipse 80% 80% at 15% 70%, rgba(124,58,237,.12) 0%, transparent 55%)",
                }}
            />

            <div
                className="relative z-10 text-center px-12 py-12 rounded-[28px] max-w-md w-full"
                style={{
                    background: "rgba(10, 10, 28, 0.72)",
                    border: "1px solid rgba(0, 229, 255, 0.14)",
                    backdropFilter: "blur(30px)",
                    boxShadow: "0 40px 80px rgba(0, 0, 0, 0.6)",
                }}
            >
                <div
                    className="w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-7"
                    style={{
                        background: "rgba(255, 255, 255, 0.06)",
                        border: "1.5px solid rgba(0, 229, 255, 0.2)",
                    }}
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/images/logo.png" alt="AklatBayon" className="w-16 h-16 object-contain" />
                </div>

                <div
                    className="font-mono text-[10px] uppercase tracking-[4px] mb-2"
                    style={{ color: "rgba(0, 229, 255, 0.7)" }}
                >
                    ACCESS GRANTED
                </div>

                <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-3">
                    {session?.user?.name ?? "Authenticating"}
                </h1>

                <div
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold mb-7"
                    style={{
                        background: badgeColors.bg,
                        border: `1px solid ${badgeColors.border}`,
                        color: badgeColors.color,
                    }}
                >
                    {roleName}
                    {session?.user?.facultySubtype ? ` · ${session.user.facultySubtype}` : ""}
                </div>

                <div className="flex items-center justify-center gap-5 mb-7 font-mono text-[9px] uppercase tracking-wider text-white/35">
                    <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#00e676]" />
                        NODE ACTIVE
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#00e5ff]" />
                        TLS 1.3
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-500 shadow-[0_0_6px_#7c3aed]" />
                        SESSION OK
                    </span>
                </div>

                <div className="flex flex-col items-center gap-2.5">
                    <Link href="/dashboard" className="font-mono text-xs text-white/40 hover:text-white/80">
                        Loading dashboard...
                    </Link>
                    <div className="w-56 h-[3px] rounded-full bg-white/10 overflow-hidden">
                        <div
                            className="h-full rounded-full"
                            style={{
                                background: "linear-gradient(90deg, #00e5ff, #7c3aed)",
                                animation: "welcome-bar-run 2s cubic-bezier(0.4, 0, 0.2, 1) forwards",
                            }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
