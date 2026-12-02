// NextAuth type augmentation
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
    interface User {
        roleId: string;
        roleName: string;
        rfidId: string | null;
        studentId: string | null;
        facultySubtype: string | null;
        permissions: string[];
    }

    interface Session {
        user: User & {
            id: string;
            name: string;
            email: string;
        };
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        id: string;
        roleId: string;
        roleName: string;
        rfidId: string | null;
        studentId: string | null;
        facultySubtype: string | null;
        permissions: string[];
    }
}
