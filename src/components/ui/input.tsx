"use client";

import { type InputHTMLAttributes, forwardRef } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    hint?: string;
    icon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
    { label, error, hint, icon, className = "", id, ...props },
    ref,
) {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
        <div className="space-y-1.5">
            {label && (
                <label
                    htmlFor={inputId}
                    className="block text-xs font-semibold"
                    style={{ color: "var(--ab-on-surface-dim)" }}
                >
                    {label}
                    {props.required && <span className="text-red-500 ml-1">*</span>}
                </label>
            )}
            <div className="relative">
                {icon && (
                    <div
                        className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none"
                        style={{ color: "var(--ab-on-surface-faint)" }}
                    >
                        {icon}
                    </div>
                )}
                <input
                    ref={ref}
                    id={inputId}
                    style={icon ? { paddingLeft: 38 } : undefined}
                    className={`astral-input h-10 ${icon ? "pl-10 pr-4" : "px-3.5"} ${
                        error ? "border-red-500" : ""
                    } disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
                    {...props}
                />
            </div>
            {error && <p className="text-xs text-red-500">{error}</p>}
            {hint && !error && (
                <p className="text-xs" style={{ color: "var(--ab-on-surface-faint)" }}>
                    {hint}
                </p>
            )}
        </div>
    );
});

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label?: string;
    error?: string;
    options: { value: string; label: string }[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
    { label, error, options, className = "", id, ...props },
    ref,
) {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
        <div className="space-y-1.5">
            {label && (
                <label
                    htmlFor={selectId}
                    className="block text-xs font-semibold"
                    style={{ color: "var(--ab-on-surface-dim)" }}
                >
                    {label}
                    {props.required && <span className="text-red-500 ml-1">*</span>}
                </label>
            )}
            <select
                ref={ref}
                id={selectId}
                className={`astral-select h-10 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
                {...props}
            >
                {options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
            </select>
            {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
    );
});

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    label?: string;
    error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
    { label, error, className = "", id, ...props },
    ref,
) {
    const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
        <div className="space-y-1.5">
            {label && (
                <label
                    htmlFor={textareaId}
                    className="block text-xs font-semibold"
                    style={{ color: "var(--ab-on-surface-dim)" }}
                >
                    {label}
                    {props.required && <span className="text-red-500 ml-1">*</span>}
                </label>
            )}
            <textarea
                ref={ref}
                id={textareaId}
                className={`astral-input py-2.5 min-h-[84px] resize-y disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
                {...props}
            />
            {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
    );
});
