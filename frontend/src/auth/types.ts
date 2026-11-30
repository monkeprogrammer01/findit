export type Role = "student" | "desk_admin" | "sys_admin";

export type Me = {
  id: number;
  campus_id: string;
  role: Role;
  email: string | null;
};

export const ROLE_LABEL: Record<Role, string> = {
  student: "Студент",
  desk_admin: "Стойка",
  sys_admin: "Администратор",
};

export function homePath(role: Role): string {
  if (role === "desk_admin") return "/desk/claims";
  if (role === "sys_admin") return "/admin";
  return "/";
}
