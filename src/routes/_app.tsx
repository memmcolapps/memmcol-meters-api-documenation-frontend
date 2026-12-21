import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { navItems } from "../app/nav";
import { Logo } from "../app/Logo";
import { useDismiss } from "../app/useDismiss";
import { ApiError } from "../lib/api/client";
import { clearSession } from "../lib/api/session";
import { queryClient as appQueryClient } from "../lib/queryClient";
import {
  currentProfileQueryOptions,
  profileKeys,
  useCurrentProfile,
} from "../features/profile/profileQueries";

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    try {
      // Cached identity → show the page at once and re-check in the background.
      // A 401 from that re-check (or any request) signs the user out via the
      // session-expired handler, so the guard never makes a click wait.
      await appQueryClient.ensureQueryData({
        ...currentProfileQueryOptions(),
        revalidateIfStale: true,
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        appQueryClient.removeQueries({ queryKey: profileKeys.all });
        throw redirect({ to: "/login" });
      }
      throw error;
    }
  },
  component: AppLayout,
});

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = () => setSidebarOpen(false);
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <div className="app">
      <aside
        className={`app-sidebar${sidebarOpen ? " is-open" : ""}`}
        aria-label="Sidebar navigation"
      >
        <Link to="/dashboard" className="app-brand" onClick={closeSidebar}>
          <Logo />
        </Link>

        <nav className="app-nav">
          {navItems.map((item) =>
            item.children ? (
              <NavGroup
                key={item.to}
                item={item}
                pathname={pathname}
                onNavigate={closeSidebar}
              />
            ) : (
              <Link
                key={item.to}
                to={item.to}
                className="app-nav-link"
                activeProps={{ className: "is-active" }}
                onClick={closeSidebar}
              >
                <span className="app-nav-icon">{item.icon}</span>
                <span className="app-nav-label">{item.label}</span>
              </Link>
            ),
          )}
        </nav>
      </aside>

      {sidebarOpen ? (
        <button
          type="button"
          className="app-scrim"
          aria-label="Close navigation"
          onClick={closeSidebar}
        />
      ) : null}

      <div className="app-main">
        <header className="app-header">
          <button
            type="button"
            className="app-burger"
            aria-label="Open navigation"
            onClick={() => setSidebarOpen(true)}
          >
            <span />
            <span />
            <span />
          </button>

          <div className="app-header-actions">
            <button
              type="button"
              className="app-icon-btn"
              aria-label="Notifications"
            >
              <BellIcon />
            </button>
            <AccountMenu />
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>

        <footer className="app-footer">© 2026, Powered by MEMMCOL</footer>
      </div>
    </div>
  );
}

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, () => setOpen(false), open);
  const profileQuery = useCurrentProfile();
  const profile = profileQuery.data;
  const fullName = profile
    ? `${profile.firstName} ${profile.lastName}`.trim()
    : null;

  return (
    <div className="account" ref={ref}>
      <button
        type="button"
        className="app-account"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="app-avatar">
          {fullName ? fullName.charAt(0).toUpperCase() : <UserIcon />}
        </span>
        <ChevronIcon />
      </button>

      {open ? (
        <div className="account-menu" role="menu">
          {profile && fullName ? (
            <div className="account-head">
              <p className="account-name">{fullName}</p>
              <p className="account-email">{profile.email}</p>
            </div>
          ) : null}

          <div className="account-group">
            <button type="button" className="account-item" role="menuitem">
              <UpgradeIcon /> Upgrade Plan
            </button>
          </div>

          <div className="account-group">
            <button
              type="button"
              className="account-item is-logout"
              role="menuitem"
              onClick={async () => {
                clearSession();
                await navigate({ to: "/login" });
                queryClient.clear();
              }}
            >
              <LogoutIcon /> Logout
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NavGroup({
  item,
  pathname,
  onNavigate,
}: {
  item: (typeof navItems)[number];
  pathname: string;
  onNavigate: () => void;
}) {
  const isWithin = pathname.startsWith(item.to);
  const [open, setOpen] = useState(isWithin);

  return (
    <div className="app-nav-group">
      <button
        type="button"
        className={`app-nav-link app-nav-toggle${isWithin ? " is-within" : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="app-nav-icon">{item.icon}</span>
        <span className="app-nav-label">{item.label}</span>
        <span
          className={`app-nav-caret${open ? " is-open" : ""}`}
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </span>
      </button>

      {open ? (
        <div className="app-subnav">
          {item.children?.map((child) => (
            <Link
              key={child.to}
              to={child.to}
              className="app-subnav-link"
              activeProps={{ className: "is-active" }}
              onClick={onNavigate}
            >
              {child.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function BellIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

function UpgradeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.5 19a4.5 4.5 0 0 0 .5-9 6 6 0 0 0-11.6-1.5A4 4 0 0 0 6.5 19" />
      <path d="M12 16v-6m0 0-2.5 2.5M12 10l2.5 2.5" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}
