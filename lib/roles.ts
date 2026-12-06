export type Role = "PLAYER" | "VENUE" | "ADMIN";
export const HOME: Record<Role, string> = { PLAYER: "/home", VENUE: "/venue/dashboard", ADMIN: "/admin/revenue" };
export const homeFor = (role: string) => HOME[role as Role] ?? "/";
