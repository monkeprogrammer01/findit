import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import {
  draftError,
  emptyDraft,
  LostReportForm,
  type ReportDraft,
} from "../components/LostReportForm";
import { createReport, lostError, type ReportInput } from "../lost/api";
import type { Category, Location } from "../catalog/labels";

export function LostNewPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<ReportDraft>(emptyDraft);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problem = draftError(draft);
    if (problem) {
      setError(problem);
      return;
    }
    if (!token) return;
    setPending(true);
    setError(null);
    try {
      const report = await createReport(token, toInput(draft));
      navigate(`/lost/${report.id}`, { replace: true });
    } catch (err) {
      setError(lostError(err, "Не удалось сохранить отчёт."));
      setPending(false);
    }
  }

  return (
    <>
      <Link className="back-link" to="/lost">
        К моим потерям
      </Link>
      <div className="page-header">
        <div>
          <h1>Новый отчёт</h1>
          <p>Опишите потерянную вещь. Похожие находки появятся сразу после сохранения.</p>
        </div>
      </div>
      <LostReportForm
        draft={draft}
        showStatus={false}
        pending={pending}
        error={error}
        submitLabel="Сохранить отчёт"
        onChange={(next) => {
          setDraft(next);
          setError(null);
        }}
        onSubmit={onSubmit}
      />
    </>
  );
}

function toInput(draft: ReportDraft): ReportInput {
  return {
    title: draft.title.trim(),
    category: draft.category as Category,
    location: draft.location as Location,
    lost_date: draft.lost_date,
    color: draft.color.trim() || null,
    serial_number: draft.serial_number.trim() || null,
    description: draft.description.trim() || null,
  };
}
