"use client";

import { useState, useTransition } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

type Tab = "credentials" | "rfid";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
    const [tab, setTab] = useState<Tab>("credentials");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [rfid, setRfid] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const handleCredentials = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
            const res = await signIn("credentials", {
                username,
                password,
                redirect: false,
            });
            if (res?.error) {
                setError("Invalid username or password. Please try again.");
            } else {
                router.push(callbackUrl);
                router.refresh();
            }
        });
    };

    const handleRfid = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
            const res = await signIn("rfid", {
                rfid,
                redirect: false,
            });
            if (res?.error) {
                setError("RFID card not recognized or account is inactive.");
            } else {
                router.push(callbackUrl);
                router.refresh();
            }
        });
    };

    return (
        <div>
            {/* Tab switcher */}
            <div className="flex bg-white/5 rounded-xl p-1 mb-6 gap-1">
                <button
                    type="button"
                    onClick={() => { setTab("credentials"); setError(null); }}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                        tab === "credentials"
                            ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30"
                            : "text-white/50 hover:text-white/80"
                    }`}
                >
                    Username &amp; Password
                </button>
                <button
                    type="button"
                    onClick={() => { setTab("rfid"); setError(null); }}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                        tab === "rfid"
                            ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30"
                            : "text-white/50 hover:text-white/80"
                    }`}
                >
                    RFID Card
                </button>
            </div>

            {/* Error message */}
            {error && (
                <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                    {error}
                </div>
            )}

            {/* Credentials form */}
            {tab === "credentials" && (
                <form onSubmit={handleCredentials} className="space-y-4">
                    <div>
                        <label className="block text-white/70 text-sm font-medium mb-1.5">Username</label>
                        <input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            autoComplete="username"
                            placeholder="Enter your username"
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        />
                    </div>
                    <div>
                        <label className="block text-white/70 text-sm font-medium mb-1.5">Password</label>
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        />
                    </div>
                    <button
                        id="login-submit"
                        type="submit"
                        disabled={isPending}
                        className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl transition-all duration-200 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 mt-2"
                    >
                        {isPending ? (
                            <span className="flex items-center justify-center gap-2">
                                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                Signing in…
                            </span>
                        ) : "Sign In"}
                    </button>
                </form>
            )}

            {/* RFID form */}
            {tab === "rfid" && (
                <form onSubmit={handleRfid} className="space-y-4">
                    <div className="text-center py-4">
                        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-blue-500/10 border border-blue-500/20 mb-4">
                            <svg className="w-10 h-10 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                        </div>
                        <p className="text-white/60 text-sm">Tap your RFID card on the reader, or type the card ID below</p>
                    </div>
                    <input
                        id="rfid-input"
                        type="text"
                        value={rfid}
                        onChange={(e) => setRfid(e.target.value)}
                        required
                        autoFocus
                        placeholder="RFID card ID"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-center tracking-widest font-mono"
                    />
                    <button
                        id="rfid-submit"
                        type="submit"
                        disabled={isPending || !rfid}
                        className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl transition-all duration-200 shadow-lg shadow-blue-500/20"
                    >
                        {isPending ? "Verifying…" : "Login with RFID"}
                    </button>
                </form>
            )}
        </div>
    );
}
