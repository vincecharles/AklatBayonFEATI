import { db } from "../index";
import {
    roles,
    permissions,
    rolePermissions,
    users,
    students,
    authors,
    publishers,
    categories,
    books,
    settings,
    lccClasses,
    inventoryIncoming,
    inventoryOutgoing,
    librarySources,
    bookCopies,
    attendance,
    reservations,
} from "../schema";
import { eq, isNull, and } from "drizzle-orm";

const ROLES_DATA = [
    { id: "r1", name: "System Administrator", description: "IT staff managing system configuration, user accounts, and audit logs" },
    { id: "r2", name: "Head Librarian", description: "Licensed professional librarian overseeing cataloging, circulation, inventory, and reports" },
    { id: "r3", name: "Librarian Staff", description: "Library assistant handling front-desk circulation, reservations, and attendance" },
    { id: "r4", name: "Faculty", description: "Teaching and non-teaching university faculty members" },
    { id: "r5", name: "Student", description: "Currently enrolled FEATI University students" },
    { id: "r6", name: "Student Assistant", description: "Working student assigned to assist library counter operations" },
    { id: "r7", name: "Guest", description: "Walk-in visitors and consortium researchers with OPAC access" },
];

const PERMISSIONS_DATA = [
    { id: "p1", name: "can_manage_users", label: "Manage Users", group: "Users", description: "Create, edit, and deactivate user accounts" },
    { id: "p2", name: "can_manage_roles", label: "Manage Roles", group: "Users", description: "Manage roles and permission assignments" },
    { id: "p3", name: "can_manage_students", label: "Manage Students", group: "Students", description: "Create, edit, and delete student records" },
    { id: "p4", name: "can_add_books", label: "Add Books", group: "Catalog", description: "Add new books to the catalog" },
    { id: "p5", name: "can_edit_books", label: "Edit Books", group: "Catalog", description: "Edit existing book records" },
    { id: "p6", name: "can_delete_books", label: "Delete Books", group: "Catalog", description: "Remove books from the catalog" },
    { id: "p7", name: "can_add_categories", label: "Manage Catalog Entities", group: "Catalog", description: "Manage authors, publishers, and categories" },
    { id: "p8", name: "can_issue_books", label: "Issue Books", group: "Circulation", description: "Check out books to borrowers" },
    { id: "p9", name: "can_return_books", label: "Return Books", group: "Circulation", description: "Process book returns" },
    { id: "p10", name: "can_manage_fines", label: "Manage Fines", group: "Finance", description: "Collect, waive, or manage overdue fines" },
    { id: "p11", name: "can_view_reports", label: "View Reports", group: "Reports", description: "View circulation and library reports" },
    { id: "p12", name: "can_manage_settings", label: "Manage Settings", group: "System", description: "Modify system settings and borrowing policies" },
    { id: "p13", name: "can_manage_backups", label: "Manage Backups", group: "System", description: "Manage system data exports" },
    { id: "p14", name: "can_view_audit_logs", label: "View Audit Logs", group: "System", description: "View the system audit trail" },
    { id: "p15", name: "can_browse_catalog", label: "Browse Catalog", group: "Catalog", description: "Search and view the book catalog (OPAC)" },
    { id: "p16", name: "can_view_inventory", label: "View Inventory", group: "Inventory", description: "View and manage inventory records" },
    { id: "p17", name: "can_view_attendance", label: "View Attendance", group: "Reports", description: "View RFID attendance logs" },
    { id: "p18", name: "can_view_dashboard", label: "View Dashboard", group: "General", description: "Access the dashboard overview page" },
    { id: "p19", name: "can_view_own_profile", label: "View Own Profile", group: "General", description: "View own user profile and loan history" },
    { id: "p20", name: "can_reserve_books", label: "Reserve Books", group: "Circulation", description: "Place reservations on books" },
    { id: "p21", name: "can_renew_books", label: "Renew Books", group: "Circulation", description: "Renew borrowed books" },
    { id: "p22", name: "can_recommend_books", label: "Recommend Books", group: "Catalog", description: "Recommend books for acquisition" },
    { id: "p23", name: "can_view_own_fines", label: "View Own Fines", group: "Finance", description: "View fines assigned to own account" },
    { id: "p24", name: "can_manage_incoming", label: "Manage Incoming Inventory", group: "Inventory", description: "Create and manage incoming stock deliveries" },
    { id: "p25", name: "can_manage_outgoing", label: "Manage Outgoing Inventory", group: "Inventory", description: "Create and manage outgoing stock removals" },
];

