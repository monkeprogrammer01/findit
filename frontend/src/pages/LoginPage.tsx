import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { homePath, type Role } from "../auth/types";
import { Logo } from "../components/Logo";

// Локальный SSO знает только эти три почты. Роль у каждой уже задана.
const LOCAL_ACCOUNTS: Record<string, Role> = {
  "student001@sdu.edu.kz": "student",
  "desk001@sdu.edu.kz": "desk_admin",
  "admin001@sdu.edu.kz": "sys_admin",
};

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address) {
      setError("Введите корпоративную почту.");
      return;
    }
    if (!address.includes("@")) {
      setError("Почта выглядит как 240107064@sdu.edu.kz.");
      return;
    }
    const role = LOCAL_ACCOUNTS[address];
    if (!role) {
      setError(
        "Такой почты нет. Локально доступны student001@sdu.edu.kz, desk001@sdu.edu.kz и admin001@sdu.edu.kz.",
      );
      return;
    }

    setPending(true);
    setError(null);
    try {
      const me = await login(role);
      navigate(homePath(me.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
        setError("API не отвечает. Запустите бэкенд на порту 8000.");
      } else if (err instanceof ApiError && err.status === 404) {
        setError("Локальный вход выключен. Он доступен только при FINDIT_ENVIRONMENT=local.");
      } else {
        setError("Войти не удалось. Проверьте, что бэкенд запущен в локальном режиме.");
      }
      setPending(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <Logo />
        <h1>Вход в FindIt</h1>
        <p className="auth-lede">Бюро находок кампуса. После входа откроется ваш раздел.</p>

        <form className="auth-form" onSubmit={signIn}>
          <label className="field">
            Корпоративная почта
            <input
              name="email"
              type="email"
              autoComplete="username"
              autoFocus
              inputMode="email"
              value={email}
              placeholder="240107064@sdu.edu.kz"
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
              }}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Входим…" : "Войти"}
          </button>
        </form>

        {error ? (
          <p className="alert-error" role="alert">
            {error}
          </p>
        ) : null}

        <p className="auth-foot">
          Пароля в FindIt нет: в университете личность проверяет SSO. Локально войдите почтой
          student001@sdu.edu.kz, desk001@sdu.edu.kz или admin001@sdu.edu.kz. Роль придёт вместе с
          профилем.
        </p>
      </div>
    </main>
  );
}
