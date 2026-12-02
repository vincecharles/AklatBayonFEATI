"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/data-table";
import { toast } from "@/components/ui/toast";

export default function ProfilePage() {
    const { data: session } = useSession();
    const userId = session?.user?.id ?? "";

    const { data: userRecord } = trpc.users.getById.useQuery(
        { id: userId },
        { enabled: Boolean(userId) }
    );

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const changePwMut = trpc.users.changePassword.useMutation({
        onSuccess: () => {
            toast.success("Password updated successfully.");
            setNewPassword("");
            setConfirmPassword("");
        },
        onError: (e) => toast.error(e.message),
    });

    const handlePasswordSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword.length < 6) {
            toast.error("Password must be at least 6 characters.");
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error("Passwords do not match.");
            return;
        }
        changePwMut.mutate({ id: userId, newPassword });
    };

    const permissions = session?.user?.permissions ?? [];

    return (
        <div className="space-y-6 max-w-4xl">
            <div>
                <h1 className="text-2xl font-bold text-white">My Profile</h1>
                <p className="text-sm text-slate-400">
                    Account credentials, assigned RFID card identifier, and role permissions in AklatBayon.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold text-white">Account Details</h2>
                        <StatusBadge status={userRecord?.status ?? "active"} />
                    </div>

                    <dl className="space-y-3 text-sm">
                        <div className="flex justify-between py-2 border-b border-slate-800/80">
                            <dt className="text-slate-400">Full Name</dt>
                            <dd className="font-medium text-white">{userRecord?.name ?? session?.user?.name ?? "—"}</dd>
                        </div>
                        <div className="flex justify-between py-2 border-b border-slate-800/80">
                            <dt className="text-slate-400">Username</dt>
                            <dd className="font-mono text-slate-200">@{userRecord?.username ?? "—"}</dd>
                        </div>
                        <div className="flex justify-between py-2 border-b border-slate-800/80">
                            <dt className="text-slate-400">Email</dt>
                            <dd className="text-slate-200">{userRecord?.email || session?.user?.email || "Not set"}</dd>
                        </div>
                        <div className="flex justify-between py-2 border-b border-slate-800/80">
                            <dt className="text-slate-400">Assigned Role</dt>
                            <dd className="font-semibold text-blue-400">
                                {session?.user?.roleName ?? "User"}
                                {session?.user?.facultySubtype ? ` (${session.user.facultySubtype})` : ""}
                            </dd>
                        </div>
                        <div className="flex justify-between py-2 border-b border-slate-800/80">
                            <dt className="text-slate-400">RFID Card UID</dt>
                            <dd className="font-mono text-xs bg-slate-800 px-2.5 py-1 rounded-lg text-emerald-300">
                                {userRecord?.rfidId || session?.user?.rfidId || "No RFID Assigned"}
                            </dd>
                        </div>
                        <div className="flex justify-between py-2">
                            <dt className="text-slate-400">Linked Borrower Record</dt>
                            <dd className="font-mono text-slate-300">
                                {userRecord?.studentId || session?.user?.studentId || "Staff Account"}
                            </dd>
                        </div>
                    </dl>
                </div>

                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
                    <h2 className="text-base font-semibold text-white">Change Password</h2>
                    <p className="text-xs text-slate-400">
                        Update the password used for Username &amp; Password sign-in. Your RFID card login remains active.
                    </p>
                    <form onSubmit={handlePasswordSubmit} className="space-y-4">
                        <Input
                            label="New Password"
                            type="password"
                            required
                            minLength={6}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                        />
                        <Input
                            label="Confirm New Password"
                            type="password"
                            required
                            minLength={6}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                        />
                        <Button type="submit" loading={changePwMut.isPending} disabled={!userId}>
                            Update Password
                        </Button>
                    </form>
                </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-3">
                <h2 className="text-base font-semibold text-white">
                    Active Role Permissions ({permissions.length})
                </h2>
                {permissions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                        {permissions.map((perm) => (
                            <span
                                key={perm}
                                className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-mono"
                            >
                                {perm}
                            </span>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-slate-400">
                        Standard patron self-service access (Public OPAC, Reservations, My Loans, My Fines, and Profile).
                    </p>
                )}
            </div>
        </div>
    );
}
