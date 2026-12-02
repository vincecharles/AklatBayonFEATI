"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";

function AstralLoginContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get("callbackUrl") || "/welcome";

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const fillDemo = (u: string, p: string) => {
        setUsername(u);
        setPassword(p);
        setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        const res = await signIn("credentials", {
            username: username.trim(),
            password: password.trim(),
            redirect: false,
        });
        setLoading(false);
        if (res?.error) {
            setError("Invalid username or terminal key. Please verify your credentials.");
        } else {
            router.push(callbackUrl);
            router.refresh();
        }
    };

    return (
        <div
            className="min-h-screen flex flex-col relative overflow-hidden"
            style={{
                background: "#06060f",
                color: "#e2e0fc",
                fontFamily: "var(--font-inter), 'Inter', sans-serif",
            }}
        >
            {/* Ambient radial glow & grid */}
            <div
                className="pointer-events-none fixed inset-0"
                style={{
                    background:
                        "radial-gradient(ellipse 80% 60% at 50% 110%, rgba(121,65,33,.14) 0%, transparent 55%), radial-gradient(ellipse 60% 50% at 10% 20%, rgba(0,229,255,.05) 0%, transparent 50%), radial-gradient(ellipse 50% 60% at 90% 80%, rgba(124,58,237,.08) 0%, transparent 55%)",
                }}
            />
            <div
                className="pointer-events-none fixed inset-0"
                style={{
                    backgroundImage:
                        "linear-gradient(rgba(255,181,100,.018) 1px, transparent 1px), linear-gradient(90deg, rgba(255,181,100,.018) 1px, transparent 1px)",
                    backgroundSize: "56px 56px",
                }}
            />

            {/* Left Sidebar */}
            <aside
                className="hidden md:flex flex-col fixed left-0 top-0 bottom-0 w-[200px] p-6 z-40"
                style={{
                    background: "rgba(6, 6, 15, 0.7)",
                    borderRight: "1px solid rgba(255, 181, 100, 0.06)",
                    backdropFilter: "blur(12px)",
                }}
            >
                <div className="mb-7">
                    <div className="text-lg font-extrabold tracking-tight" style={{ color: "#ffb599" }}>
                        AklatBayon
                    </div>
                    <div
                        className="font-mono text-[10px] mt-0.5"
                        style={{ color: "rgba(255, 181, 153, 0.45)" }}
                    >
                        FEATI · ASTRAL REPOSITORY
                    </div>
                </div>
                <nav className="flex flex-col gap-1">
                    <Link
                        href="/catalog"
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-colors hover:bg-orange-400/5"
                        style={{ color: "rgba(155, 153, 184, 0.8)" }}
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                            book
                        </span>
                        Repository
                    </Link>
                    <Link
                        href="/"
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-colors hover:bg-orange-400/5"
                        style={{ color: "rgba(155, 153, 184, 0.8)" }}
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                            terminal
                        </span>
                        Terminal
                    </Link>
                    <div
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] opacity-35 select-none"
                        style={{ color: "rgba(155, 153, 184, 0.8)" }}
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                            folder
                        </span>
                        Archives
                    </div>
                    <div
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] opacity-35 select-none"
                        style={{ color: "rgba(155, 153, 184, 0.8)" }}
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                            tune
                        </span>
                        Systems
                    </div>
                </nav>
                <div className="mt-auto">
                    <a
                        href="mailto:library@feati.edu.ph"
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px]"
                        style={{ color: "rgba(155, 153, 184, 0.7)" }}
                    >
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                            help
                        </span>
                        Support
                    </a>
                </div>
            </aside>

            {/* Top Nav */}
            <header
                className="fixed top-0 right-0 left-0 md:left-[200px] h-[52px] flex items-center justify-end px-7 z-40"
                style={{
                    borderBottom: "1px solid rgba(255, 181, 100, 0.05)",
                    background: "rgba(6, 6, 15, 0.6)",
                    backdropFilter: "blur(12px)",
                }}
            >
                <div className="flex items-center gap-5 text-[13px]" style={{ color: "rgba(155, 153, 184, 0.75)" }}>
                    <Link href="/catalog" className="hover:text-[#ffb599] transition-colors">
                        Repository
                    </Link>
                    <Link href="/" className="hover:text-[#ffb599] transition-colors">
                        RFID Terminal
                    </Link>
                </div>
            </header>

            {/* Center Card */}
            <div className="relative z-10 flex-1 flex items-center justify-center px-4 md:ml-[200px] pt-16 pb-14">
                <div
                    className="w-full max-w-[430px] p-8 rounded-3xl"
                    style={{
                        background: "rgba(18, 18, 36, 0.78)",
                        backdropFilter: "blur(24px)",
                        border: "1px solid rgba(255, 181, 100, 0.12)",
                        boxShadow: "0 30px 60px rgba(0, 0, 0, 0.55)",
                    }}
                >
                    <div
                        className="w-[68px] h-[68px] rounded-[20px] flex items-center justify-center mx-auto mb-6"
                        style={{
                            background: "rgba(225, 113, 65, 0.12)",
                            border: "1px solid rgba(225, 113, 65, 0.28)",
                        }}
                    >
                        <span
                            className="material-symbols-outlined text-3xl"
                            style={{ color: "#ffb599", fontVariationSettings: "'FILL' 1" }}
                        >
                            shield
                        </span>
                    </div>

                    <h2 className="text-2xl font-bold text-center text-[#e2e0fc] mb-1">System Authentication</h2>
                    <p className="text-xs text-center text-[#9b99b8] uppercase tracking-[0.2em] mb-6">
                        Secure Astral Node Access
                    </p>

                    {error && (
                        <div
                            className="rounded-xl text-xs mb-4 p-3 flex items-center gap-2"
                            style={{
                                background: "rgba(248, 113, 113, 0.08)",
                                color: "#f87171",
                                border: "1px solid rgba(248, 113, 113, 0.25)",
                            }}
                        >
                            <span className="material-symbols-outlined text-sm">error</span>
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Clickable Demo Credentials */}
                    <div
                        className="rounded-2xl p-3.5 mb-5 text-[11px] leading-relaxed"
                        style={{
                            border: "1px solid rgba(255, 181, 100, 0.15)",
                            background: "rgba(255, 181, 100, 0.05)",
                            color: "rgba(255, 181, 153, 0.8)",
                        }}
                    >
                        <strong className="flex items-center gap-1 mb-1.5 text-[#ffb599]">
                            <span className="material-symbols-outlined text-sm">info</span>
                            Demo Credentials (Click to fill)
                        </strong>
                        <div className="grid grid-cols-2 gap-1.5">
                            <button
                                type="button"
                                onClick={() => fillDemo("admin", "admin123")}
                                className="text-left px-2 py-1 rounded-lg hover:bg-orange-400/10 transition-colors"
                            >
                                Admin: <code className="font-mono text-[10px]">admin / admin123</code>
                            </button>
                            <button
                                type="button"
                                onClick={() => fillDemo("librarian", "lib123")}
                                className="text-left px-2 py-1 rounded-lg hover:bg-orange-400/10 transition-colors"
                            >
                                Librarian: <code className="font-mono text-[10px]">librarian / lib123</code>
                            </button>
                            <button
                                type="button"
                                onClick={() => fillDemo("faculty1", "fac123")}
                                className="text-left px-2 py-1 rounded-lg hover:bg-orange-400/10 transition-colors"
                            >
                                Faculty: <code className="font-mono text-[10px]">faculty1 / fac123</code>
                            </button>
                            <button
                                type="button"
                                onClick={() => fillDemo("student1", "stud123")}
                                className="text-left px-2 py-1 rounded-lg hover:bg-orange-400/10 transition-colors"
                            >
                                Student: <code className="font-mono text-[10px]">student1 / stud123</code>
                            </button>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="relative">
                            <input
                                type="text"
                                id="username"
                                name="username"
                                placeholder="USERNAME"
                                required
                                autoFocus
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full rounded-[14px] py-3.5 pl-4 pr-11 text-sm text-[#e2e0fc] placeholder:text-[#9b99b8]/45 tracking-wider focus:outline-none"
                                style={{
                                    background: "rgba(255, 255, 255, 0.03)",
                                    border: "1px solid rgba(255, 255, 255, 0.1)",
                                }}
                            />
                            <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-[#9b99b8]">
                                account_circle
                            </span>
                        </div>

                        <div className="relative">
                            <input
                                type="password"
                                id="password"
                                name="password"
                                placeholder="TERMINAL KEY"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full rounded-[14px] py-3.5 pl-4 pr-11 text-sm text-[#e2e0fc] placeholder:text-[#9b99b8]/45 tracking-wider focus:outline-none"
                                style={{
                                    background: "rgba(255, 255, 255, 0.03)",
                                    border: "1px solid rgba(255, 255, 255, 0.1)",
                                }}
                            />
                            <span className="material-symbols-outlined absolute right-4 top-1/2 -translate-y-1/2 text-[#9b99b8]">
                                vpn_key
                            </span>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 rounded-2xl text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-transform hover:-translate-y-0.5 disabled:opacity-60 cursor-pointer"
                            style={{
                                background: "linear-gradient(135deg, #ffb599, #e17141)",
                                color: "#3a0e00",
                                boxShadow: "0 6px 24px rgba(225, 113, 65, 0.25)",
                            }}
                        >
                            <span
                                className="material-symbols-outlined text-base"
                                style={{ fontVariationSettings: "'FILL' 1" }}
                            >
                                login
                            </span>
                            {loading ? "Connecting..." : "Initiate Connection"}
                        </button>
                    </form>

                    <div className="my-5 border-t border-white/10" />

                    <p className="text-center text-sm text-[#9b99b8]">
                        Back to terminal?{" "}
                        <Link href="/" className="text-[#ffb599] font-semibold hover:underline">
                            Return to Landing
                        </Link>
                    </p>
                </div>
            </div>

            {/* Bottom Status Bar */}
            <div
                className="fixed bottom-0 left-0 right-0 flex items-center justify-center gap-7 py-2.5 z-40 font-mono text-[11px] uppercase tracking-wider"
                style={{
                    background: "rgba(6, 6, 15, 0.75)",
                    backdropFilter: "blur(12px)",
                    borderTop: "1px solid rgba(255, 255, 255, 0.05)",
                    color: "rgba(155, 153, 184, 0.65)",
                }}
            >
                <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#4ade80]" />
                    NODE: ACTIVE
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_#fbbf24]" />
                    L-0428-B
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#00e5ff]" />
                    TLS 1.3
                </span>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#06060f]" />}>
            <AstralLoginContent />
        </Suspense>
    );
}
