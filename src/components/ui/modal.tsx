"use client";

import { useEffect, useRef } from "react";
import { Button } from "./button";

interface ModalProps {
    open: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
    size?: "sm" | "md" | "lg" | "xl";
}

const SIZE_MAP = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
};

export function Modal({ open, onClose, title, children, footer, size = "md" }: ModalProps) {
    const overlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const handler = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", handler);
        return () => document.removeEventListener("keydown", handler);
    }, [open, onClose]);

    useEffect(() => {
        if (open) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }
        return () => {
            document.body.style.overflow = "";
        };
    }, [open]);

    if (!open) return null;

    return (
        <div
            ref={overlayRef}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={(e) => {
                if (e.target === overlayRef.current) onClose();
            }}
        >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" />

            <div
                className={`relative ${SIZE_MAP[size]} w-full rounded-2xl shadow-2xl overflow-hidden`}
                style={{
                    background: "var(--ab-surface)",
                    border: "1px solid var(--ab-outline)",
                }}
                role="dialog"
                aria-modal="true"
                aria-labelledby="modal-title"
            >
                <div
                    className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b gap-3"
                    style={{
                        borderColor: "var(--ab-outline)",
                        background: "var(--ab-surface-low)",
                    }}
                >
                    <h2
                        id="modal-title"
                        className="text-sm sm:text-base font-bold truncate"
                        style={{ color: "var(--ab-on-surface)" }}
                    >
                        {title}
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                        style={{
                            background: "var(--ab-modal-close-bg)",
                            color: "var(--ab-on-surface-dim)",
                        }}
                    >
                        <span className="material-symbols-outlined text-lg">close</span>
                    </button>
                </div>

                <div className="px-4 sm:px-6 py-4 sm:py-5 max-h-[76vh] overflow-y-auto">{children}</div>

                {footer && (
                    <div
                        className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-t"
                        style={{ borderColor: "var(--ab-outline)" }}
                    >
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}

interface ConfirmDialogProps {
    open: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: "danger" | "primary";
    loading?: boolean;
}

export function ConfirmDialog({
    open,
    onClose,
    onConfirm,
    title,
    message,
    confirmLabel = "Confirm",
    variant = "danger",
    loading,
}: ConfirmDialogProps) {
    return (
        <Modal
            open={open}
            onClose={onClose}
            title={title}
            size="sm"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button variant={variant} onClick={onConfirm} loading={loading}>
                        {confirmLabel}
                    </Button>
                </>
            }
        >
            <p className="text-sm" style={{ color: "var(--ab-on-surface-dim)" }}>
                {message}
            </p>
        </Modal>
    );
}