const ROLE_PERMS: Record<string, string[]> = {
    r1: ["p1", "p2", "p12", "p13", "p14", "p15", "p18", "p19"],
    r2: ["p3", "p4", "p5", "p6", "p7", "p8", "p9", "p10", "p11", "p14", "p15", "p16", "p17", "p18", "p19", "p20", "p21", "p22", "p24", "p25"],
    r3: ["p5", "p8", "p9", "p10", "p15", "p16", "p17", "p18", "p19", "p20", "p21"],
    r4: ["p15", "p18", "p19", "p20", "p21", "p22", "p23"],
    r5: ["p15", "p18", "p19", "p20", "p21", "p23"],
    r6: ["p3", "p8", "p9", "p10", "p15", "p17", "p18", "p19", "p20", "p21", "p23"],
    r7: ["p15"],
};

const EXTRA_SETTINGS = [
    { id: "set1", key: "library_name", value: "FEATI University Library", label: "Library Name" },
    { id: "set2", key: "fine_per_day", value: "5", label: "Default Circulation Fine Per Day (PHP)" },
    { id: "set3", key: "reserve_fine_per_day", value: "10", label: "Reserve Book Fine Per Day (PHP)" },
    { id: "set10", key: "borrow_head_librarian_max_books", value: "15", label: "Head Librarian Max Books" },
    { id: "set11", key: "borrow_head_librarian_loan_days", value: "60", label: "Head Librarian Loan Days" },
    { id: "set12", key: "borrow_head_librarian_max_renewals", value: "3", label: "Head Librarian Max Renewals" },
    { id: "set13", key: "borrow_head_librarian_fine_per_day", value: "2", label: "Head Librarian Fine/Day (PHP)" },
    { id: "set20", key: "borrow_librarian_staff_max_books", value: "10", label: "Librarian Staff Max Books" },
    { id: "set21", key: "borrow_librarian_staff_loan_days", value: "30", label: "Librarian Staff Loan Days" },
    { id: "set22", key: "borrow_librarian_staff_max_renewals", value: "2", label: "Librarian Staff Max Renewals" },
    { id: "set23", key: "borrow_librarian_staff_fine_per_day", value: "3", label: "Librarian Staff Fine/Day (PHP)" },
    { id: "set30", key: "borrow_faculty_teaching_max_books", value: "10", label: "Faculty (Teaching) Max Books" },
    { id: "set31", key: "borrow_faculty_teaching_loan_days", value: "30", label: "Faculty (Teaching) Loan Days" },
    { id: "set32", key: "borrow_faculty_teaching_max_renewals", value: "2", label: "Faculty (Teaching) Max Renewals" },
    { id: "set33", key: "borrow_faculty_teaching_fine_per_day", value: "5", label: "Faculty (Teaching) Fine/Day (PHP)" },
    { id: "set40", key: "borrow_faculty_nonteaching_max_books", value: "6", label: "Faculty (Non-Teaching) Max Books" },
    { id: "set41", key: "borrow_faculty_nonteaching_loan_days", value: "14", label: "Faculty (Non-Teaching) Loan Days" },
    { id: "set42", key: "borrow_faculty_nonteaching_max_renewals", value: "1", label: "Faculty (Non-Teaching) Max Renewals" },
    { id: "set43", key: "borrow_faculty_nonteaching_fine_per_day", value: "5", label: "Faculty (Non-Teaching) Fine/Day (PHP)" },
    { id: "set50", key: "borrow_faculty_deptchair_max_books", value: "10", label: "Dept Chair/Head Max Books" },
    { id: "set51", key: "borrow_faculty_deptchair_loan_days", value: "30", label: "Dept Chair/Head Loan Days" },
    { id: "set52", key: "borrow_faculty_deptchair_max_renewals", value: "2", label: "Dept Chair/Head Max Renewals" },
    { id: "set53", key: "borrow_faculty_deptchair_fine_per_day", value: "5", label: "Dept Chair/Head Fine/Day (PHP)" },
    { id: "set60", key: "borrow_student_max_books", value: "4", label: "Student Max Books" },
    { id: "set61", key: "borrow_student_loan_days", value: "7", label: "Student Loan Days" },
    { id: "set62", key: "borrow_student_max_renewals", value: "1", label: "Student Max Renewals" },
    { id: "set63", key: "borrow_student_fine_per_day", value: "5", label: "Student Fine/Day (PHP)" },
    { id: "set70", key: "borrow_student_assistant_max_books", value: "4", label: "Student Assistant Max Books" },
    { id: "set71", key: "borrow_student_assistant_loan_days", value: "7", label: "Student Assistant Loan Days" },
    { id: "set72", key: "borrow_student_assistant_max_renewals", value: "1", label: "Student Assistant Max Renewals" },
    { id: "set73", key: "borrow_student_assistant_fine_per_day", value: "5", label: "Student Assistant Fine/Day (PHP)" },
    { id: "set80", key: "reservation_max_student", value: "2", label: "Student Max Active Reservations" },
    { id: "set81", key: "reservation_max_faculty", value: "5", label: "Faculty Max Active Reservations" },
    { id: "set82", key: "reservation_expiry_hours", value: "48", label: "Reservation Claim Window (Hours)" },
    { id: "set83", key: "fine_block_threshold", value: "100", label: "Fine Block Threshold (PHP)" },
];

