import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { homePath } from "../auth/types";
import { Logo } from "../components/Logo";

const CAMPUS_DOMAIN = "@sdu.edu.kz";

function campusEmail(address: string): boolean {
  const at = address.lastIndexOf("@");
  const local = at === -1 ? "" : address.slice(0, at);
  const domain = at === -1 ? "" : address.slice(at);
  return domain === CAMPUS_DOMAIN && /^[a-z0-9][a-z0-9._-]{0,63}$/.test(local);
}

function failureMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return "Войти не удалось.";
  if (err.status === 0 || err.status >= 500) return "API не отвечает. Запустите бэкенд на порту 8000.";
  if (err.status === 400 || err.status === 401 || err.status === 409) return err.message;
  return "Войти не удалось. Проверьте почту и пароль.";
}

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const registering = mode === "register";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!campusEmail(address)) {
      setError("Нужна почта университета, например 240107064@sdu.edu.kz.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("Пароль должен быть от 8 до 128 символов.");
      return;
    }
    if (registering && password !== confirm) {
      setError("Пароли не совпадают.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      const me = await (registering ? register(address, password) : login(address, password));
      navigate(homePath(me.role), { replace: true });
    } catch (err) {
      setError(failureMessage(err));
      setPending(false);
    }
  }

  function switchMode() {
    setMode(registering ? "login" : "register");
    setError(null);
    setConfirm("");
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <Logo />
        <h1>{registering ? "Регистрация" : "Вход в FindIt"}</h1>
        <p className="auth-lede">
          Почта @sdu.edu.kz и пароль, который вы задаёте здесь. Для стойки и администратора
          используйте desk001@sdu.edu.kz и admin001@sdu.edu.kz.
        </p>

        <form className="auth-form" onSubmit={submit}>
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
          <label className="field">
            Пароль
            <input
              name="password"
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError(null);
              }}
            />
          </label>
          {registering ? (
            <label className="field">
              Пароль ещё раз
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => {
                  setConfirm(event.target.value);
                  setError(null);
                }}
              />
            </label>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Секунду…" : registering ? "Зарегистрироваться" : "Войти"}
          </button>
        </form>

        <button type="button" className="auth-switch" onClick={switchMode}>
          {registering ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться"}
        </button>

        {error ? (
          <p className="alert-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </main>
  );
}
