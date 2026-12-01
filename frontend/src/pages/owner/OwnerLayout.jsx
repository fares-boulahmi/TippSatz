import { NavLink, Outlet } from "react-router";
import Icon from "../../components/Icon.jsx";

const TABS = [
  { to: "/owner", label: "Overview", icon: "monitoring", end: true },
  { to: "/owner/users", label: "Users", icon: "group" },
  { to: "/owner/content", label: "Content", icon: "library_books" },
  { to: "/owner/logs", label: "Logs", icon: "receipt_long" },
  { to: "/owner/system", label: "System", icon: "dns" },
];

export default function OwnerLayout() {
  return (
    <div className="space-y-8">
      <header>
        <span className="text-xs uppercase font-bold tracking-widest text-primary">
          Owner console
        </span>
        <h1 className="font-headline text-4xl tracking-tight mt-1">
          Site control
        </h1>
      </header>

      <nav
        role="tablist"
        className="tabs tabs-border overflow-x-auto flex-nowrap"
      >
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            role="tab"
            className={({ isActive }) =>
              `tab gap-2 ${isActive ? "tab-active" : ""}`
            }
          >
            <Icon name={t.icon} /> {t.label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
}
