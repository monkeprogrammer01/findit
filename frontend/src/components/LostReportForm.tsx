import type { ReportStatus } from "../lost/api";
import { REPORT_STATUS_LABEL } from "../lost/api";
import { CATEGORIES, CATEGORY_LABEL, LOCATIONS, LOCATION_LABEL } from "../catalog/labels";

export type ReportDraft = {
  title: string;
  category: string;
  location: string;
  lost_date: string;
  color: string;
  serial_number: string;
  description: string;
  status: ReportStatus;
};

export function emptyDraft(): ReportDraft {
  return {
    title: "",
    category: "",
    location: "",
    lost_date: "",
    color: "",
    serial_number: "",
    description: "",
    status: "open",
  };
}

export function todayInput(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function draftError(draft: ReportDraft): string | null {
  const title = draft.title.trim();
  if (!title) return "Введите название.";
  if (title.length > 200) return "Название не длиннее 200 символов.";
  if (!draft.category) return "Выберите категорию.";
  if (!draft.location) return "Выберите место.";
  if (!draft.lost_date) return "Укажите дату потери.";
  if (draft.lost_date > todayInput()) return "Дата потери не может быть в будущем.";
  if (draft.color.trim().length > 50) return "Цвет не длиннее 50 символов.";
  if (draft.serial_number.trim().length > 100) return "Серийный номер не длиннее 100 символов.";
  if (draft.description.trim().length > 2000) return "Описание не длиннее 2000 символов.";
  return null;
}

export function LostReportForm({
  draft,
  showStatus,
  pending,
  error,
  submitLabel,
  onChange,
  onSubmit,
}: {
  draft: ReportDraft;
  showStatus: boolean;
  pending: boolean;
  error: string | null;
  submitLabel: string;
  onChange: (draft: ReportDraft) => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  function set<K extends keyof ReportDraft>(key: K, value: ReportDraft[K]) {
    onChange({ ...draft, [key]: value });
  }

  const statuses: ReportStatus[] =
    draft.status === "matched" ? ["matched", "open", "closed"] : ["open", "closed"];

  return (
    <form className="report-form" onSubmit={onSubmit}>
      <label className="field form-span">
        Название
        <input
          name="title"
          value={draft.title}
          maxLength={200}
          onChange={(event) => set("title", event.target.value)}
        />
      </label>
      <label className="field">
        Категория
        <select
          name="category"
          value={draft.category}
          onChange={(event) => set("category", event.target.value)}
        >
          <option value="">Выберите</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABEL[category]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Место
        <select
          name="location"
          value={draft.location}
          onChange={(event) => set("location", event.target.value)}
        >
          <option value="">Выберите</option>
          {LOCATIONS.map((location) => (
            <option key={location} value={location}>
              {LOCATION_LABEL[location]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Дата потери
        <input
          name="lost_date"
          type="date"
          max={todayInput()}
          value={draft.lost_date}
          onChange={(event) => set("lost_date", event.target.value)}
        />
      </label>
      <label className="field">
        Цвет
        <input
          name="color"
          value={draft.color}
          maxLength={50}
          onChange={(event) => set("color", event.target.value)}
        />
      </label>
      <label className="field">
        Серийный номер
        <input
          name="serial_number"
          value={draft.serial_number}
          maxLength={100}
          onChange={(event) => set("serial_number", event.target.value)}
        />
      </label>
      {showStatus ? (
        <label className="field">
          Статус
          <select
            name="status"
            value={draft.status}
            onChange={(event) => set("status", event.target.value as ReportStatus)}
          >
            {statuses.map((status) => (
              <option key={status} value={status}>
                {REPORT_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="field form-span">
        Описание
        <textarea
          name="description"
          rows={4}
          maxLength={2000}
          value={draft.description}
          onChange={(event) => set("description", event.target.value)}
        />
      </label>
      {error ? (
        <p className="alert-error form-span" role="alert">
          {error}
        </p>
      ) : null}
      <div className="form-span">
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Сохраняем…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
