"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

export default function SettingsPage() {
    const utils = trpc.useUtils();
    const { data: settings = [], isLoading } = trpc.settings.list.useQuery();
    const [edits, setEdits] = useState<Record<string, string>>({});

    const saveBulkMut = trpc.settings.setBulk.useMutation({
        onSuccess: () => {
            toast.success("Borrowing policy settings updated.");
            setEdits({});
            utils.settings.list.invalidate();
        },
        onError: (e) => toast.error(e.message),
    });

    if (isLoading) {
        return <p className="text-slate-400 p-6">Loading policy settings...</p>;
    }

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        const updates = Object.entries(edits).map(([key, value]) => ({ key, value }));
        if (updates.length === 0) return;
        saveBulkMut.mutate(updates);
    };

    return (
        <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Borrowing Policies &amp; System Settings</h1>
                    <p className="text-sm text-slate-400">
                        Configure loan durations, maximum borrowed books, renewal caps, and daily overdue fine rates per role.
                    </p>
                </div>
                <Button type="submit" disabled={Object.keys(edits).length === 0} loading={saveBulkMut.isPending}>
                    Save Changes
                </Button>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {settings.map((s) => (
                    <Input
                        key={s.id}
                        label={s.label || s.key}
                        hint={s.key}
                        value={edits[s.key] ?? s.value}
                        onChange={(e) => setEdits({ ...edits, [s.key]: e.target.value })}
                    />
                ))}
            </div>
        </form>
    );
}
