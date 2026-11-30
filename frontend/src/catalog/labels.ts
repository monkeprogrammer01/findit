export const CATEGORIES = [
  "electronics",
  "documents",
  "keys",
  "wallet",
  "bag",
  "clothing",
  "other",
] as const;

export const LOCATIONS = [
  "library",
  "main_building",
  "dormitory",
  "cafeteria",
  "sports_hall",
  "parking",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Location = (typeof LOCATIONS)[number];
export type FoundStatus = "stored" | "claimed" | "returned" | "eligible_for_disposal";

export const CATEGORY_LABEL: Record<Category, string> = {
  electronics: "Электроника",
  documents: "Документы",
  keys: "Ключи",
  wallet: "Кошелёк",
  bag: "Сумка",
  clothing: "Одежда",
  other: "Другое",
};

export const LOCATION_LABEL: Record<Location, string> = {
  library: "Библиотека",
  main_building: "Главный корпус",
  dormitory: "Общежитие",
  cafeteria: "Столовая",
  sports_hall: "Спортзал",
  parking: "Парковка",
  other: "Другое",
};

export const STATUS_LABEL: Record<FoundStatus, string> = {
  stored: "На хранении",
  claimed: "Зарезервирована",
  returned: "Возвращена",
  eligible_for_disposal: "К утилизации",
};

export function formatFoundDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}
