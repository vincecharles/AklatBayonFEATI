import { router } from "../trpc";
import { booksRouter } from "./books";
import { usersRouter } from "./users";
import { studentsRouter } from "./students";
import { circulationRouter } from "./circulation";
import { finesRouter } from "./fines";
import { reservationsRouter } from "./reservations";
import { attendanceRouter } from "./attendance";
import { settingsRouter } from "./settings";
import { rolesRouter } from "./roles";
import { auditRouter } from "./audit";
import { dashboardRouter } from "./dashboard";
import { inventoryRouter } from "./inventory";
import { harvestRouter } from "./harvest";
import { reportsRouter } from "./reports";

export const appRouter = router({
    books: booksRouter,
    users: usersRouter,
    students: studentsRouter,
    circulation: circulationRouter,
    fines: finesRouter,
    reservations: reservationsRouter,
    attendance: attendanceRouter,
    settings: settingsRouter,
    roles: rolesRouter,
    audit: auditRouter,
    dashboard: dashboardRouter,
    inventory: inventoryRouter,
    harvest: harvestRouter,
    reports: reportsRouter,
});

export type AppRouter = typeof appRouter;
