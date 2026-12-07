export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Options = RequestInit & { token?: string | null };

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { token, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);
  if (token) requestHeaders.set("Authorization", `Bearer ${token}`);
  const isForm = typeof FormData !== "undefined" && rest.body instanceof FormData;
  if (rest.body && !isForm && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...rest, headers: requestHeaders });
  } catch {
    throw new ApiError(0, "API unavailable");
  }

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body: unknown = await response.json();
      if (body && typeof body === "object" && "detail" in body && typeof body.detail === "string") {
        detail = body.detail;
      }
    } catch {
      // do not change detail if there is no JSON 
    }
    throw new ApiError(response.status, detail);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function describeError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback;
  if (err.status === 0 || err.status >= 500) return "API не отвечает. Запустите бэкенд на порту 8000.";
  if (err.status === 404) return "Запись не найдена.";
  if (err.status === 403) return "Недостаточно прав.";
  if (err.status === 422) return "Проверьте поля формы.";
  if (err.message.includes("own role")) return "Свою роль менять нельзя.";
  if (err.message.includes("Student ID")) return "Номер студенческого не совпадает с автором заявки.";
  if (err.message.includes("Cannot")) return "Для этого статуса действие недоступно.";
  if (err.message.includes("JPEG") || err.message.includes("WebP")) return "Нужен файл JPEG, PNG или WebP.";
  if (err.message.includes("larger than")) return "Фото больше 5 МБ.";
  if (err.message.includes("at most")) return "У вещи уже 5 фото.";
  if (err.message.includes("storage limit")) return "Хранилище фото заполнено.";
  return fallback;
}
