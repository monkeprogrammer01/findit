import { api } from "../api/client";

export type ClaimQuestion = {
  id: number;
  question: string;
};

export type ClaimStatus = "pending" | "approved" | "rejected" | "returned";

export type Pickup = {
  storage_desk: string;
  instructions: string;
};

export type MyClaim = {
  id: number;
  status: ClaimStatus;
  created_at: string;
  decided_at: string | null;
  item: { id: number; title: string; status: string };
  my_answers: Record<string, string>;
  pickup: Pickup | null;
};

export const CLAIM_STATUS_LABEL: Record<ClaimStatus, string> = {
  pending: "Ждёт решения",
  approved: "Одобрена",
  rejected: "Отклонена",
  returned: "Выдана",
};

export function formatClaimDate(value: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export type ClaimAnswer = {
  question_id: number;
  answer: string;
};

export function loadQuestions(token: string, itemId: number): Promise<ClaimQuestion[]> {
  return api<ClaimQuestion[]>(`/found-items/${itemId}/questions`, { token });
}

export function loadMyClaims(token: string): Promise<MyClaim[]> {
  return api<MyClaim[]>("/claims/me", { token });
}

export function submitClaim(
  token: string,
  itemId: number,
  answers: ClaimAnswer[],
): Promise<MyClaim> {
  return api<MyClaim>(`/found-items/${itemId}/claims`, {
    method: "POST",
    token,
    body: JSON.stringify({ answers }),
  });
}
