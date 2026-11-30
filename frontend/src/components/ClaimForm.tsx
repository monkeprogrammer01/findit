import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import {
  loadMyClaims,
  loadQuestions,
  submitClaim,
  type ClaimQuestion,
  type MyClaim,
} from "../claims/api";
import type { FoundStatus } from "../catalog/labels";

const CLAIMABLE: FoundStatus[] = ["stored", "eligible_for_disposal"];

function blockMessage(status: FoundStatus): string | null {
  if (CLAIMABLE.includes(status)) return null;
  if (status === "claimed") return "Вещь уже зарезервирована.";
  if (status === "returned") return "Вещь уже вернули.";
  return "На эту вещь заявку подать нельзя.";
}

function existingClaimMessage(claims: MyClaim[], itemId: number): string | null {
  const mine = claims.filter((claim) => claim.item.id === itemId);
  if (mine.some((claim) => claim.status === "pending")) {
    return "Заявка на эту вещь уже отправлена и ждёт решения.";
  }
  if (mine.some((claim) => claim.status === "rejected")) {
    return "Заявку на эту вещь уже отклонили. Отправить её снова нельзя.";
  }
  return null;
}

function submitError(err: unknown): string {
  if (!(err instanceof ApiError)) return "Не удалось отправить заявку.";
  if (err.status === 0 || err.status >= 500) return "API не отвечает. Запустите бэкенд на порту 8000.";
  if (err.status === 422) return "Каждый ответ — от 1 до 500 символов.";
  if (err.message.includes("pending claim")) {
    return "Заявка на эту вещь уже отправлена и ждёт решения.";
  }
  if (err.message.includes("already rejected")) {
    return "Заявку на эту вещь уже отклонили. Отправить её снова нельзя.";
  }
  if (err.message.includes("cannot be claimed")) return "На эту вещь заявку подать нельзя.";
  if (err.message.includes("exactly once")) return "Ответьте на каждый вопрос.";
  return "Не удалось отправить заявку.";
}

export function ClaimForm({
  token,
  itemId,
  status,
}: {
  token: string;
  itemId: number;
  status: FoundStatus;
}) {
  const closed = blockMessage(status);
  const [questions, setQuestions] = useState<ClaimQuestion[]>([]);
  const [blocked, setBlocked] = useState<string | null>(closed);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(closed === null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (closed) {
      setBlocked(closed);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      loadQuestions(token, itemId),
      loadMyClaims(token).catch(() => [] as MyClaim[]),
    ])
      .then(([loaded, claims]) => {
        if (cancelled) return;
        setQuestions(loaded.map((question) => ({ id: question.id, question: question.question })));
        const already = existingClaimMessage(claims, itemId);
        if (already) setBlocked(already);
        else if (loaded.length === 0) setBlocked("Стойка ещё не добавила проверочные вопросы.");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setQuestions([]);
        if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
          setError("API не отвечает. Запустите бэкенд на порту 8000.");
        } else {
          setError("Не удалось загрузить вопросы.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, itemId, closed]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const payload = questions.map((question) => ({
      question_id: question.id,
      answer: (answers[question.id] ?? "").trim(),
    }));
    if (payload.some((row) => row.answer.length === 0)) {
      setError("Ответьте на все вопросы.");
      return;
    }
    if (payload.some((row) => row.answer.length > 500)) {
      setError("Каждый ответ — от 1 до 500 символов.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      await submitClaim(token, itemId, payload);
      setSent(true);
    } catch (err) {
      const message = submitError(err);
      if (message.includes("уже") || message.includes("нельзя")) {
        setBlocked(message);
        setError(null);
      } else {
        setError(message);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="claim">
      <h2>Это моё</h2>
      {loading ? <p className="status-line">Загружаем вопросы.</p> : null}
      {blocked ? <p className="claim-note">{blocked}</p> : null}
      {sent ? (
        <p className="alert-ok">
          Заявка отправлена. Статус появится в разделе{" "}
          <Link to="/claims">«Мои заявки»</Link>.
        </p>
      ) : null}
      {!loading && !blocked && !sent && questions.length > 0 ? (
        <form className="claim-form" onSubmit={onSubmit}>
          <p className="claim-lede">Ответьте на вопросы. По ним стойка решит, ваша ли это вещь.</p>
          {questions.map((question) => (
            <label className="field" key={question.id}>
              {question.question}
              <textarea
                name={`answer-${question.id}`}
                rows={3}
                maxLength={500}
                value={answers[question.id] ?? ""}
                onChange={(event) => {
                  setAnswers((current) => ({ ...current, [question.id]: event.target.value }));
                  setError(null);
                }}
              />
            </label>
          ))}
          {error ? (
            <p className="alert-error" role="alert">
              {error}
            </p>
          ) : null}
          <div>
            <button className="btn btn-primary" type="submit" disabled={pending}>
              {pending ? "Отправляем…" : "Отправить заявку"}
            </button>
          </div>
        </form>
      ) : null}
      {!sent && error && (blocked || questions.length === 0) ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
