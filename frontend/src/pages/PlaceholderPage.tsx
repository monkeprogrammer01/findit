import { LayersIcon } from "../components/icons";

export function PlaceholderPage({ title, text }: { title: string; text: string }) {
  return (
    <>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
      </div>
      <div className="empty">
        <span className="empty-icon">
          <LayersIcon size={22} />
        </span>
        <h2>Раздел в разработке</h2>
        <p>Здесь появятся данные из API. Пока готовы только вход и навигация.</p>
      </div>
    </>
  );
}