const LCC_CLASSES = [
    { id: "lcc-a", letter: "A", name: "General Works", icon: "globe", subclasses: ["AC - Collections", "AE - Encyclopedias", "AG - Dictionaries", "AI - Indexes"] },
    { id: "lcc-b", letter: "B", name: "Philosophy, Psychology & Religion", icon: "brain", subclasses: ["BC - Logic", "BD - Speculative Philosophy", "BF - Psychology", "BL - Religions", "BV - Practical Theology"] },
    { id: "lcc-c", letter: "C", name: "Auxiliary Sciences of History", icon: "landmark", subclasses: ["CB - History of Civilization", "CC - Archaeology", "CD - Diplomatics", "CS - Genealogy"] },
    { id: "lcc-d", letter: "D", name: "World History", icon: "earth", subclasses: ["DA - Great Britain", "DC - France", "DD - Germany", "DS - Asia & Philippines"] },
    { id: "lcc-e", letter: "E", name: "History of the Americas", icon: "flag", subclasses: ["E11 - America (General)", "E151 - United States (General)"] },
    { id: "lcc-f", letter: "F", name: "Local History of the Americas", icon: "map-pin", subclasses: ["F1 - New England", "F106 - Middle Atlantic", "F1201 - Latin America"] },
    { id: "lcc-g", letter: "G", name: "Geography, Anthropology & Recreation", icon: "map", subclasses: ["GA - Mathematical Geography", "GB - Physical Geography", "GC - Oceanography", "GN - Anthropology"] },
    { id: "lcc-h", letter: "H", name: "Social Sciences & Business", icon: "users", subclasses: ["HA - Statistics", "HB - Economic Theory", "HD - Management & Industry", "HF - Commerce & Finance", "HM - Sociology"] },
    { id: "lcc-j", letter: "J", name: "Political Science", icon: "scale", subclasses: ["JA - Political Science (General)", "JC - Political Theory", "JF - Public Administration", "JQ - Asian Politics"] },
    { id: "lcc-k", letter: "K", name: "Law", icon: "gavel", subclasses: ["K - Law in General", "KZ - Law of Nations", "KPM - Law of the Philippines"] },
    { id: "lcc-l", letter: "L", name: "Education", icon: "graduation-cap", subclasses: ["LA - History of Education", "LB - Theory & Practice of Education", "LC - Special Aspects of Education"] },
    { id: "lcc-m", letter: "M", name: "Music", icon: "music", subclasses: ["M - Music Scores", "ML - Literature on Music", "MT - Musical Instruction"] },
    { id: "lcc-n", letter: "N", name: "Fine Arts & Architecture", icon: "palette", subclasses: ["NA - Architecture", "NB - Sculpture", "NC - Drawing & Design", "ND - Painting", "NK - Decorative Arts"] },
    { id: "lcc-p", letter: "P", name: "Language & Literature", icon: "book-open", subclasses: ["PE - English Language", "PL - Philippine Languages", "PQ - Hispanic & Filipiniana Lit", "PR - English Literature", "PS - American Literature"] },
    { id: "lcc-q", letter: "Q", name: "Science & Computer Science", icon: "flask", subclasses: ["QA - Mathematics & Computer Science", "QB - Astronomy", "QC - Physics", "QD - Chemistry", "QH - Biology"] },
    { id: "lcc-r", letter: "R", name: "Medicine", icon: "stethoscope", subclasses: ["RA - Public Health", "RB - Pathology", "RC - Internal Medicine", "RT - Nursing"] },
    { id: "lcc-s", letter: "S", name: "Agriculture", icon: "seedling", subclasses: ["S - Agriculture (General)", "SB - Plant Culture", "SD - Forestry", "SH - Aquaculture"] },
    { id: "lcc-t", letter: "T", name: "Technology & Engineering", icon: "cpu", subclasses: ["TA - Civil & General Engineering", "TK - Electrical & Electronics Engineering", "TL - Aeronautics & Motor Vehicles", "TP - Chemical Technology"] },
    { id: "lcc-u", letter: "U", name: "Military Science", icon: "shield", subclasses: ["UA - Armies", "UB - Military Administration", "UG - Military Engineering & Air Forces"] },
    { id: "lcc-v", letter: "V", name: "Naval & Maritime Science", icon: "anchor", subclasses: ["VA - Navies", "VK - Navigation & Merchant Marine", "VM - Naval Architecture & Marine Engineering"] },
    { id: "lcc-z", letter: "Z", name: "Bibliography & Library Science", icon: "bookmark", subclasses: ["Z4 - History of Books", "Z665 - Library Science", "Z695 - Cataloging & Classification", "ZA - Information Resources"] },
];

