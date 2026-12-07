import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { describeError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { formatClaimDate } from "../claims/api";
import { HandoverForm } from "../components/HandoverForm";
import { SearchIcon } from "../components/icons";
import { listDeskClaims, loadDeskClaim, type ClaimDetail } from "../desk/api";

export function HandoverPage() {
  const { token } = useAuth();
  const [claims, setClaims] = useState<ClaimDetail[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number[]>([]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    listDeskClaims(token, "approved", 0)
      .then((list) => Promise.all(list.map((claim) => loadDeskClaim(token, claim.id))))
      .then((details) => {
        if (!cancelled) setClaims(details);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setClaims(null);
        setError(describeError(err, "Не удалось загрузить одобренные заявки."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const visible = claims?.filter((claim) => !done.includes(claim.id)) ?? [];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Выдача</h1>
          <p>Только одобренные заявки. Номер на студенческом должен совпасть с номером автора.</p>
        </div>
      </div>
      {loading ? <p className="status-line">Загружаем одобренные заявки.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && visible.length === 0 ? (
        <div className="empty">
          <span className="empty-icon">
            <SearchIcon size={22} />
          </span>
          <h2>Выдавать нечего</h2>
          <p>Сначала одобрите заявку в очереди.</p>
        </div>
      ) : null}
      {!loading && !error && token
        ? visible.map((claim) => (
            <article key={claim.id} className="claim-card handover-card">
              <div className="claim-card-head">
                <Link to={`/desk/claims/${claim.id}`}>{claim.item.title}</Link>
                <span className="badge badge-ok">Одобрена</span>
              </div>
              <p className="item-meta">
                {claim.storage_desk}, ячейка {claim.storage_cell} · подана {formatClaimDate(claim.created_at)}
              </p>
              <HandoverForm token={token} claim={claim} onDone={() => setDone((current) => [...current, claim.id])} />
            </article>
          ))
        : null}
    </>
  );
}
