import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import {
  CLAIM_STATUS_LABEL,
  formatClaimDate,
  loadMyClaims,
  loadQuestions,
  type ClaimQuestion,
  type MyClaim,
} from "../claims/api";
import { ApiError } from "../api/client";
import { SearchIcon } from "../components/icons";

export function ClaimsPage() {
  const { token } = useAuth();
  const [claims, setClaims] = useState<MyClaim[] | null>(null);
  const [questions, setQuestions] = useState<Record<number, ClaimQuestion[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadMyClaims(token)
      .then(async (list) => {
        if (cancelled) return;
        setClaims(list);
        const ids = [...new Set(list.map((claim) => claim.item.id))];
        const loaded = await Promise.all(
          ids.map(async (id) => {
            try {
              return [id, await loadQuestions(token, id)] as const;
            } catch {
              return [id, []] as const;
            }
          }),
        );
        if (!cancelled) setQuestions(Object.fromEntries(loaded));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setClaims(null);
        if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
          setError("API не отвечает. Запустите бэкенд на порту 8000.");
        } else {
          setError("Не удалось загрузить заявки.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Мои заявки</h1>
          <p>Статус каждой заявки. Стойка выдачи появляется после одобрения.</p>
        </div>
      </div>

      {loading ? <p className="status-line">Загружаем заявки.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error && claims && claims.length === 0 ? (
        <div className="empty">
          <span className="empty-icon">
            <SearchIcon size={22} />
          </span>
          <h2>Заявок пока нет</h2>
          <p>Если узнали свою вещь в каталоге, откройте карточку и ответьте на вопросы.</p>
        </div>
      ) : null}

      {!loading && !error && claims && claims.length > 0 ? (
        <div className="claim-list">
          {claims.map((claim) => (
            <ClaimCard key={claim.id} claim={claim} questions={questions[claim.item.id] ?? []} />
          ))}
        </div>
      ) : null}
    </>
  );
}

function ClaimCard({ claim, questions }: { claim: MyClaim; questions: ClaimQuestion[] }) {
  const answers = questions
    .map((question) => ({
      id: question.id,
      question: question.question,
      answer: claim.my_answers[String(question.id)] ?? claim.my_answers[question.id],
    }))
    .filter((row) => row.answer);
  const badgeClass = claim.status === "approved" ? "badge badge-ok" : "badge";

  return (
    <article className="claim-card">
      <div className="claim-card-head">
        <Link to={`/items/${claim.item.id}`}>{claim.item.title}</Link>
        <span className={badgeClass}>{CLAIM_STATUS_LABEL[claim.status]}</span>
      </div>
      <p className="item-meta">Подана {formatClaimDate(claim.created_at)}</p>
      {claim.decided_at ? (
        <p className="item-meta">Решение {formatClaimDate(claim.decided_at)}</p>
      ) : null}
      {claim.status === "approved" && claim.pickup ? (
        <div className="pickup">
          <p className="pickup-desk">Стойка {claim.pickup.storage_desk}</p>
          <p>Придите со студенческим билетом. Сотрудник сверит его и выдаст вещь.</p>
        </div>
      ) : null}
      {answers.length > 0 ? (
        <ul className="answer-list">
          {answers.map((row) => (
            <li key={row.id}>
              <span className="answer-q">{row.question}</span>
              <span>{row.answer}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
