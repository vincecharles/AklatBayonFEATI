"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { data: session, status } = useSession();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    if (status === "loading") {
        return (
            <div
                className="min-h-screen flex items-center justify-center"
                style={{ background: "var(--ab-bg)" }}
            >
                <div className="flex flex-col items-center gap-3">
                    <div className="w-9 h-9 border-2 border-[#7c3aed] border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs font-medium" style={{ color: "var(--ab-on-surface-dim)" }}>
                        Loading AklatBayon...
                    </p>
                </div>
            </div>
        );
    }

    if (!session) {
        redirect("/");
    }

    return (
        <div className="astral-layout">
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            <Header onMobileMenuToggle={() => setMobileMenuOpen((v) => !v)} />
            <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />

            <main className="astral-main pb-12">{children}</main>
        </div>
    );
}
