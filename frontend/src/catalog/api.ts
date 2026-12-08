import { api } from "../api/client";
import type { Category, FoundStatus, Location } from "./labels";

export type FoundItem = {
  id: number;
  title: string;
  category: Category;
  found_date: string;
  location: Location;
  color: string | null;
  description: string | null;
  status: FoundStatus;
  received_at: string;
  photo_urls: string[];
};

export type FoundItemPage = {
  items: FoundItem[];
  total: number;
  limit: number;
  offset: number;
};

export type CatalogQuery = {
  q: string;
  category: string;
  location: string;
  color: string;
  date_from: string;
  date_to: string;
  offset: number;
};

export function readCatalogQuery(params: URLSearchParams): CatalogQuery {
  const offset = Number(params.get("offset") ?? "0");
  return {
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    location: params.get("location") ?? "",
    color: params.get("color") ?? "",
    date_from: params.get("date_from") ?? "",
    date_to: params.get("date_to") ?? "",
    offset: Number.isInteger(offset) && offset > 0 ? offset : 0,
  };
}

export function catalogSearch(query: CatalogQuery, studentView = false): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.category) params.set("category", query.category);
  if (query.location) params.set("location", query.location);
  if (query.color) params.set("color", query.color);
  if (query.date_from) params.set("date_from", query.date_from);
  if (query.date_to) params.set("date_to", query.date_to);
  if (query.offset) params.set("offset", String(query.offset));
  if (studentView) params.set("public", "true");
  params.set("limit", "20");
  const text = params.toString();
  return text ? `/found-items?${text}` : "/found-items?limit=20";
}

export function loadCatalog(
  token: string,
  query: CatalogQuery,
  studentView = false,
): Promise<FoundItemPage> {
  return api<FoundItemPage>(catalogSearch(query, studentView), { token });
}

export function loadItem(token: string, id: number): Promise<FoundItem> {
  return api<FoundItem>(`/found-items/${id}`, { token });
}
