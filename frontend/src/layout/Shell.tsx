import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { ROLE_LABEL, type Role } from "../auth/types";
import { ChevronDownIcon, LogoutIcon } from "../components/icons";
import { Logo } from "../components/Logo";

type NavItem = { to: string; label: string; end?: boolean };

const NAV: Record<Role, NavItem[]> = {
  student: [
    { to: "/", label: "Каталог", end: true },
    { to: "/lost", label: "Мои потери" },
    { to: "/claims", label: "Мои заявки" },
  ],
  desk_admin: [
    { to: "/desk/catalog", label: "Каталог", end: true },
    { to: "/desk/claims", label: "Заявки" },
    { to: "/desk/intake", label: "Принять вещь" },
    { to: "/desk/handover", label: "Выдача" },
  ],
  sys_admin: [
    { to: "/admin", label: "Квартал", end: true },
    { to: "/admin/users", label: "Роли" },
    { to: "/admin/retention", label: "Срок хранения" },
    { to: "/admin/audit", label: "Журнал" },
  ],
};

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="user-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="avatar">{(user.email ?? user.campus_id).slice(0, 2)}</span>
        <span className="user-meta">
          <span className="user-name">{user.email ?? user.campus_id}</span>
          <span className="user-role">{ROLE_LABEL[user.role]}</span>
        </span>
        <ChevronDownIcon size={16} />
      </button>
      {open ? (
        <div className="dropdown" role="menu">
          <div className="dropdown-head">
            <strong>{user.email ?? user.campus_id}</strong>
            <span>{ROLE_LABEL[user.role]}</span>
          </div>
          <button type="button" className="dropdown-item" role="menuitem" onClick={logout}>
            <LogoutIcon size={16} />
            Выйти
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Shell() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <>
      <header className="header">
        <div className="header-inner">
          <Logo />
          <nav className="nav" aria-label="Разделы">
            {NAV[user.role].map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <UserMenu />
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </>
  );
}
