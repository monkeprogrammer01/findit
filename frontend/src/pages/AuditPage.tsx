import { useEffect, useState } from "react";
import { describeError } from "../api/client";
import { ACTION_LABEL, loadAudit, PAGE_SIZE, type AuditEntry } from "../admin/api";
import { useAuth } from "../auth/AuthProvider";
import { formatClaimDate } from "../claims/api";
import { SearchIcon } from "../components/icons";

type Query = { action: string; userId: string; dateFrom: string; dateTo: string; offset: number };

const EMPTY: Query = { action: "", userId: "", dateFrom: "", dateTo: "", offset: 0 };

export function AuditPage() {
  const { token } = useAuth();
  const [form, setForm] = useState<Query>(EMPTY);
  const [applied, setApplied] = useState<Query>(EMPTY);
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadAudit(token, applied)
      .then((result) => {
        if (!cancelled) setRows(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRows(null);
        setError(describeError(err, "Не удалось загрузить журнал."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, applied]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Журнал</h1>
          <p>Смена ролей, срок хранения, выдача, отказы в доступе и новые отчёты о потере.</p>
        </div>
      </div>
      <form
        className="filters"
        onSubmit={(event) => {
          event.preventDefault();
          if (form.dateFrom && form.dateTo && form.dateFrom > form.dateTo) {
            setError("Дата начала позже даты конца.");
            return;
          }
          setError(null);
          setApplied({ ...form, userId: form.userId.trim(), offset: 0 });
        }}
      >
        <label className="field">
          Действие
          <input value={form.action} placeholder="handover" onChange={(event) => setForm({ ...form, action: event.target.value })} />
        </label>
        <label className="field">
          ID пользователя
          <input value={form.userId} inputMode="numeric" onChange={(event) => setForm({ ...form, userId: event.target.value })} />
        </label>
        <label className="field">
          С
          <input type="date" value={form.dateFrom} onChange={(event) => setForm({ ...form, dateFrom: event.target.value })} />
        </label>
        <label className="field">
          По
          <input type="date" value={form.dateTo} onChange={(event) => setForm({ ...form, dateTo: event.target.value })} />
        </label>
        <div className="filter-submit">
          <button className="btn btn-primary" type="submit">
            Найти
          </button>
        </div>
      </form>
      {loading ? <p className="status-line">Загружаем журнал.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && rows && rows.length === 0 ? (
        <div className="empty">
          <span className="empty-icon">
            <SearchIcon size={22} />
          </span>
          <h2>Записей нет</h2>
          <p>Измените фильтр или дождитесь новых событий.</p>
        </div>
      ) : null}
      {!loading && rows && rows.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Когда</th>
                <th>Действие</th>
                <th>Кто</th>
                <th>Подробности</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{formatClaimDate(row.created_at)}</td>
                  <td>{ACTION_LABEL[row.action] ?? row.action}</td>
                  <td>{row.user_id ?? "—"}</td>
                  <td>{row.details ?? row.path ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {!loading && rows && (applied.offset > 0 || rows.length === PAGE_SIZE) ? (
        <div className="pager">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={applied.offset === 0}
            onClick={() => setApplied({ ...applied, offset: Math.max(applied.offset - PAGE_SIZE, 0) })}
          >
            Назад
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={rows.length < PAGE_SIZE}
            onClick={() => setApplied({ ...applied, offset: applied.offset + PAGE_SIZE })}
          >
            Дальше
          </button>
        </div>
      ) : null}
    </>
  );
}
