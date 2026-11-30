import { ApiError, api } from "../api/client";
import type { FoundItem } from "../catalog/api";
import type { Category, Location } from "../catalog/labels";

export type ReportStatus = "open" | "matched" | "closed";

export type LostReport = {
  id: number;
  title: string;
  category: Category;
  lost_date: string;
  location: Location;
  color: string | null;
  serial_number: string | null;
  description: string | null;
  status: ReportStatus;
  author_id: number;
  created_at: string;
};

export type Match = {
  score: number;
  found_item: FoundItem;
};

export type ReportInput = {
  title: string;
  category: Category;
  lost_date: string;
  location: Location;
  color: string | null;
  serial_number: string | null;
  description: string | null;
  status?: "open" | "closed";
};

export const PAGE_SIZE = 20;

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Открыт",
  matched: "Есть совпадения",
  closed: "Закрыт",
};

export function loadMyReports(token: string, offset: number): Promise<LostReport[]> {
  return api<LostReport[]>(`/lost-reports/me?limit=${PAGE_SIZE}&offset=${offset}`, { token });
}

export function loadReport(token: string, id: number): Promise<LostReport> {
  return api<LostReport>(`/lost-reports/${id}`, { token });
}

export function loadMatches(token: string, id: number): Promise<Match[]> {
  return api<Match[]>(`/lost-reports/${id}/matches`, { token });
}

export function createReport(token: string, body: ReportInput): Promise<LostReport> {
  return api<LostReport>("/lost-reports", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export function updateReport(token: string, id: number, body: Partial<ReportInput>): Promise<LostReport> {
  return api<LostReport>(`/lost-reports/${id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(body),
  });
}

export function lostError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback;
  if (err.status === 404) return "Такого отчёта нет.";
  if (err.status === 403) return "Этот отчёт вам недоступен.";
  if (err.status === 422) {
    return "Проверьте поля: название, категория, дата и место. Дата не позже сегодняшнего дня.";
  }
  if (err.status === 0 || err.status >= 500) return "API не отвечает. Запустите бэкенд на порту 8000.";
  return fallback;
}

export function formatScore(score: number): string {
  return `${Math.round(score * 100)}%`;
}
