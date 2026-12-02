import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { TRPCReactProvider } from "@/trpc/provider";
import { ToastProvider } from "@/components/ui/toast";

const inter = Inter({
    subsets: ["latin"],
    weight: ["300", "400", "500", "600", "700", "800", "900"],
    variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    variable: "--font-mono",
});

export const metadata: Metadata = {
    title: {
        template: "%s - AklatBayon",
        default: "AklatBayon | FEATI University Library",
    },
    description:
        "FEATI University Library digital library management system for cataloging, circulation, RFID attendance, inventory, and consortium metadata harvesting.",
    icons: {
        icon: "/images/logo.png",
    },
};

const themeInitScript = `(function(){try{var t=localStorage.getItem('aklatbayon_theme');if(t==='dark')document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                {/* eslint-disable-next-line @next/next/no-page-custom-font */}
                <link
                    rel="stylesheet"
                    href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
                />
                <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
            </head>
            <body
                suppressHydrationWarning
                className={`${inter.variable} ${jetbrainsMono.variable} font-sans min-h-screen antialiased ab-body-themed`}
            >
                <SessionProvider>
                    <TRPCReactProvider>
                        {children}
                        <ToastProvider />
                    </TRPCReactProvider>
                </SessionProvider>
            </body>
        </html>
    );
}
