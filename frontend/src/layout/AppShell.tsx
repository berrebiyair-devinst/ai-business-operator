
import { useState } from "react";
import type { ReactNode } from "react";
import {
  LayoutDashboard,
  UsersRound,
  BriefcaseBusiness,
  FileText,
  MessageSquareText,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import "./AppShell.css";

export type AppPage =
  | "overview"
  | "clients"
  | "services"
  | "quotes"
  | "assistant";

type Props = {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
  children: ReactNode;
};

const navigation: {
  id: AppPage;
  label: string;
  icon: LucideIcon;
}[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    id: "clients",
    label: "Clients",
    icon: UsersRound,
  },
  {
    id: "services",
    label: "Services",
    icon: BriefcaseBusiness,
  },
  {
    id: "quotes",
    label: "Quotes",
    icon: FileText,
  },
  {
    id: "assistant",
    label: "AI Assistant",
    icon: MessageSquareText,
  },
];

export default function AppShell({
  activePage,
  onNavigate,
  onLogout,
  children,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

  const currentPage = navigation.find(
    (item) => item.id === activePage
  );

  const navigate = (page: AppPage) => {
    onNavigate(page);
    setMenuOpen(false);
  };

  return (
    <div className="bo-app">
      {menuOpen && (
        <button
          type="button"
          className="bo-backdrop"
          aria-label="Fermer le menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={`bo-sidebar ${menuOpen ? "is-open" : ""}`}
      >
        <div className="bo-brand">
          <div className="bo-brand-mark">AB</div>

          <div className="bo-brand-text">
            <strong>Business Operator</strong>
            <span>Workspace</span>
          </div>

          <button
            type="button"
            className="bo-close-menu"
            aria-label="Fermer le menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="bo-nav-label">WORKSPACE</div>

        <nav className="bo-navigation" aria-label="Navigation principale">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;

            return (
              <button
                type="button"
                key={item.id}
                className={`bo-nav-link ${
                  active ? "is-active" : ""
                }`}
                aria-current={active ? "page" : undefined}
                onClick={() => navigate(item.id)}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="bo-sidebar-footer">
          <button
            type="button"
            className="bo-logout"
            onClick={onLogout}
          >
            <LogOut size={18} strokeWidth={1.8} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="bo-workspace">
        <header className="bo-topbar">
          <div className="bo-topbar-left">
            <button
              type="button"
              className="bo-menu-toggle"
              aria-label="Ouvrir le menu"
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={21} />
            </button>

            <span className="bo-breadcrumb">
              Workspace
              <span className="bo-breadcrumb-separator">/</span>
              <strong>{currentPage?.label}</strong>
            </span>
          </div>

          <div className="bo-profile">
            <span>My workspace</span>
            <div className="bo-avatar">U</div>
          </div>
        </header>

        <main className="bo-content">
          <div className="bo-page-heading">
            <h1>{currentPage?.label}</h1>
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
