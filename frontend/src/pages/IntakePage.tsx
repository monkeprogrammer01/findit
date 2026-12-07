import { useState } from "react";
import { describeError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  LOCATIONS,
  LOCATION_LABEL,
  type Category,
  type Location,
} from "../catalog/labels";
import { ItemPhoto } from "../components/ItemPhoto";
import { createFoundItem, uploadPhoto, type FoundItemAdmin } from "../desk/api";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

type QuestionDraft = { question: string; answer: string };

type Draft = {
  title: string;
  category: string;
  location: string;
  found_date: string;
  color: string;
  serial_number: string;
  description: string;
  storage_desk: string;
  storage_cell: string;
  questions: QuestionDraft[];
};

function emptyDraft(): Draft {
  return {
    title: "",
    category: "",
    location: "",
    found_date: "",
    color: "",
    serial_number: "",
    description: "",
    storage_desk: "",
    storage_cell: "",
    questions: [{ question: "", answer: "" }],
  };
}

function todayInput(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function draftError(draft: Draft, files: File[]): string | null {
  if (!draft.title.trim()) return "Введите название.";
  if (draft.title.trim().length > 200) return "Название не длиннее 200 символов.";
  if (!draft.category) return "Выберите категорию.";
  if (!draft.location) return "Выберите место.";
  if (!draft.found_date) return "Укажите дату находки.";
  if (draft.found_date > todayInput()) return "Дата находки не может быть в будущем.";
  if (!draft.storage_desk.trim()) return "Укажите стойку.";
  if (!draft.storage_cell.trim()) return "Укажите ячейку.";
  if (draft.questions.length < 1 || draft.questions.length > 5) return "Нужно от 1 до 5 вопросов.";
  if (draft.questions.some((item) => item.question.trim().length < 3)) return "Вопрос не короче 3 символов.";
  if (draft.questions.some((item) => item.answer.trim().length < 1)) return "У каждого вопроса нужен ответ.";
  if (files.length > 5) return "Не больше 5 фото.";
  if (files.some((file) => !PHOTO_TYPES.includes(file.type))) return "Фото только JPEG, PNG или WebP.";
  if (files.some((file) => file.size > MAX_PHOTO_BYTES)) return "Каждое фото не больше 5 МБ.";
  return null;
}

export function IntakePage() {
  const { token } = useAuth();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [files, setFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<FoundItemAdmin | null>(null);

  function setQuestion(index: number, key: keyof QuestionDraft, value: string) {
    setDraft((current) => ({
      ...current,
      questions: current.questions.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problem = draftError(draft, files);
    if (problem) {
      setError(problem);
      return;
    }
    if (!token) return;
    setPending(true);
    setError(null);
    try {
      const item = await createFoundItem(token, {
        title: draft.title.trim(),
        category: draft.category as Category,
        location: draft.location as Location,
        found_date: draft.found_date,
        color: draft.color.trim() || null,
        serial_number: draft.serial_number.trim() || null,
        description: draft.description.trim() || null,
        storage_desk: draft.storage_desk.trim(),
        storage_cell: draft.storage_cell.trim(),
        questions: draft.questions.map((item) => ({
          question: item.question.trim(),
          answer: item.answer.trim(),
        })),
      });
      const urls = [...item.photo_urls];
      for (const file of files) {
        const photo = await uploadPhoto(token, item.id, file);
        urls.push(photo.url);
      }
      setCreated({ ...item, photo_urls: urls });
    } catch (err) {
      setError(describeError(err, "Не удалось принять вещь."));
    } finally {
      setPending(false);
    }
  }

  if (created) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1>Вещь принята</h1>
            <p>
              {created.title}. Стойка {created.storage_desk}, ячейка {created.storage_cell}.
            </p>
          </div>
        </div>
        <p className="alert-ok">Карточка сохранена. Секретные ответы видит только стойка.</p>
        {created.photo_urls.length > 0 ? (
          <div className="photo-strip">
            {created.photo_urls.map((url) => (
              <ItemPhoto key={url} className="strip-photo" url={url} alt="" />
            ))}
          </div>
        ) : null}
        <button
          type="button"
          className="btn btn-secondary form-cancel"
          onClick={() => {
            setCreated(null);
            setDraft(emptyDraft());
            setFiles([]);
            setError(null);
          }}
        >
          Принять ещё одну
        </button>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Принять вещь</h1>
          <p>Карточка, ячейка, от 1 до 5 секретных вопросов и до 5 фото.</p>
        </div>
      </div>
      <form className="report-form" onSubmit={onSubmit}>
        <label className="field form-span">
          Название
          <input value={draft.title} maxLength={200} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </label>
        <label className="field">
          Категория
          <select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>
            <option value="">Выберите</option>
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {CATEGORY_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Место
          <select value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })}>
            <option value="">Выберите</option>
            {LOCATIONS.map((item) => (
              <option key={item} value={item}>
                {LOCATION_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Дата находки
          <input
            type="date"
            max={todayInput()}
            value={draft.found_date}
            onChange={(event) => setDraft({ ...draft, found_date: event.target.value })}
          />
        </label>
        <label className="field">
          Цвет
          <input value={draft.color} maxLength={50} onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
        </label>
        <label className="field">
          Стойка
          <input value={draft.storage_desk} maxLength={50} onChange={(event) => setDraft({ ...draft, storage_desk: event.target.value })} />
        </label>
        <label className="field">
          Ячейка
          <input value={draft.storage_cell} maxLength={50} onChange={(event) => setDraft({ ...draft, storage_cell: event.target.value })} />
        </label>
        <label className="field">
          Серийный номер
          <input
            value={draft.serial_number}
            maxLength={100}
            onChange={(event) => setDraft({ ...draft, serial_number: event.target.value })}
          />
        </label>
        <label className="field form-span">
          Описание
          <textarea
            rows={3}
            maxLength={2000}
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </label>
        {draft.questions.map((item, index) => (
          <div className="form-span question-pair" key={index}>
            <label className="field">
              Вопрос {index + 1}
              <input value={item.question} maxLength={500} onChange={(event) => setQuestion(index, "question", event.target.value)} />
            </label>
            <label className="field">
              Правильный ответ
              <input value={item.answer} maxLength={500} onChange={(event) => setQuestion(index, "answer", event.target.value)} />
            </label>
            {draft.questions.length > 1 ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  setDraft({ ...draft, questions: draft.questions.filter((_, itemIndex) => itemIndex !== index) })
                }
              >
                Убрать
              </button>
            ) : null}
          </div>
        ))}
        {draft.questions.length < 5 ? (
          <div className="form-span">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDraft({ ...draft, questions: [...draft.questions, { question: "", answer: "" }] })}
            >
              Ещё вопрос
            </button>
          </div>
        ) : null}
        <label className="field form-span">
          Фото
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => setFiles([...(event.target.files ?? [])])}
          />
        </label>
        {error ? (
          <p className="alert-error form-span" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-span">
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Сохраняем…" : "Принять вещь"}
          </button>
        </div>
      </form>
    </>
  );
}
