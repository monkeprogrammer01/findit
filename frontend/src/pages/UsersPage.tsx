import { useEffect, useState } from "react";
import { describeError } from "../api/client";
import { changeRole, listUsers, PAGE_SIZE, type CampusUser } from "../admin/api";
import { useAuth } from "../auth/AuthProvider";
import { ROLE_LABEL, type Role } from "../auth/types";
import { formatClaimDate } from "../claims/api";
import { SearchIcon } from "../components/icons";

const ROLES: Role[] = ["student", "desk_admin", "sys_admin"];

export function UsersPage() {
  const { token, user } = useAuth();
  const [role, setRole] = useState("");
  const [campusId, setCampusId] = useState("");
  const [applied, setApplied] = useState({ role: "", campusId: "", offset: 0 });
  const [users, setUsers] = useState<CampusUser[] | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Role>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    listUsers(token, applied)
      .then((result) => {
        if (cancelled) return;
        setUsers(result);
        setDrafts(Object.fromEntries(result.map((item) => [item.id, item.role])));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setUsers(null);
        setError(describeError(err, "Не удалось загрузить пользователей."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, applied]);

  async function save(person: CampusUser) {
    if (!token) return;
    const next = drafts[person.id] ?? person.role;
    if (next === person.role) return;
    setSaving(person.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await changeRole(token, person.id, next);
      setUsers((current) => current?.map((item) => (item.id === updated.id ? updated : item)) ?? null);
      setNotice(`Роль ${updated.campus_id} теперь «${ROLE_LABEL[updated.role]}».`);
    } catch (err) {
      setError(describeError(err, "Не удалось сменить роль."));
      setDrafts((current) => ({ ...current, [person.id]: person.role }));
    } finally {
      setSaving(null);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Роли</h1>
          <p>Пользователи кампуса. Свою роль администратор не меняет.</p>
        </div>
      </div>
      <form
        className="filters quarter-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setApplied({ role, campusId: campusId.trim(), offset: 0 });
        }}
      >
        <label className="field">
          Роль
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="">Все</option>
            {ROLES.map((item) => (
              <option key={item} value={item}>
                {ROLE_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Кампус ID
          <input value={campusId} onChange={(event) => setCampusId(event.target.value)} />
        </label>
        <div className="filter-submit">
          <button className="btn btn-primary" type="submit">
            Найти
          </button>
        </div>
      </form>
      {loading ? <p className="status-line">Загружаем пользователей.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p className="alert-ok">{notice}</p> : null}
      {!loading && !error && users && users.length === 0 ? (
        <div className="empty">
          <span className="empty-icon">
            <SearchIcon size={22} />
          </span>
          <h2>Никого не нашлось</h2>
          <p>Измените роль или кампус ID.</p>
        </div>
      ) : null}
      {!loading && users && users.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Кампус ID</th>
                <th>Почта</th>
                <th>Создан</th>
                <th>Роль</th>
              </tr>
            </thead>
            <tbody>
              {users.map((person) => {
                const mine = person.id === user?.id;
                return (
                  <tr key={person.id}>
                    <td>{person.campus_id}</td>
                    <td>{person.email ?? "—"}</td>
                    <td>{formatClaimDate(person.created_at)}</td>
                    <td>
                      <div className="role-edit">
                        <select
                          value={drafts[person.id] ?? person.role}
                          disabled={mine || saving === person.id}
                          onChange={(event) =>
                            setDrafts((current) => ({ ...current, [person.id]: event.target.value as Role }))
                          }
                        >
                          {ROLES.map((item) => (
                            <option key={item} value={item}>
                              {ROLE_LABEL[item]}
                            </option>
                          ))}
                        </select>
                        {mine ? null : (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={saving === person.id || (drafts[person.id] ?? person.role) === person.role}
                            onClick={() => save(person)}
                          >
                            {saving === person.id ? "…" : "Сохранить"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      {!loading && users && (applied.offset > 0 || users.length === PAGE_SIZE) ? (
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
            disabled={users.length < PAGE_SIZE}
            onClick={() => setApplied({ ...applied, offset: applied.offset + PAGE_SIZE })}
          >
            Дальше
          </button>
        </div>
      ) : null}
    </>
  );
}
