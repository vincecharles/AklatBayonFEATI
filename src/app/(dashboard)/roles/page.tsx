"use client";

import { useState } from "react";
import { trpc } from "@/trpc/client";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

function RolePermissionEditor({
    roleId,
    roleName,
    roleDescription,
    permissions,
}: {
    roleId: string;
    roleName: string;
    roleDescription: string | null;
    permissions: { id: string; name: string; label: string; group: string }[];
}) {
    const utils = trpc.useUtils();
    const { data: assignedIds = [] } = trpc.roles.getRolePermissions.useQuery({ roleId });
    const [draftIds, setDraftIds] = useState<string[] | null>(null);

    const activeSet = new Set(draftIds ?? assignedIds);

    const saveMut = trpc.roles.setRolePermissions.useMutation({
        onSuccess: () => {
            toast.success(`Permissions saved for ${roleName}.`);
            setDraftIds(null);
            utils.roles.getRolePermissions.invalidate({ roleId });
        },
        onError: (e) => toast.error(e.message),
    });

    const togglePerm = (pid: string) => {
        const next = new Set(activeSet);
        if (next.has(pid)) next.delete(pid);
        else next.add(pid);
        setDraftIds(Array.from(next));
    };

    const groups = Array.from(new Set(permissions.map((p) => p.group)));

    return (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                <div>
                    <h2 className="text-lg font-bold text-white">{roleName}</h2>
                    <p className="text-xs text-slate-400">{roleDescription}</p>
                </div>
                <Button
                    onClick={() => saveMut.mutate({ roleId, permissionIds: Array.from(activeSet) })}
                    disabled={draftIds === null}
                    loading={saveMut.isPending}
                >
                    Save Role Permissions
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groups.map((grp) => (
                    <div key={grp} className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">{grp}</h3>
                        {permissions
                            .filter((p) => p.group === grp)
                            .map((perm) => (
                                <label key={perm.id} className="flex items-start gap-2.5 cursor-pointer text-sm">
                                    <input
                                        type="checkbox"
                                        checked={activeSet.has(perm.id)}
                                        onChange={() => togglePerm(perm.id)}
                                        className="mt-1 rounded border-slate-600"
                                    />
                                    <span className="text-slate-200">{perm.label}</span>
                                </label>
                            ))}
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function RolesPage() {
    const { data: roles = [] } = trpc.roles.list.useQuery();
    const { data: permissions = [] } = trpc.roles.listPermissions.useQuery();
    const [selectedRoleId, setSelectedRoleId] = useState("r2");

    const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">Roles &amp; Access Control (RBAC)</h1>
                <p className="text-sm text-slate-400">
                    Configure granular permission assignments across FEATI University Library roles.
                </p>
            </div>

            <div className="flex flex-wrap gap-2">
                {roles.map((role) => (
                    <button
                        key={role.id}
                        onClick={() => setSelectedRoleId(role.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            selectedRole?.id === role.id
                                ? "bg-[#7c3aed] text-white badge-keep-white"
                                : "bg-[var(--ab-surface)] text-[var(--ab-on-surface-dim)] border border-[var(--ab-outline)] hover:border-[#7c3aed] hover:text-[#7c3aed]"
                        }`}
                    >
                        {role.name}
                    </button>
                ))}
            </div>

            {selectedRole && (
                <RolePermissionEditor
                    key={selectedRole.id}
                    roleId={selectedRole.id}
                    roleName={selectedRole.name}
                    roleDescription={selectedRole.description}
                    permissions={permissions}
                />
            )}
        </div>
    );
}
