"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";

type ModalState = {
    open: boolean;
    title: string;
    desc: string;
    status: "scanning" | "granted" | "denied";
};

export default function LandingTerminalPage() {
    const router = useRouter();
    const { data: session } = useSession();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loginError, setLoginError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [phtClock, setPhtClock] = useState("--:--:--");

    const [rfidCode, setRfidCode] = useState("");
    const rfidInputRef = useRef<HTMLInputElement>(null);
    const [scanModal, setScanModal] = useState<ModalState>({
        open: false,
        title: "Ready to Scan",
        desc: "Please tap your FEATI ID on the scanner.",
        status: "scanning",
    });

    // Live Manila PHT Clock
    useEffect(() => {
        const tick = () => {
            const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }));
            const hh = String(now.getHours()).padStart(2, "0");
            const mm = String(now.getMinutes()).padStart(2, "0");
            const ss = String(now.getSeconds()).padStart(2, "0");
            setPhtClock(`${hh}:${mm}:${ss}`);
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, []);

    // Keep RFID input focused while scanner modal is open
    useEffect(() => {
        if (!scanModal.open || scanModal.status !== "scanning") return;
        const timer = setTimeout(() => rfidInputRef.current?.focus(), 60);
        return () => clearTimeout(timer);
    }, [scanModal.open, scanModal.status]);

    const openRfidScanner = () => {
        setRfidCode("");
        setScanModal({
            open: true,
            title: "Scanner Ready",
            desc: "Please tap your FEATI ID on the scanner, or type your RFID card UID and press Enter.",
            status: "scanning",
        });
    };

    const submitRfid = async (code: string) => {
        const trimmed = code.trim();
        if (!trimmed) return;
        setScanModal({
            open: true,
            title: "Authenticating...",
            desc: "Verifying your FEATI ID...",
            status: "scanning",
        });
        const res = await signIn("rfid", { rfid: trimmed, redirect: false });
        if (res?.error) {
            setScanModal({
                open: true,
                title: "Access Denied",
                desc: "RFID card not recognized. Please try again or use manual login.",
                status: "denied",
            });
        } else {
            setScanModal({
                open: true,
                title: "Access Granted",
                desc: "Welcome to FEATI University Library. Redirecting...",
                status: "granted",
            });
            setTimeout(() => {
                router.push("/dashboard");
                router.refresh();
            }, 900);
        }
    };

    const handleManualLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoginError(null);
        if (!username.trim() || !password.trim()) {
            setLoginError("Enter both username and password.");
            return;
        }
        setSubmitting(true);
        const res = await signIn("credentials", {
            username: username.trim(),
            password: password.trim(),
            redirect: false,
        });
        setSubmitting(false);
        if (res?.error) {
            setLoginError("Invalid username or password.");
        } else {
            router.push("/dashboard");
            router.refresh();
        }
    };

    const handleGuestLogin = async () => {
        setSubmitting(true);
        await signIn("guest", { redirect: false });
        router.push("/dashboard");
        router.refresh();
    };

    return (
        <div className="feati-landing-root">
            <style>{`
                .feati-landing-root {
                    --navy: #003087;
                    --gold: #C8A951;
                    --white: #ffffff;
                    --dark: #0a0a14;
                    min-height: 100vh;
                    position: relative;
                    font-family: var(--font-inter), 'Inter', sans-serif;
                    color: #ffffff;
                    background: #070d1f;
                }
                .feati-bg-photo {
                    position: fixed;
                    inset: 0;
                    z-index: 0;
                    background: url('/images/FEATIUniversity.jpg') center / cover no-repeat;
                    opacity: 0.45;
                    filter: grayscale(60%);
                }
                .feati-bg-overlay {
                    position: fixed;
                    inset: 0;
                    z-index: 1;
                    background: linear-gradient(
                        160deg,
                        rgba(0, 30, 87, 0.82) 0%,
                        rgba(0, 20, 60, 0.78) 40%,
                        rgba(10, 10, 30, 0.88) 100%
                    );
                }
                .feati-page {
                    position: relative;
                    z-index: 2;
                    min-height: 100vh;
                    display: flex;
                    flex-direction: column;
                }
                .feati-main {
                    flex: 1;
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) minmax(340px, 440px);
                    gap: clamp(32px, 5vw, 88px);
                    padding: clamp(36px, 5vh, 72px) clamp(20px, 4vw, 64px) 40px;
                    align-items: center;
                    max-width: min(1560px, 92vw);
                    margin: 0 auto;
                    width: 100%;
                }
                @media (max-width: 960px) {
                    .feati-main {
                        grid-template-columns: 1fr;
                        gap: 36px;
                        max-width: 640px;
                        padding: 36px 24px 32px;
                    }
                }
                @media (max-width: 480px) {
                    .feati-main {
                        padding: 28px 16px 24px;
                        gap: 28px;
                    }
                }
                .feati-intro { min-width: 0; }
                .feati-eyebrow {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    font-family: var(--font-mono), 'JetBrains Mono', monospace;
                    font-size: 10px;
                    letter-spacing: 3px;
                    text-transform: uppercase;
                    color: var(--gold);
                    margin-bottom: 20px;
                }
                .feati-eyebrow::before {
                    content: '';
                    width: 24px;
                    height: 1px;
                    background: var(--gold);
                }
                .feati-logo-row {
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    margin-bottom: 24px;
                }
                .feati-logo-row img {
                    width: 64px;
                    height: 64px;
                    object-fit: contain;
                    filter: drop-shadow(0 0 16px rgba(200, 169, 81, 0.4));
                }
                .feati-logo-text h1 {
                    font-size: 28px;
                    font-weight: 900;
                    color: #ffffff;
                    line-height: 1;
                    letter-spacing: -0.5px;
                }
                .feati-logo-text h1 span { color: var(--gold); }
                .feati-logo-text p {
                    font-size: 11px;
                    color: rgba(255, 255, 255, 0.4);
                    letter-spacing: 2px;
                    text-transform: uppercase;
                    margin-top: 3px;
                }
                .feati-divider {
                    width: 48px;
                    height: 2px;
                    background: var(--gold);
                    margin-bottom: 20px;
                    border-radius: 2px;
                }
                .feati-title {
                    font-size: clamp(22px, 3vw, 32px);
                    font-weight: 800;
                    color: #ffffff;
                    line-height: 1.25;
                    margin-bottom: 16px;
                }
                .feati-title span { color: var(--gold); }
                .feati-body {
                    font-size: 14px;
                    color: rgba(255, 255, 255, 0.65);
                    line-height: 1.8;
                    margin-bottom: 20px;
                    max-width: 620px;
                }
                .feati-body strong { color: rgba(255, 255, 255, 0.88); }
                .feati-body2 {
                    font-size: 13px;
                    color: rgba(255, 255, 255, 0.5);
                    line-height: 1.75;
                    max-width: 600px;
                    margin-bottom: 28px;
                }
                .feati-auth-panel {
                    background: rgba(255, 255, 255, 0.04);
                    border: 1px solid rgba(255, 255, 255, 0.10);
                    border-radius: 24px;
                    padding: 36px 32px 28px;
                    backdrop-filter: blur(24px);
                    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.07);
                    animation: feati-panel-in 0.8s cubic-bezier(0.22, 1, 0.36, 1) 0.15s both;
                }
                @media (max-width: 480px) {
                    .feati-auth-panel {
                        padding: 26px 20px 22px;
                        border-radius: 20px;
                    }
                    .feati-logo-row img { width: 52px; height: 52px; }
                    .feati-logo-text h1 { font-size: 24px; }
                }
                @keyframes feati-panel-in {
                    from { opacity: 0; transform: translateY(24px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .feati-auth-label {
                    font-family: var(--font-mono), 'JetBrains Mono', monospace;
                    font-size: 9px;
                    letter-spacing: 3px;
                    text-transform: uppercase;
                    color: var(--gold);
                    text-align: center;
                    margin-bottom: 24px;
                }
                .feati-rfid-zone {
                    text-align: center;
                    margin-bottom: 24px;
                }
                .feati-rfid-ring {
                    width: 88px;
                    height: 88px;
                    border-radius: 50%;
                    border: 2px solid rgba(200, 169, 81, 0.3);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin: 0 auto 12px;
                    position: relative;
                    background: rgba(200, 169, 81, 0.04);
                    animation: feati-rfid-breathe 3.5s ease-in-out infinite;
                    cursor: pointer;
                }
                .feati-rfid-inner {
                    width: 54px;
                    height: 54px;
                    border-radius: 50%;
                    background: linear-gradient(135deg, rgba(200, 169, 81, 0.2), rgba(0, 48, 135, 0.3));
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: var(--gold);
                    font-size: 26px;
                }
                .feati-rfid-pulse {
                    position: absolute;
                    inset: -8px;
                    border-radius: 50%;
                    border: 1px solid rgba(200, 169, 81, 0.2);
                    animation: feati-rfid-pulse-out 3.5s ease-out infinite;
                }
                @keyframes feati-rfid-breathe {
                    0%, 100% { box-shadow: 0 0 12px rgba(200, 169, 81, 0.1); transform: scale(1); }
                    50% { box-shadow: 0 0 28px rgba(200, 169, 81, 0.25); transform: scale(1.04); }
                }
                @keyframes feati-rfid-pulse-out {
                    0% { transform: scale(1); opacity: 0.6; }
                    100% { transform: scale(1.5); opacity: 0; }
                }
                .feati-rfid-label {
                    font-family: var(--font-mono), 'JetBrains Mono', monospace;
                    font-size: 10px;
                    color: rgba(255, 255, 255, 0.4);
                    text-transform: uppercase;
                    letter-spacing: 2px;
                }
                .feati-rfid-sub {
                    font-family: var(--font-mono), 'JetBrains Mono', monospace;
                    font-size: 9px;
                    color: rgba(255, 255, 255, 0.2);
                    margin-top: 2px;
                }
                .feati-form { display: flex; flex-direction: column; gap: 10px; }
                .feati-field { position: relative; }
                .feati-field .mat {
                    position: absolute;
                    left: 12px;
                    top: 50%;
                    transform: translateY(-50%);
                    font-size: 18px;
                    color: rgba(255, 255, 255, 0.3);
                }
                .feati-field input {
                    width: 100%;
                    padding: 11px 12px 11px 40px;
                    background: rgba(255, 255, 255, 0.05);
                    border: 1px solid rgba(255, 255, 255, 0.1);
                    border-radius: 12px;
                    color: #ffffff;
                    font-size: 13px;
                    outline: none;
                    transition: border-color 0.2s, box-shadow 0.2s;
                }
                .feati-field input:focus {
                    border-color: var(--gold);
                    box-shadow: 0 0 0 3px rgba(200, 169, 81, 0.12);
                }
                .feati-field input::placeholder { color: rgba(255, 255, 255, 0.25); }
                .feati-btn-auth {
                    padding: 13px;
                    border-radius: 12px;
                    font-size: 14px;
                    font-weight: 700;
                    border: none;
                    cursor: pointer;
                    background: linear-gradient(135deg, var(--gold), #a8852d);
                    color: #1a0f00;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    transition: all 0.3s;
                    margin-top: 4px;
                    letter-spacing: 0.03em;
                }
                .feati-btn-auth:hover:not(:disabled) {
                    transform: translateY(-2px);
                    box-shadow: 0 8px 24px rgba(200, 169, 81, 0.35);
                }
                .feati-btn-auth:disabled { opacity: 0.65; cursor: not-allowed; }
                .feati-guest-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    margin-top: 10px;
                    padding: 10px;
                    width: 100%;
                    border-radius: 10px;
                    border: 1px solid rgba(255, 255, 255, 0.08);
                    background: none;
                    color: rgba(255, 255, 255, 0.5);
                    text-decoration: none;
                    font-size: 12px;
                    font-weight: 500;
                    transition: all 0.2s;
                    cursor: pointer;
                }
                .feati-guest-btn:hover {
                    border-color: rgba(200, 169, 81, 0.3);
                    color: var(--gold);
                }
                .feati-footer {
                    position: relative;
                    z-index: 2;
                    border-top: 1px solid rgba(255, 255, 255, 0.07);
                    background: rgba(0, 0, 0, 0.35);
                    backdrop-filter: blur(12px);
                }
                .feati-footer-inner {
                    max-width: min(1560px, 92vw);
                    margin: 0 auto;
                    padding: 18px clamp(20px, 4vw, 64px);
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 16px;
                }
                @media (max-width: 960px) {
                    .feati-footer-inner {
                        flex-direction: column;
                        text-align: center;
                        padding: 18px 20px;
                        gap: 8px;
                    }
                }
                .feati-status-dot {
                    width: 5px;
                    height: 5px;
                    border-radius: 50%;
                    background: #4ade80;
                    animation: feati-blink 2s infinite;
                }
                @keyframes feati-blink {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.3; }
                }
            `}</style>

            <div className="feati-bg-photo" />
            <div className="feati-bg-overlay" />

            <div className="feati-page">
                <main className="feati-main">
                    {/* LEFT: FEATI Institutional Introduction */}
                    <section className="feati-intro">
                        <div className="feati-eyebrow">FEATI University · Sta. Cruz, Manila</div>

                        <div className="feati-logo-row">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/images/logo.png" alt="FEATI University Seal" />
                            <div className="feati-logo-text">
                                <h1>
                                    Aklat<span>Bayon</span>
                                </h1>
                                <p>University Library System</p>
                            </div>
                        </div>

                        <div className="feati-divider" />

                        <h2 className="feati-title">
                            Your Gateway to <span>Knowledge</span>
                            <br />
                            and Scholarly Resources
                        </h2>

                        <p className="feati-body">
                            FEATI University is a <strong>leading institution in the Philippines</strong>, renowned for
                            its pioneering role in aviation education and excellence across engineering, science,
                            education, architecture, business, arts, maritime studies, and information technology.
                            Established in <strong>1946</strong> in Sta. Cruz, Manila (formerly the Far Eastern School
                            of Aeronautics), FEATI fosters an environment that empowers students to become socially
                            responsible, lifelong learners and innovators.
                        </p>

                        <p className="feati-body2">
                            The FEATI University Library supports the academic mission by providing access to a
                            comprehensive collection of books, periodicals, thesis archives, aeronautical references,
                            and digital resources. As a provider of higher education for nearly eight decades, FEATI is
                            committed to every individual student through mentorship, hands-on scholarship, and strong
                            industry linkages.
                        </p>

                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                href="/catalog"
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all"
                                style={{
                                    border: "1px solid rgba(200, 169, 81, 0.35)",
                                    background: "rgba(200, 169, 81, 0.08)",
                                    color: "#C8A951",
                                }}
                            >
                                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                                    auto_stories
                                </span>
                                Browse Central Repository (OPAC)
                            </Link>
                            {session && (
                                <Link
                                    href="/dashboard"
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all"
                                    style={{
                                        border: "1px solid rgba(255, 255, 255, 0.16)",
                                        background: "rgba(255, 255, 255, 0.06)",
                                        color: "#ffffff",
                                    }}
                                >
                                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                                        grid_view
                                    </span>
                                    Return to {session.user.roleName} Dashboard
                                </Link>
                            )}
                        </div>
                    </section>

                    {/* RIGHT: Library Access Terminal */}
                    <aside className="feati-auth-panel">
                        <div className="feati-auth-label">{"// Library Access Terminal"}</div>

                        {/* RFID Tap Zone */}
                        <div className="feati-rfid-zone" onClick={openRfidScanner}>
                            <div className="feati-rfid-ring" role="button" tabIndex={0} aria-label="Tap RFID to Enter">
                                <div className="feati-rfid-pulse" />
                                <div className="feati-rfid-inner">
                                    <span
                                        className="material-symbols-outlined"
                                        style={{ fontVariationSettings: "'FILL' 1" }}
                                    >
                                        contactless
                                    </span>
                                </div>
                            </div>
                            <div className="feati-rfid-label">TAP RFID TO ENTER</div>
                            <div className="feati-rfid-sub">AWAITING SIGNAL...</div>
                        </div>

                        {/* Manual Credentials Login */}
                        <form onSubmit={handleManualLogin} className="feati-form">
                            <div className="feati-field">
                                <span className="material-symbols-outlined mat">person</span>
                                <input
                                    type="text"
                                    id="login-user"
                                    name="username"
                                    placeholder="Username"
                                    required
                                    autoComplete="username"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                />
                            </div>
                            <div className="feati-field">
                                <span className="material-symbols-outlined mat">lock</span>
                                <input
                                    type="password"
                                    id="login-pass"
                                    name="password"
                                    placeholder="Password"
                                    required
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                            </div>

                            {loginError && (
                                <div
                                    className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs"
                                    style={{
                                        color: "#f87171",
                                        background: "rgba(248, 113, 113, 0.08)",
                                        border: "1px solid rgba(248, 113, 113, 0.2)",
                                    }}
                                >
                                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                                        error
                                    </span>
                                    <span>{loginError}</span>
                                </div>
                            )}

                            <button type="submit" disabled={submitting} className="feati-btn-auth">
                                <span
                                    className="material-symbols-outlined"
                                    style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}
                                >
                                    login
                                </span>
                                {submitting ? "Authenticating..." : "Authenticate"}
                            </button>
                        </form>

                        <button
                            type="button"
                            onClick={handleGuestLogin}
                            disabled={submitting}
                            className="feati-guest-btn"
                        >
                            <span
                                className="material-symbols-outlined"
                                style={{ fontSize: 16, fontVariationSettings: "'FILL' 1" }}
                            >
                                person
                            </span>
                            Login as Guest
                        </button>
                    </aside>
                </main>

                {/* RFID Scan Modal */}
                {scanModal.open && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center p-4"
                        style={{ background: "rgba(0, 10, 30, 0.85)", backdropFilter: "blur(8px)" }}
                        onClick={(e) => {
                            if (e.target === e.currentTarget) {
                                setScanModal((s) => ({ ...s, open: false }));
                            }
                        }}
                    >
                        <div
                            className="w-full max-w-[400px] rounded-3xl p-8 text-center"
                            style={{
                                background: "rgba(20, 20, 35, 0.96)",
                                border: "1px solid rgba(200, 169, 81, 0.25)",
                                boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
                            }}
                        >
                            <div
                                className="mx-auto mb-6 flex h-[72px] w-[72px] items-center justify-center rounded-full relative"
                                style={{
                                    border: `2px solid ${
                                        scanModal.status === "denied"
                                            ? "#f87171"
                                            : scanModal.status === "granted"
                                              ? "#4ade80"
                                              : "rgba(200, 169, 81, 0.35)"
                                    }`,
                                    background: "rgba(200, 169, 81, 0.05)",
                                }}
                            >
                                <div
                                    className="flex h-[44px] w-[44px] items-center justify-center rounded-full"
                                    style={{
                                        background:
                                            scanModal.status === "denied"
                                                ? "rgba(248, 113, 113, 0.12)"
                                                : scanModal.status === "granted"
                                                  ? "rgba(74, 222, 128, 0.12)"
                                                  : "linear-gradient(135deg, rgba(200,169,81,0.2), rgba(0,48,135,0.3))",
                                        color:
                                            scanModal.status === "denied"
                                                ? "#f87171"
                                                : scanModal.status === "granted"
                                                  ? "#4ade80"
                                                  : "#C8A951",
                                    }}
                                >
                                    <span className="material-symbols-outlined" style={{ fontSize: 24 }}>
                                        {scanModal.status === "denied"
                                            ? "error"
                                            : scanModal.status === "granted"
                                              ? "verified"
                                              : "contactless"}
                                    </span>
                                </div>
                            </div>

                            <h3 className="text-xl font-extrabold text-white mb-2">{scanModal.title}</h3>
                            <p className="text-sm text-white/60 mb-5 leading-relaxed">{scanModal.desc}</p>

                            {scanModal.status === "scanning" && (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        submitRfid(rfidCode);
                                    }}
                                    className="mb-5 space-y-2.5"
                                >
                                    <input
                                        ref={rfidInputRef}
                                        type="text"
                                        value={rfidCode}
                                        onChange={(e) => setRfidCode(e.target.value)}
                                        placeholder="Tap card or enter UID (e.g. RFID-LIB-001)"
                                        className="w-full rounded-xl px-4 py-2.5 text-center font-mono text-xs text-white placeholder:text-white/30 focus:outline-none"
                                        style={{
                                            background: "rgba(255, 255, 255, 0.06)",
                                            border: "1px solid rgba(200, 169, 81, 0.3)",
                                        }}
                                    />
                                    <button type="submit" className="feati-btn-auth w-full py-2.5 text-xs">
                                        Verify RFID Signal
                                    </button>
                                </form>
                            )}

                            <div className="flex justify-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setScanModal((s) => ({ ...s, open: false }))}
                                    className="feati-guest-btn"
                                    style={{ width: "auto", marginTop: 0, padding: "8px 18px" }}
                                >
                                    Cancel
                                </button>
                                {scanModal.status === "denied" && (
                                    <button
                                        type="button"
                                        onClick={openRfidScanner}
                                        className="feati-btn-auth"
                                        style={{ marginTop: 0, padding: "8px 18px" }}
                                    >
                                        Try Again
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Footer */}
                <footer className="feati-footer">
                    <div className="feati-footer-inner">
                        <div className="flex flex-col gap-1">
                            <div style={{ fontSize: 11, color: "rgba(255, 255, 255, 0.3)", lineHeight: 1.6 }}>
                                Helios St., Sta. Cruz, Manila, Philippines 1003 &nbsp;·&nbsp; Tel: (02) 8736-0031
                                &nbsp;·&nbsp; library@feati.edu.ph
                            </div>
                        </div>
                        <div className="flex flex-col items-center md:items-end gap-1">
                            <div style={{ fontSize: 10, color: "rgba(255, 255, 255, 0.2)" }}>
                                &copy; {new Date().getFullYear()} FEATI University. All rights reserved.
                            </div>
                            <div
                                className="inline-flex items-center gap-1.5 font-mono"
                                style={{ fontSize: 10, color: "rgba(100, 220, 100, 0.75)" }}
                            >
                                <span className="feati-status-dot" />
                                SYSTEM ONLINE · <span>{phtClock}</span> PHT
                            </div>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
