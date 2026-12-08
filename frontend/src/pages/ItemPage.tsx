import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { loadItem, type FoundItem } from "../catalog/api";
import { CATEGORY_LABEL, formatFoundDate, LOCATION_LABEL, STATUS_LABEL } from "../catalog/labels";
import { ClaimForm } from "../components/ClaimForm";
import { ItemPhoto } from "../components/ItemPhoto";

export function ItemPage({ desk = false }: { desk?: boolean }) {
  const { token } = useAuth();
  const { id } = useParams();
  const [params] = useSearchParams();
  const itemId = Number(id);
  const [item, setItem] = useState<FoundItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const back = `${desk ? "/desk/catalog" : "/"}${params.toString() ? `?${params}` : ""}`;

  useEffect(() => {
    if (!token || !Number.isInteger(itemId) || itemId < 1) {
      setLoading(false);
      setError("Такой вещи в каталоге нет.");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadItem(token, itemId)
      .then((result) => {
        if (!cancelled) setItem(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setItem(null);
        if (err instanceof ApiError && err.status === 404) setError("Такой вещи в каталоге нет.");
        else setError("Не удалось открыть карточку.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, itemId]);

  return (
    <>
      <Link className="back-link" to={back}>
        К каталогу
      </Link>
      {loading ? <p className="status-line">Загружаем карточку.</p> : null}
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {item && token ? <ItemCard item={item} token={token} claim={!desk} /> : null}
    </>
  );
}

function ItemCard({ item, token, claim }: { item: FoundItem; token: string; claim: boolean }) {
  const [active, setActive] = useState(0);
  const photo = item.photo_urls[active] ?? item.photo_urls[0];

  return (
    <article className="detail">
      <div className="detail-photos">
        <ItemPhoto className="hero-photo" url={photo} alt={item.title} />
        {item.photo_urls.length > 1 ? (
          <div className="photo-strip">
            {item.photo_urls.map((url, index) => (
              <button
                key={url}
                type="button"
                className={index === active ? "photo-pick is-active" : "photo-pick"}
                aria-label={`Фото ${index + 1}`}
                aria-pressed={index === active}
                onClick={() => setActive(index)}
              >
                <ItemPhoto className="strip-photo" url={url} alt="" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div>
        <div className="detail-title">
          <h1>{item.title}</h1>
          <span className={item.status === "eligible_for_disposal" ? "badge badge-warn" : "badge"}>
            {STATUS_LABEL[item.status]}
          </span>
        </div>
        <p className="item-meta">
          {CATEGORY_LABEL[item.category]} · {LOCATION_LABEL[item.location]} ·{" "}
          {formatFoundDate(item.found_date)}
          {item.color ? ` · ${item.color}` : ""}
        </p>
        {item.description ? <p className="detail-text">{item.description}</p> : null}
        {claim ? <ClaimForm token={token} itemId={item.id} status={item.status} /> : null}
      </div>
    </article>
  );
}
