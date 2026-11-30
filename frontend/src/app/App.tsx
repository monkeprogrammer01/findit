import { BrowserRouter, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import { LoginPage } from "../pages/LoginPage";
import { AppRoutes } from "./routes";

function Root() {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === "loading") return <p className="boot">Проверяем вход.</p>;
  if (!user) {
    return (
      <>
        {location.pathname !== "/" ? <Navigate to="/" replace /> : null}
        <LoginPage />
      </>
    );
  }
  return <AppRoutes />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Root />
      </BrowserRouter>
    </AuthProvider>
  );
}
