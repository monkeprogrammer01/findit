import { useState } from "react";
import { describeError } from "../api/client";
import { handOver, METHOD_LABEL, type ClaimDetail, type VerificationMethod } from "../desk/api";

export function HandoverForm({
  token,
  claim,
  onDone,
}: {
  token: string;
  claim: ClaimDetail;
  onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [method, setMethod] = useState<VerificationMethod>("student_id_in_person");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const recipient = name.trim();
    const card = studentId.trim();
    if (recipient.length < 2) {
      setError("Введите имя получателя.");
      return;
    }
    if (!card) {
      setError("Введите номер студенческого.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await handOver(token, claim.id, {
        recipient_name: recipient,
        recipient_student_id: card,
        verification_method: method,
      });
      onDone();
    } catch (err) {
      setError(describeError(err, "Не удалось записать выдачу."));
      setPending(false);
    }
  }

  return (
    <form className="handover-form" onSubmit={onSubmit}>
      <p className="claim-lede">Автор заявки: {claim.claimant_campus_id}. Номер на билете должен совпасть.</p>
      <label className="field">
        Имя получателя
        <input value={name} maxLength={200} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field">
        Номер студенческого
        <input value={studentId} maxLength={50} onChange={(event) => setStudentId(event.target.value)} />
      </label>
      <label className="field">
        Как проверили
        <select value={method} onChange={(event) => setMethod(event.target.value as VerificationMethod)}>
          {(Object.keys(METHOD_LABEL) as VerificationMethod[]).map((item) => (
            <option key={item} value={item}>
              {METHOD_LABEL[item]}
            </option>
          ))}
        </select>
      </label>
      {error ? (
        <p className="alert-error" role="alert">
          {error}
        </p>
      ) : null}
      <div>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Записываем…" : "Выдать вещь"}
        </button>
      </div>
    </form>
  );
}
