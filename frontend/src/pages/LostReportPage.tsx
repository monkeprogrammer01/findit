import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { CATEGORY_LABEL, formatFoundDate, LOCATION_LABEL, type Category, type Location } from "../catalog/labels";
import { ItemPhoto } from "../components/ItemPhoto";
import { SearchIcon } from "../components/icons";
import {
  draftError,
  LostReportForm,
  type ReportDraft,
} from "../components/LostReportForm";
import {
  formatScore,
  loadMatches,
  loadReport,
  lostError,
  REPORT_STATUS_LABEL,
  updateReport,
  type LostReport,
  type Match,
  type ReportInput,
} from "../lost/api";

export function LostReportPage() {
  const { token } = useAuth();
  const { id } = useParams();
  const reportId = Number(id);
  const [report, setReport] = useState<LostReport | null>(null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [draft, setDraft] = useState<ReportDraft | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!token || !Number.isInteger(reportId) || reportId < 1) {
      setLoading(false);
      setError("Такого отчёта нет.");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([loadReport(token, reportId), loadMatches(token, reportId)])
      .then(([loaded, found]) => {
        if (cancelled) return;
        setReport(loaded);
        setMatches(found);
        setDraft(toDraft(loaded));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setReport(null);
        setMatches(null);
        setError(lostError(err, "Не удалось открыть отчёт."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, reportId]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!token || !report || !draft) return;
    const problem = draftError(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await updateReport(token, report.id, toInput(report, draft));
      const found = await loadMatches(token, report.id);
      setReport(updated);
      setMatches(found);
      setDraft(toDraft(updated));
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(lostError(err, "Не удалось сохранить отчёт."));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Link className="back-link" to="/lost">
        К моим потерям
      </Link>
      {loading ? <p className="status-line">Загружаем отчёт.</p> : null}
      {error && !editing ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {report && draft ? (
        <>
          <div className="page-header">
            <div>
              <h1>{editing ? "Изменить отчёт" : report.title}</h1>
              {editing ? null : (
                <p>
                  {CATEGORY_LABEL[report.category]} · {LOCATION_LABEL[report.location]} ·{" "}
                  {formatFoundDate(report.lost_date)}
                </p>
              )}
            </div>
            {editing ? null : (
              <span className={report.status === "matched" ? "badge badge-score" : "badge"}>
                {REPORT_STATUS_LABEL[report.status]}
              </span>
            )}
          </div>

          {saved && !editing ? <p className="alert-ok">Изменения сохранены.</p> : null}

          {editing ? (
            <>
              <LostReportForm
                draft={draft}
                showStatus
                pending={pending}
                error={error}
                submitLabel="Сохранить"
                onChange={(next) => {
                  setDraft(next);
                  setError(null);
                }}
                onSubmit={onSubmit}
              />
              <button
                type="button"
                className="btn btn-secondary form-cancel"
                onClick={() => {
                  setDraft(toDraft(report));
                  setEditing(false);
                  setError(null);
                }}
              >
                Отмена
              </button>
            </>
          ) : (
            <ReportFacts
              report={report}
              onEdit={() => {
                setSaved(false);
                setEditing(true);
              }}
            />
          )}

          <h2 className="section-title">Похожие вещи</h2>
          {matches && matches.length === 0 ? (
            <div className="empty">
              <span className="empty-icon">
                <SearchIcon size={22} />
              </span>
              <h2>Похожих вещей пока нет</h2>
              <p>Если на стойке появится подходящая находка, она попадёт в этот список с баллом.</p>
            </div>
          ) : null}
          {matches && matches.length > 0 ? (
            <div className="item-list">
              {matches.map((match) => (
                <Link key={match.found_item.id} className="item-row" to={`/items/${match.found_item.id}`}>
                  <ItemPhoto className="thumb" url={match.found_item.photo_urls[0]} alt="" />
                  <span className="item-copy">
                    <span className="item-title">{match.found_item.title}</span>
                    <span className="item-meta">
                      {CATEGORY_LABEL[match.found_item.category]} · {LOCATION_LABEL[match.found_item.location]} ·{" "}
                      {formatFoundDate(match.found_item.found_date)}
                      {match.found_item.color ? ` · ${match.found_item.color}` : ""}
                    </span>
                  </span>
                  <span className="badge badge-score">{formatScore(match.score)}</span>
                </Link>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function ReportFacts({ report, onEdit }: { report: LostReport; onEdit: () => void }) {
  return (
    <>
      <dl className="facts">
        {report.color ? (
          <>
            <dt>Цвет</dt>
            <dd>{report.color}</dd>
          </>
        ) : null}
        {report.serial_number ? (
          <>
            <dt>Серийный номер</dt>
            <dd>{report.serial_number}</dd>
          </>
        ) : null}
        {report.description ? (
          <>
            <dt>Описание</dt>
            <dd>{report.description}</dd>
          </>
        ) : null}
      </dl>
      <button type="button" className="btn btn-secondary" onClick={onEdit}>
        Изменить
      </button>
    </>
  );
}

function toDraft(report: LostReport): ReportDraft {
  return {
    title: report.title,
    category: report.category,
    location: report.location,
    lost_date: report.lost_date,
    color: report.color ?? "",
    serial_number: report.serial_number ?? "",
    description: report.description ?? "",
    status: report.status,
  };
}

function toInput(report: LostReport, draft: ReportDraft): Partial<ReportInput> {
  const body: Partial<ReportInput> = {
    title: draft.title.trim(),
    category: draft.category as Category,
    location: draft.location as Location,
    lost_date: draft.lost_date,
    color: draft.color.trim() || null,
    serial_number: draft.serial_number.trim() || null,
    description: draft.description.trim() || null,
  };
  if ((draft.status === "open" || draft.status === "closed") && draft.status !== report.status) {
    body.status = draft.status;
  }
  return body;
}
