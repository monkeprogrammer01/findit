import { useEffect, useState } from "react";
import { describeError } from "../api/client";
import { loadRetention, saveRetention } from "../admin/api";
import { useAuth } from "../auth/AuthProvider";

export function RetentionPage() {
  const { token } = useAuth();
  const [days, setDays] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    loadRetention(token)
      .then((result) => {
        if (!cancelled) setDays(String(result.days));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(describeError(err, "Не удалось прочитать срок хранения."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(days);
    if (!Number.isInteger(value) || value < 1 || value > 3650) {
      setError("Срок — целое число от 1 до 3650 дней.");
      return;
    }
    if (!token) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await saveRetention(token, value);
      setDays(String(saved.days));
      setNotice(`Срок хранения теперь ${saved.days} дней.`);
    } catch (err) {
      setError(describeError(err, "Не удалось сохранить срок."));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Срок хранения</h1>
          <p>Через сколько дней вещь на хранении помечается к утилизации. Вещь с живой заявкой не помечается.</p>
        </div>
      </div>
      {loading ? <p className="status-line">Читаем настройку.</p> : null}
      <form className="report-form" onSubmit={onSubmit}>
        <label className="field">
          Дней
          <input
            inputMode="numeric"
            value={days}
            onChange={(event) => {
              setDays(event.target.value);
              setNotice(null);
            }}
          />
        </label>
        {error ? (
          <p className="alert-error form-span" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? <p className="alert-ok form-span">{notice}</p> : null}
        <div className="form-span">
          <button className="btn btn-primary" type="submit" disabled={pending || loading}>
            {pending ? "Сохраняем…" : "Сохранить"}
          </button>
        </div>
      </form>
    </>
  );
}
