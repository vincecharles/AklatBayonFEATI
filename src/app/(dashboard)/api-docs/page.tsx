const ROUTER_DOCS = [
    {
        router: "books",
        description: "Catalog CRUD, LCC classes, physical book_copies accessions, LOC copy cataloging, and AI search.",
        procedures: [
            "books.publicCatalog (query, public)",
            "books.publicMeta (query, public)",
            "books.list / getById / create / update / delete",
            "books.listCopies / addCopy",
            "books.listAuthors / createAuthor / updateAuthor / deleteAuthor",
            "books.listPublishers / createPublisher / updatePublisher / deletePublisher",
            "books.listCategories / createCategory / updateCategory / deleteCategory",
            "books.listLccClasses / searchLoc / aiDiscovery",
        ],
    },
    {
        router: "circulation",
        description: "Role-based loan checkout, returns with automatic overdue fine calculation, and renewals.",
        procedures: [
            "circulation.listAll / listActive / listByStudent",
            "circulation.previewPolicy",
            "circulation.borrow / returnBook / renew",
        ],
    },
    {
        router: "fines & reservations",
        description: "Overdue fee scanning, payment collection, waivers, and 48-hour book hold queues.",
        procedures: [
            "fines.list / create / collect / waive / processOverdue",
            "reservations.list / create / notify / fulfill / cancel / expireStale",
        ],
    },
    {
        router: "attendance, inventory & harvest",
        description: "RFID tap-in/out visitor logs, incoming/outgoing stock logistics, and OAI-PMH Dublin Core harvesting.",
        procedures: [
            "attendance.list / tapRfid / logEntry / logExit",
            "inventory.listIncoming / listOutgoing / createIncoming / createOutgoing",
            "harvest.listSources / createSource / deleteSource / runHarvest / listErrors / resolveError",
        ],
    },
    {
        router: "users, students, roles, settings, dashboard, reports & audit",
        description: "Identity management, 7-role RBAC matrix, system policy settings, analytics, and audit trail.",
        procedures: [
            "users.list / getById / create / update / changePassword / delete",
            "students.list / getById / getByStudentId / create / update / delete",
            "roles.list / listPermissions / getRolePermissions / setRolePermissions",
            "settings.list / get / set / setBulk",
            "dashboard.stats • reports.summary • audit.list",
        ],
    },
];

export default function ApiDocsPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-white">tRPC API Technical Reference</h1>
                <p className="text-sm text-slate-400">
                    End-to-end type-safe procedures exposed at <code className="text-blue-300">/api/trpc/[trpc]</code> and{" "}
                    <code className="text-blue-300">/api/auth/[...nextauth]</code>.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {ROUTER_DOCS.map((doc) => (
                    <div key={doc.router} className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-3">
                        <div>
                            <h2 className="text-base font-bold text-blue-400 font-mono">{doc.router}</h2>
                            <p className="text-xs text-slate-400 mt-1">{doc.description}</p>
                        </div>
                        <ul className="space-y-1.5 text-xs font-mono text-slate-200 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
                            {doc.procedures.map((p) => (
                                <li key={p}>• {p}</li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
    );
}
