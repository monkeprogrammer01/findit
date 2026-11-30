import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import type { Me, Role } from "./types";

const TOKEN_KEY = "findit.token";

type Status = "loading" | "anonymous" | "ready";

type AuthContextValue = {
  status: Status;
  user: Me | null;
  token: string | null;
  login: (role: Role) => Promise<Me>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Me | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    const stored = sessionStorage.getItem(TOKEN_KEY);
    if (!stored) {
      setStatus("anonymous");
      return;
    }

    let cancelled = false;
    api<Me>("/me", { token: stored })
      .then((me) => {
        if (cancelled) return;
        setToken(stored);
        setUser(me);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        sessionStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
        setStatus("anonymous");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (role: Role) => {
    const issued = await api<{ access_token: string }>(`/dev-sso/token?role=${role}`, {
      method: "POST",
    });
    const me = await api<Me>("/me", { token: issued.access_token });
    sessionStorage.setItem(TOKEN_KEY, issued.access_token);
    setToken(issued.access_token);
    setUser(me);
    setStatus("ready");
    return me;
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo(
    () => ({ status, user, token, login, logout }),
    [status, user, token, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
