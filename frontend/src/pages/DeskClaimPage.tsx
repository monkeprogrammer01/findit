import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { describeError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { CLAIM_STATUS_LABEL, formatClaimDate } from "../claims/api";
import { HandoverForm } from "../components/HandoverForm";
import { approveClaim, loadDeskClaim, rejectClaim, type ClaimDetail } from "../desk/api";

export function DeskClaimPage() {
  const { token } = useAuth();
  const { id } = useParams();
  const [params] = useSearchParams();
  const claimId = Number(id);
  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const back = `/desk/claims${params.toString() ? `?${params}` : ""}`;

  useEffect(() => {
    if (!token || !Number.isInteger(claimId) || claimId < 1) {
      setLoading(false);
      setError("Такой заявки нет.");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadDeskClaim(token, claimId)
      .then((result) => {
        if (!cancelled) setClaim(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setClaim(null);
        setError(describeError(err, "Не удалось открыть заявку."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, claimId]);

  async function decide(action: "approve" | "reject") {
    if (!token || !claim) return;
    setPending(action);
    setError(null);
    setNotice(null);
    try {
      const updated = action === "approve" ? await approveClaim(token, claim.id) : await rejectClaim(token, claim.id);
      setClaim(updated);
      setNotice(
        action === "approve"
          ? "Заявка одобрена. Вещь зарезервирована, остальные ожидающие заявки на неё отклонены."
          : "Заявка отклонена. Вещь остаётся в каталоге.",
      );
    } catch (err) {
      setError(describeError(err, "Не удалось сохранить решение."));
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <Link className="back-link" to={back}>
        К заявкам
      </Link>
      {loading ? <p className="status-line">Загружаем заявку.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p className="alert-ok">{notice}</p> : null}
      {claim ? (
        <>
          <div className="page-header">
            <div>
              <h1>{claim.item.title}</h1>
              <p>
                Заявка {claim.id} · {claim.claimant_campus_id} · подана {formatClaimDate(claim.created_at)}
              </p>
            </div>
            <span className={claim.status === "approved" ? "badge badge-ok" : "badge"}>
              {CLAIM_STATUS_LABEL[claim.status]}
            </span>
          </div>

          <dl className="facts">
            <dt>Стойка</dt>
            <dd>{claim.storage_desk}</dd>
            <dt>Ячейка</dt>
            <dd>{claim.storage_cell}</dd>
          </dl>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Вопрос</th>
                  <th>Правильный ответ</th>
                  <th>Ответ студента</th>
                </tr>
              </thead>
              <tbody>
                {claim.answers.map((row) => {
                  const given = row.claimant_answer?.trim() ?? "";
                  const matches = given.toLowerCase() === row.correct_answer.trim().toLowerCase();
                  return (
                    <tr key={row.question_id} className={matches ? "row-match" : "row-miss"}>
                      <td>{row.question}</td>
                      <td>{row.correct_answer}</td>
                      <td>{given || "Ответа нет"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {claim.status === "pending" ? (
            <div className="decision">
              <button type="button" className="btn btn-primary" disabled={pending !== null} onClick={() => decide("approve")}>
                {pending === "approve" ? "Одобряем…" : "Одобрить"}
              </button>
              <button type="button" className="btn btn-danger" disabled={pending !== null} onClick={() => decide("reject")}>
                {pending === "reject" ? "Отклоняем…" : "Отклонить"}
              </button>
            </div>
          ) : null}

          {claim.status === "approved" && token ? (
            <>
              <h2 className="section-title">Выдача</h2>
              <HandoverForm
                token={token}
                claim={claim}
                onDone={() => {
                  setClaim({ ...claim, status: "returned" });
                  setNotice("Вещь выдана.");
                }}
              />
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
