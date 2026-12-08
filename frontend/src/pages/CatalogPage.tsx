import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { loadCatalog, readCatalogQuery, type FoundItemPage } from "../catalog/api";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  formatFoundDate,
  LOCATION_LABEL,
  LOCATIONS,
  STATUS_LABEL,
} from "../catalog/labels";
import { ItemPhoto } from "../components/ItemPhoto";
import { SearchIcon } from "../components/icons";

const FILTER_KEYS = ["q", "category", "location", "color", "date_from", "date_to"] as const;

export function CatalogPage({ desk = false }: { desk?: boolean }) {
  const { token } = useAuth();
  const [params, setParams] = useSearchParams();
  const query = readCatalogQuery(params);
  const [page, setPage] = useState<FoundItemPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadCatalog(token, query, desk)
      .then((result) => {
        if (!cancelled) setPage(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPage(null);
        setError(catalogError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, params, desk]);

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const key of FILTER_KEYS) {
      const value = String(data.get(key) ?? "").trim();
      if (value) next.set(key, value);
    }
    setParams(next);
  }

  function goToOffset(offset: number) {
    const next = new URLSearchParams(params);
    if (offset > 0) next.set("offset", String(offset));
    else next.delete("offset");
    setParams(next);
  }

  const filtered = FILTER_KEYS.some((key) => query[key] !== "");
  const from = page && page.total > 0 ? page.offset + 1 : 0;
  const to = page ? Math.min(page.offset + page.items.length, page.total) : 0;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>На хранении</h1>
          <p>
            {desk
              ? "Так каталог видит студент: только вещи, которые ещё можно забрать. Ячейка и секретные ответы скрыты."
              : "Вещи, которые ещё можно забрать. Место на стойке здесь не показывается."}
          </p>
        </div>
      </div>

      <form className="filters" key={params.toString()} onSubmit={applyFilters}>
        <label className="field filter-search">
          Поиск
          <input name="q" defaultValue={query.q} placeholder="рюкзак" />
        </label>
        <Select name="category" label="Категория" value={query.category} options={CATEGORIES} labels={CATEGORY_LABEL} />
        <Select name="location" label="Место" value={query.location} options={LOCATIONS} labels={LOCATION_LABEL} />
        <label className="field">
          Цвет
          <input name="color" defaultValue={query.color} placeholder="чёрный" />
        </label>
        <label className="field">
          Найдена с
          <input name="date_from" type="date" defaultValue={query.date_from} />
        </label>
        <label className="field">
          Найдена по
          <input name="date_to" type="date" defaultValue={query.date_to} />
        </label>
        <div className="filter-submit">
          <button type="submit" className="btn btn-primary">
            Найти
          </button>
        </div>
      </form>

      {loading ? <p className="status-line">Загружаем каталог.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error && page && page.items.length === 0 ? (
        <div className="empty">
          <span className="empty-icon">
            <SearchIcon size={22} />
          </span>
          <h2>{filtered ? "Ничего не нашлось" : "Каталог пуст"}</h2>
          <p>
            {filtered
              ? "Измените запрос или снимите часть фильтров."
              : "Сейчас нет вещей, которые можно забрать."}
          </p>
        </div>
      ) : null}

      {!loading && !error && page && page.items.length > 0 ? (
        <>
          <p className="status-line">
            {from}–{to} из {page.total}
          </p>
          <div className="item-list">
            {page.items.map((item) => (
              <Link
                key={item.id}
                className="item-row"
                to={`${desk ? "/desk" : ""}/items/${item.id}${params.toString() ? `?${params}` : ""}`}
              >
                <ItemPhoto className="thumb" url={item.photo_urls[0]} alt="" />
                <span className="item-copy">
                  <span className="item-title">{item.title}</span>
                  <span className="item-meta">
                    {CATEGORY_LABEL[item.category]} · {LOCATION_LABEL[item.location]} ·{" "}
                    {formatFoundDate(item.found_date)}
                    {item.color ? ` · ${item.color}` : ""}
                  </span>
                </span>
                <span className={item.status === "eligible_for_disposal" ? "badge badge-warn" : "badge"}>
                  {STATUS_LABEL[item.status]}
                </span>
              </Link>
            ))}
          </div>
          <div className="pager">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page.offset === 0}
              onClick={() => goToOffset(Math.max(page.offset - page.limit, 0))}
            >
              Назад
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={page.offset + page.items.length >= page.total}
              onClick={() => goToOffset(page.offset + page.limit)}
            >
              Дальше
            </button>
          </div>
        </>
      ) : null}
    </>
  );
}

function Select<T extends string>({
  name,
  label,
  value,
  options,
  labels,
}: {
  name: string;
  label: string;
  value: string;
  options: readonly T[];
  labels: Record<T, string>;
}) {
  return (
    <label className="field">
      {label}
      <select name={name} defaultValue={value}>
        <option value="">Все</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}

function catalogError(err: unknown): string {
  if (err instanceof ApiError && err.status === 422) {
    return "Дата начала позже даты конца.";
  }
  if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
    return "Каталог сейчас недоступен. Проверьте, что бэкенд запущен.";
  }
  return "Не удалось загрузить каталог.";
}