const LIBRARY_SOURCES = [
    {
        id: "ls1",
        name: "UP Diliman University Library",
        url: "https://library.upd.edu.ph/cgi-bin/koha/oai.pl",
        protocol: "oai-pmh",
        metadataPrefix: "oai_dc",
        setSpec: null,
        institution: "University of the Philippines Diliman",
        region: "NCR",
        status: "active",
        lastHarvestCount: 0,
    },
    {
        id: "ls2",
        name: "De La Salle University Libraries",
        url: "https://animorepository.dlsu.edu.ph/cgi/oai2",
        protocol: "oai-pmh",
        metadataPrefix: "oai_dc",
        setSpec: "publication:books",
        institution: "De La Salle University (PAARL)",
        region: "NCR",
        status: "active",
        lastHarvestCount: 0,
    },
    {
        id: "ls3",
        name: "Ateneo de Manila University Rizal Library",
        url: "https://archium.ateneo.edu/do/oai/",
        protocol: "oai-pmh",
        metadataPrefix: "oai_dc",
        setSpec: null,
        institution: "Ateneo de Manila University (PAARL)",
        region: "NCR",
        status: "active",
        lastHarvestCount: 0,
    },
    {
        id: "ls4",
        name: "Mapua University Library Repository",
        url: "https://repository.mapua.edu.ph/oai/request",
        protocol: "oai-pmh",
        metadataPrefix: "oai_dc",
        setSpec: "engineering",
        institution: "Mapua University (CELPh / ILC)",
        region: "NCR",
        status: "active",
        lastHarvestCount: 0,
    },
];

