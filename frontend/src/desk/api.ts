import { api } from "../api/client";
import type { Category, FoundStatus, Location } from "../catalog/labels";
import type { ClaimStatus } from "../claims/api";

export type ClaimSummary = {
  id: number;
  status: ClaimStatus;
  claimant_id: number;
  created_at: string;
  decided_at: string | null;
  item: { id: number; title: string; status: FoundStatus };
};

export type ReviewRow = {
  question_id: number;
  question: string;
  correct_answer: string;
  claimant_answer: string | null;
};

export type ClaimDetail = ClaimSummary & {
  claimant_campus_id: string;
  storage_desk: string;
  storage_cell: string;
  answers: ReviewRow[];
};

export type VerificationMethod = "student_id_in_person" | "digital_token";

export type Handover = {
  id: number;
  claim_id: number;
  item: ClaimSummary["item"];
  recipient_name: string;
  verification_method: VerificationMethod;
  issued_by_id: number;
  issued_at: string;
};

export type FoundItemDraft = {
  title: string;
  category: Category;
  found_date: string;
  location: Location;
  color: string | null;
  serial_number: string | null;
  description: string | null;
  storage_desk: string;
  storage_cell: string;
  questions: { question: string; answer: string }[];
};

export type FoundItemAdmin = {
  id: number;
  title: string;
  category: Category;
  found_date: string;
  location: Location;
  color: string | null;
  description: string | null;
  status: FoundStatus;
  serial_number: string | null;
  storage_desk: string;
  storage_cell: string;
  questions: { id: number; question: string; correct_answer: string }[];
  photo_urls: string[];
};

export const PAGE_SIZE = 20;

export const METHOD_LABEL: Record<VerificationMethod, string> = {
  student_id_in_person: "Студенческий при себе",
  digital_token: "Цифровой токен",
};

export function listDeskClaims(
  token: string,
  status: ClaimStatus | "",
  offset: number,
): Promise<ClaimSummary[]> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
  if (status) params.set("status", status);
  return api<ClaimSummary[]>(`/claims?${params}`, { token });
}

export function loadDeskClaim(token: string, id: number): Promise<ClaimDetail> {
  return api<ClaimDetail>(`/claims/${id}`, { token });
}

export function approveClaim(token: string, id: number): Promise<ClaimDetail> {
  return api<ClaimDetail>(`/claims/${id}/approve`, { method: "POST", token });
}

export function rejectClaim(token: string, id: number): Promise<ClaimDetail> {
  return api<ClaimDetail>(`/claims/${id}/reject`, { method: "POST", token });
}

export function handOver(
  token: string,
  id: number,
  body: {
    verification_method: VerificationMethod;
    recipient_name: string;
    recipient_student_id: string;
  },
): Promise<Handover> {
  return api<Handover>(`/claims/${id}/handover`, {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export function createFoundItem(token: string, body: FoundItemDraft): Promise<FoundItemAdmin> {
  return api<FoundItemAdmin>("/found-items", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export function uploadPhoto(token: string, itemId: number, file: File): Promise<{ name: string; url: string }> {
  const body = new FormData();
  body.append("file", file);
  return api(`/found-items/${itemId}/photos`, { method: "POST", token, body });
}
