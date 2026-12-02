"use client";

import { useEffect, useState } from "react";

type ToastVariant = "success" | "error" | "info" | "warning";

interface Toast {
    id: string;
    message: string;
    variant: ToastVariant;
}

const VARIANT_STYLES: Record<ToastVariant, string> = {
    success: "bg-emerald-600 border-emerald-500 text-white",
    error: "bg-red-600 border-red-500 text-white",
    info: "bg-[#7c3aed] border-purple-500 text-white",
    warning: "bg-amber-500 border-amber-400 text-slate-950",
};

const VARIANT_ICONS: Record<ToastVariant, React.ReactNode> = {
    success: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
    ),
    error: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
    ),
    info: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    ),
    warning: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
    ),
};

// Global toast state — simple event-driven approach
type ToastListener = (toast: Toast) => void;
const listeners = new Set<ToastListener>();

export function toast(message: string, variant: ToastVariant = "info") {
    const t: Toast = { id: Date.now().toString(36), message, variant };
    listeners.forEach((fn) => fn(t));
}

toast.success = (msg: string) => toast(msg, "success");
toast.error = (msg: string) => toast(msg, "error");
toast.info = (msg: string) => toast(msg, "info");
toast.warning = (msg: string) => toast(msg, "warning");

export function ToastProvider() {
    const [toasts, setToasts] = useState<Toast[]>([]);

    useEffect(() => {
        const handler: ToastListener = (t) => {
            setToasts((prev) => [...prev, t]);
            setTimeout(() => {
                setToasts((prev) => prev.filter((x) => x.id !== t.id));
            }, 4000);
        };
        listeners.add(handler);
        return () => { listeners.delete(handler); };
    }, []);

    if (toasts.length === 0) return null;

    return (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80">
            {toasts.map((t) => (
                <div
                    key={t.id}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl animate-in slide-in-from-right-5 fade-in duration-300 ${VARIANT_STYLES[t.variant]}`}
                >
                    <span className="flex-shrink-0">{VARIANT_ICONS[t.variant]}</span>
                    <p className="text-sm font-medium flex-1">{t.message}</p>
                    <button
                        onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                        className="flex-shrink-0 opacity-60 hover:opacity-100 transition-opacity"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            ))}
        </div>
    );
}