async function seed() {
    console.log("Running idempotent AklatBayon seed on Neon PostgreSQL...");

    await db.insert(roles).values(ROLES_DATA).onConflictDoNothing();
    await db.insert(permissions).values(PERMISSIONS_DATA).onConflictDoNothing();

    const rpRows: { roleId: string; permissionId: string }[] = [];
    for (const [roleId, pIds] of Object.entries(ROLE_PERMS)) {
        for (const permissionId of pIds) {
            rpRows.push({ roleId, permissionId });
        }
    }
    await db.insert(rolePermissions).values(rpRows).onConflictDoNothing();

    // Baseline users/students/catalog only if fresh DB
    await db.insert(users).values([
        { id: "u1", name: "Admin User", username: "admin", password: "admin123", email: "admin@feati.edu.ph", roleId: "r1", facultySubtype: null, rfidId: "RFID-ADMIN-001", studentId: null, status: "active" },
        { id: "u2", name: "Head Librarian", username: "librarian", password: "lib123", email: "librarian@feati.edu.ph", roleId: "r2", facultySubtype: null, rfidId: "RFID-LIB-001", studentId: null, status: "active" },
        { id: "u3", name: "Faculty Member", username: "faculty1", password: "fac123", email: "faculty1@feati.edu.ph", roleId: "r4", facultySubtype: "Teaching", rfidId: "RFID-FAC-001", studentId: null, status: "active" },
        { id: "u4", name: "Student User", username: "student1", password: "stud123", email: "student1@feati.edu.ph", roleId: "r5", facultySubtype: null, rfidId: "RFID-STU-001", studentId: "s1", status: "active" },
    ]).onConflictDoNothing();

    // Ensure u4 has RFID-STU-001 if currently null
    await db
        .update(users)
        .set({ rfidId: "RFID-STU-001" })
        .where(and(eq(users.id, "u4"), isNull(users.rfidId)));

    await db.insert(students).values([
        { id: "s1", studentId: "2024-0001", name: "Carlo Mendoza", email: "carlo@feati.edu.ph", gradeLevel: "3rd Year", section: "BSIT-3A", contact: "09171234567", status: "active" },
        { id: "s2", studentId: "2024-0002", name: "Sofia Torres", email: "sofia@feati.edu.ph", gradeLevel: "2nd Year", section: "BSCS-2B", contact: "09181234567", status: "active" },
        { id: "s3", studentId: "2024-0003", name: "Miguel Bautista", email: "miguel@feati.edu.ph", gradeLevel: "4th Year", section: "BSAE-4A", contact: "09191234567", status: "active" },
    ]).onConflictDoNothing();

    await db.insert(authors).values([
        { id: "a1", name: "Jose Rizal", bio: "Philippine national hero and novelist" },
        { id: "a2", name: "Nick Joaquin", bio: "National Artist of the Philippines for Literature" },
        { id: "a3", name: "Robert C. Martin", bio: "Software engineering author and consultant" },
    ]).onConflictDoNothing();

    await db.insert(publishers).values([
        { id: "pub1", name: "Anvil Publishing", address: "Mandaluyong City, PH", contact: "(02) 8477-4752" },
        { id: "pub2", name: "Pearson Education", address: "New York, USA", contact: "+1-800-848-9500" },
        { id: "pub3", name: "O'Reilly Media", address: "Sebastopol, CA", contact: "+1-707-827-7000" },
    ]).onConflictDoNothing();

    await db.insert(categories).values([
        { id: "c1", name: "Fiction", description: "Fictional literature", parentId: null },
        { id: "c2", name: "Non-Fiction", description: "Non-fictional works", parentId: null },
        { id: "c3", name: "Science", description: "Natural and physical sciences", parentId: "c2" },
        { id: "c4", name: "Technology", description: "Engineering and information technology", parentId: "c2" },
        { id: "c5", name: "Literature", description: "Classic and Filipiniana literature", parentId: "c1" },
    ]).onConflictDoNothing();

    await db.insert(books).values([
        { id: "b1", title: "Noli Me Tangere", isbn: "978-971-27-2800-0", authorId: "a1", publisherId: "pub1", categoryId: "c5", callNumber: "PQ8897.R5 N6 1887", copies: 5, available: 4, year: 1887, status: "active" },
        { id: "b2", title: "El Filibusterismo", isbn: "978-971-27-2801-7", authorId: "a1", publisherId: "pub1", categoryId: "c5", callNumber: "PQ8897.R5 F5 1891", copies: 3, available: 3, year: 1891, status: "active" },
        { id: "b3", title: "Clean Code", isbn: "978-0-13-235088-4", authorId: "a3", publisherId: "pub2", categoryId: "c4", callNumber: "QA76.76.D47 M37 2008", copies: 2, available: 1, year: 2008, status: "active" },
    ]).onConflictDoNothing();

    await db.insert(settings).values(EXTRA_SETTINGS).onConflictDoNothing();
    await db.insert(lccClasses).values(LCC_CLASSES).onConflictDoNothing();
    await db.insert(librarySources).values(LIBRARY_SOURCES).onConflictDoNothing();

    // Generate accession copies for books if book_copies is currently empty
    const existingCopies = await db.select().from(bookCopies);
    if (existingCopies.length === 0) {
        const allBooks = await db.select().from(books);
        let accCounter = 1;
        const copyRows: (typeof bookCopies.$inferInsert)[] = [];
        for (const bk of allBooks) {
            const total = Math.max(1, bk.copies);
            const borrowedCount = Math.max(0, total - bk.available);
            for (let i = 0; i < total; i++) {
                copyRows.push({
                    id: `bc-${bk.id}-${i + 1}`,
                    bookId: bk.id,
                    accessionId: `FEATI-2026-${String(accCounter++).padStart(5, "0")}`,
                    sourceLibraryId: null,
                    sourceLibraryName: "FEATI University Library",
                    location: bk.callNumber?.startsWith("Q") || bk.callNumber?.startsWith("T")
                        ? "Engineering & IT Stacks (4F)"
                        : bk.callNumber?.startsWith("P")
                        ? "Filipiniana & Literature Section (4F)"
                        : "General Circulation Stacks (4F)",
                    condition: "good",
                    status: i < borrowedCount ? "borrowed" : "available",
                });
            }
        }
        if (copyRows.length > 0) {
            await db.insert(bookCopies).values(copyRows).onConflictDoNothing();
            console.log(`  Inserted ${copyRows.length} physical book_copies accession records.`);
        }
    }

    // Seed sample inventory deliveries/removals if empty
    const existingInc = await db.select().from(inventoryIncoming);
    if (existingInc.length === 0) {
        await db.insert(inventoryIncoming).values([
            {
                id: "inc1",
                incomingNumber: "IN-2026-0001",
                date: "2026-10-12",
                preparedBy: "u2",
                referenceNumber: "DR-2026-0418",
                purpose: "CHED Program Reference Acquisition",
                supplier: "C & E Publishing, Inc.",
                items: [
                    { bookId: "b1", title: "Noli Me Tangere", quantity: 3, unitPrice: 320, total: 960 },
                    { bookId: "b10", title: "Computer Networks", quantity: 2, unitPrice: 1450, total: 2900 },
                ],
                grandTotal: "3860.00",
                status: "completed",
            },
            {
                id: "inc2",
                incomingNumber: "IN-2026-0002",
                date: "2026-11-05",
                preparedBy: "u2",
                referenceNumber: "DON-2026-0092",
                purpose: "Alumni Book Donation",
                supplier: "FEATI Engineering Alumni Association",
                items: [
                    { bookId: "b13", title: "Engineering Mathematics", quantity: 2, unitPrice: 0, total: 0 },
                ],
                grandTotal: "0.00",
                status: "completed",
            },
        ]).onConflictDoNothing();
    }

    const existingOut = await db.select().from(inventoryOutgoing);
    if (existingOut.length === 0) {
        await db.insert(inventoryOutgoing).values([
            {
                id: "out1",
                outgoingNumber: "OUT-2026-0001",
                date: "2026-10-28",
                preparedBy: "u2",
                referenceNumber: "WD-2026-0014",
                purpose: "Weeding / Damaged Binding Repair",
                supplier: "Withdrawn Section (4F)",
                items: [
                    { bookId: "b2", title: "El Filibusterismo", quantity: 1, unitPrice: 295, total: 295 },
                ],
                grandTotal: "295.00",
                status: "completed",
            },
        ]).onConflictDoNothing();
    }

    // Seed sample reservations if empty
    const existingRes = await db.select().from(reservations);
    if (existingRes.length === 0) {
        const exp = new Date();
        exp.setHours(exp.getHours() + 48);
        await db.insert(reservations).values([
            {
                id: "res1",
                studentId: "s2",
                bookId: "b1",
                status: "active",
                expiresAt: exp,
            },
            {
                id: "res2",
                studentId: "s3",
                bookId: "b13",
                status: "available",
                notifiedAt: new Date(),
                expiresAt: exp,
            },
        ]).onConflictDoNothing();
    }

    // Seed sample RFID attendance logs if empty
    const existingAtt = await db.select().from(attendance);
    if (existingAtt.length === 0) {
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        await db.insert(attendance).values([
            { id: "att1", userId: "u4", name: "Carlo Mendoza", rfidId: "RFID-STU-001", studentId: "2024-0001", role: "Student", date: todayStr, timeIn: "08:15", timeOut: "10:40", tapTime: now },
            { id: "att2", userId: null, name: "Sofia Torres", rfidId: "RFID-STU-002", studentId: "2024-0002", role: "Student", date: todayStr, timeIn: "09:05", timeOut: "11:30", tapTime: now },
            { id: "att3", userId: "u3", name: "Faculty Member", rfidId: "RFID-FAC-001", studentId: null, role: "Faculty", date: todayStr, timeIn: "09:30", timeOut: null, tapTime: now },
            { id: "att4", userId: null, name: "Miguel Bautista", rfidId: "RFID-STU-003", studentId: "2024-0003", role: "Student", date: todayStr, timeIn: "10:12", timeOut: null, tapTime: now },
            { id: "att5", userId: "u2", name: "Head Librarian", rfidId: "RFID-LIB-001", studentId: null, role: "Head Librarian", date: todayStr, timeIn: "07:50", timeOut: null, tapTime: now },
        ]).onConflictDoNothing();
    }

    console.log("Seed complete! All 21 tables ready.");
}

seed().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
});
