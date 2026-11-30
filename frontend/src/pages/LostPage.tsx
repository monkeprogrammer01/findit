import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { CATEGORY_LABEL, formatFoundDate, LOCATION_LABEL } from "../catalog/labels";
import { SearchIcon } from "../components/icons";
import {
  loadMyReports,
  lostError,
  PAGE_SIZE,
  REPORT_STATUS_LABEL,
  type LostReport,
} from "../lost/api";

export function LostPage() {
  const { token } = useAuth();
  const [params, setParams] = useSearchParams();
  const offset = readOffset(params);
  const [reports, setReports] = useState<LostReport[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadMyReports(token, offset)
      .then((result) => {
        if (!cancelled) setReports(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setReports(null);
        setError(lostError(err, "Не удалось загрузить отчёты."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, offset]);

  function goToOffset(next: number) {
    const query = new URLSearchParams(params);
    if (next > 0) query.set("offset", String(next));
    else query.delete("offset");
    setParams(query);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Мои потери</h1>
          <p>Отчёты о потерянных вещах и похожие находки на стойке. Серийный номер найденной вещи здесь не показывается.</p>
        </div>
        <Link className="btn btn-primary" to="/lost/new">
          Новый отчёт
        </Link>
      </div>

      {loading ? <p className="status-line">Загружаем отчёты.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error && reports && reports.length === 0 ? (
        <div className="empty">
          <span className="empty-icon">
            <SearchIcon size={22} />
          </span>
          <h2>{offset > 0 ? "Дальше отчётов нет" : "Отчётов пока нет"}</h2>
          <p>
            {offset > 0
              ? "Вернитесь к предыдущей странице."
              : "Сообщите, что потеряли. Если на стойке уже лежит похожая вещь, она появится в отчёте."}
          </p>
        </div>
      ) : null}

      {!loading && !error && reports && reports.length > 0 ? (
        <div className="item-list">
          {reports.map((report) => (
            <Link key={report.id} className="item-row report-row" to={`/lost/${report.id}`}>
              <span className="item-copy">
                <span className="item-title">{report.title}</span>
                <span className="item-meta">
                  {CATEGORY_LABEL[report.category]} · {LOCATION_LABEL[report.location]} ·{" "}
                  {formatFoundDate(report.lost_date)}
                  {report.color ? ` · ${report.color}` : ""}
                </span>
              </span>
              <span className={report.status === "matched" ? "badge badge-score" : "badge"}>
                {REPORT_STATUS_LABEL[report.status]}
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      {!loading && !error && reports && (offset > 0 || reports.length === PAGE_SIZE) ? (
        <div className="pager">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={offset === 0}
            onClick={() => goToOffset(Math.max(offset - PAGE_SIZE, 0))}
          >
            Назад
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!reports || reports.length < PAGE_SIZE}
            onClick={() => goToOffset(offset + PAGE_SIZE)}
          >
            Дальше
          </button>
        </div>
      ) : null}
    </>
  );
}

function readOffset(params: URLSearchParams): number {
  const offset = Number(params.get("offset") ?? "0");
  return Number.isInteger(offset) && offset > 0 ? offset : 0;
}
