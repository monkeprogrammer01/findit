import { ApiError, api } from "../api/client";
import type { Role } from "../auth/types";

export type CampusUser = {
  id: number;
  campus_id: string;
  role: Role;
  email: string | null;
  phone: string | null;
  created_at: string;
};

export type AuditEntry = {
  id: number;
  user_id: number | null;
  action: string;
  method: string | null;
  path: string | null;
  details: string | null;
  created_at: string;
};

export type QuarterlyReport = {
  year: number;
  quarter: number;
  period_start: string;
  period_end: string;
  found: number;
  returned: number;
  marked_for_disposal: number;
};

export const PAGE_SIZE = 50;

export const ACTION_LABEL: Record<string, string> = {
  role_changed: "Смена роли",
  retention_changed: "Срок хранения",
  retention_marked: "Пометка к утилизации",
  handover: "Выдача",
  forbidden: "Отказ в доступе",
  LOST_REPORT_CREATED: "Отчёт о потере",
};

export function listUsers(
  token: string,
  query: { role: string; campusId: string; offset: number },
): Promise<CampusUser[]> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(query.offset) });
  if (query.role) params.set("role", query.role);
  if (query.campusId) params.set("campus_id", query.campusId);
  return api<CampusUser[]>(`/admin/users?${params}`, { token });
}

export function changeRole(token: string, userId: number, role: Role): Promise<CampusUser> {
  return api<CampusUser>(`/admin/users/${userId}/role`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ role }),
  });
}

export function loadRetention(token: string): Promise<{ days: number }> {
  return api<{ days: number }>("/admin/settings/retention", { token });
}

export function saveRetention(token: string, days: number): Promise<{ days: number }> {
  return api<{ days: number }>("/admin/settings/retention", {
    method: "PUT",
    token,
    body: JSON.stringify({ days }),
  });
}

export function loadAudit(
  token: string,
  query: { action: string; userId: string; dateFrom: string; dateTo: string; offset: number },
): Promise<AuditEntry[]> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(query.offset) });
  if (query.action) params.set("action", query.action);
  if (query.userId) params.set("user_id", query.userId);
  if (query.dateFrom) params.set("date_from", query.dateFrom);
  if (query.dateTo) params.set("date_to", query.dateTo);
  return api<AuditEntry[]>(`/admin/audit-log?${params}`, { token });
}

export function loadQuarter(token: string, year: string, quarter: string): Promise<QuarterlyReport> {
  const params = new URLSearchParams();
  if (year && quarter) {
    params.set("year", year);
    params.set("quarter", quarter);
  }
  const query = params.toString();
  return api<QuarterlyReport>(`/reports/quarterly${query ? `?${query}` : ""}`, { token });
}

export async function downloadQuarterCsv(token: string, year: string, quarter: string): Promise<void> {
  const params = new URLSearchParams({ format: "csv" });
  if (year && quarter) {
    params.set("year", year);
    params.set("quarter", quarter);
  }
  let response: Response;
  try {
    response = await fetch(`/api/reports/quarterly?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ApiError(0, "API unavailable");
  }
  if (!response.ok) throw new ApiError(response.status, response.statusText);
  const blob = await response.blob();
  const header = response.headers.get("Content-Disposition") ?? "";
  const match = header.match(/filename="([^"]+)"/);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = match?.[1] ?? "quarterly.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}
