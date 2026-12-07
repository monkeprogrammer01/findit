import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { describeError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { CLAIM_STATUS_LABEL, formatClaimDate, type ClaimStatus } from "../claims/api";
import { SearchIcon } from "../components/icons";
import { listDeskClaims, PAGE_SIZE, type ClaimSummary } from "../desk/api";

const STATUSES: ClaimStatus[] = ["pending", "approved", "rejected", "returned"];

export function DeskClaimsPage() {
  const { token } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = readStatus(params.get("status"));
  const offset = readOffset(params.get("offset"));
  const [claims, setClaims] = useState<ClaimSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    listDeskClaims(token, status, offset)
      .then((result) => {
        if (!cancelled) setClaims(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setClaims(null);
        setError(describeError(err, "Не удалось загрузить заявки."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, status, offset]);

  function setQuery(nextStatus: ClaimStatus | "", nextOffset: number) {
    const query = new URLSearchParams();
    query.set("status", nextStatus || "all");
    if (nextOffset > 0) query.set("offset", String(nextOffset));
    setParams(query);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Заявки</h1>
          <p>Сначала старые. На карточке вопрос, правильный ответ и ответ студента рядом.</p>
        </div>
      </div>

      <div className="chips">
        <button
          type="button"
          className={status === "pending" ? "chip is-active" : "chip"}
          onClick={() => setQuery("pending", 0)}
        >
          Ждут решения
        </button>
        {STATUSES.filter((item) => item !== "pending").map((item) => (
          <button
            key={item}
            type="button"
            className={status === item ? "chip is-active" : "chip"}
            onClick={() => setQuery(item, 0)}
          >
            {CLAIM_STATUS_LABEL[item]}
          </button>
        ))}
        <button type="button" className={status === "" ? "chip is-active" : "chip"} onClick={() => setQuery("", 0)}>
          Все
        </button>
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
          <h2>{offset > 0 ? "Дальше заявок нет" : "Заявок нет"}</h2>
          <p>{offset > 0 ? "Вернитесь к предыдущей странице." : "В этом списке сейчас пусто."}</p>
        </div>
      ) : null}

      {!loading && !error && claims && claims.length > 0 ? (
        <div className="item-list">
          {claims.map((claim) => (
            <Link key={claim.id} className="item-row report-row" to={`/desk/claims/${claim.id}${params.toString() ? `?${params}` : ""}`}>
              <span className="item-copy">
                <span className="item-title">{claim.item.title}</span>
                <span className="item-meta">
                  Заявка {claim.id} · подана {formatClaimDate(claim.created_at)}
                </span>
              </span>
              <span className={claim.status === "approved" ? "badge badge-ok" : "badge"}>
                {CLAIM_STATUS_LABEL[claim.status]}
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      {!loading && !error && claims && (offset > 0 || claims.length === PAGE_SIZE) ? (
        <div className="pager">
          <button type="button" className="btn btn-secondary" disabled={offset === 0} onClick={() => setQuery(status, Math.max(offset - PAGE_SIZE, 0))}>
            Назад
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!claims || claims.length < PAGE_SIZE}
            onClick={() => setQuery(status, offset + PAGE_SIZE)}
          >
            Дальше
          </button>
        </div>
      ) : null}
    </>
  );
}

function readStatus(value: string | null): ClaimStatus | "" {
  if (value === "all") return "";
  if (value === null || value === "pending") return "pending";
  return STATUSES.includes(value as ClaimStatus) ? (value as ClaimStatus) : "pending";
}

function readOffset(value: string | null): number {
  const offset = Number(value ?? "0");
  return Number.isInteger(offset) && offset > 0 ? offset : 0;
}
