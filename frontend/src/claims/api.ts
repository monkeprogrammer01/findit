import { api } from "../api/client";

export type ClaimQuestion = {
  id: number;
  question: string;
};

export type ClaimStatus = "pending" | "approved" | "rejected" | "returned";

export type MyClaim = {
  id: number;
  status: ClaimStatus;
  item: { id: number; title: string; status: string };
};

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
