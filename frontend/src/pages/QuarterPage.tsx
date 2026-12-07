import { useEffect, useState } from "react";
import { describeError } from "../api/client";
import { downloadQuarterCsv, loadQuarter, type QuarterlyReport } from "../admin/api";
import { useAuth } from "../auth/AuthProvider";
import { formatFoundDate } from "../catalog/labels";

export function QuarterPage() {
  const { token } = useAuth();
  const [year, setYear] = useState("");
  const [quarter, setQuarter] = useState("");
  const [applied, setApplied] = useState({ year: "", quarter: "" });
  const [report, setReport] = useState<QuarterlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadQuarter(token, applied.year, applied.quarter)
      .then((result) => {
        if (!cancelled) setReport(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setReport(null);
        setError(describeError(err, "Не удалось загрузить отчёт."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, applied]);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if ((year && !quarter) || (!year && quarter)) {
      setError("Год и квартал указываются вместе.");
      return;
    }
    setError(null);
    setApplied({ year: year.trim(), quarter });
  }

  async function download() {
    if (!token) return;
    setPending(true);
    setError(null);
    try {
      await downloadQuarterCsv(token, applied.year, applied.quarter);
    } catch (err) {
      setError(describeError(err, "Не удалось скачать CSV."));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Квартал</h1>
          <p>Сколько вещей найдено, возвращено и помечено к утилизации.</p>
        </div>
        <button type="button" className="btn btn-secondary" disabled={!report || pending} onClick={download}>
          {pending ? "Готовим…" : "Скачать CSV"}
        </button>
      </div>
      <form className="filters quarter-filters" onSubmit={onSubmit}>
        <label className="field">
          Год
          <input value={year} inputMode="numeric" placeholder="2026" onChange={(event) => setYear(event.target.value)} />
        </label>
        <label className="field">
          Квартал
          <select value={quarter} onChange={(event) => setQuarter(event.target.value)}>
            <option value="">Текущий</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
          </select>
        </label>
        <div className="filter-submit">
          <button className="btn btn-primary" type="submit">
            Показать
          </button>
        </div>
      </form>
      {loading ? <p className="status-line">Считаем квартал.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {report ? (
        <>
          <p className="status-line">
            {report.year}, квартал {report.quarter}: {formatFoundDate(report.period_start)} — {formatFoundDate(report.period_end)}
          </p>
          <div className="stats">
            <div className="stat">
              <b>{report.found}</b>
              <span>Найдено</span>
            </div>
            <div className="stat">
              <b>{report.returned}</b>
              <span>Возвращено</span>
            </div>
            <div className="stat">
              <b>{report.marked_for_disposal}</b>
              <span>К утилизации</span>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
