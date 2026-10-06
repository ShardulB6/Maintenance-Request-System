import { Link } from "@tanstack/react-router";
import { ClipboardList, House, ShieldCheck, Wrench } from "lucide-react";

import { authClient } from "@/lib/auth-client";

import { ModeToggle } from "./mode-toggle";
import UserMenu from "./user-menu";

export default function Sidebar() {
  const { data: session } = authClient.useSession();
  const links = [
    { to: "/", label: "Home", icon: House },
    { to: "/dashboard", label: "Dashboard", icon: ClipboardList },
    ...(session?.user.role === "admin"
      ? [{ to: "/admin/accounts", label: "Account approvals", icon: ShieldCheck } as const]
      : []),
  ] as const;

  return (
    <aside className="sticky top-0 flex h-dvh w-16 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:w-64">
      <Link
        to="/"
        aria-label="Maintenance home"
        title="Maintenance home"
        className="flex min-h-24 shrink-0 items-center justify-center gap-3 border-b border-sidebar-border px-2 focus-visible:outline-2 focus-visible:outline-sidebar-ring md:justify-start md:px-5"
      >
        <Wrench size={24} className="shrink-0" />
        <span className="hidden min-w-0 md:block">
          <span className="block text-sm font-semibold">Maintenance</span>
          <span className="block text-xs text-muted-foreground">Request System</span>
        </span>
      </Link>
      <nav
        aria-label="Main navigation"
        className="flex-1 space-y-1 overflow-y-auto px-2 py-5 md:px-3"
      >
        {links.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            title={label}
            activeOptions={{ exact: true }}
            activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
            className="flex min-h-11 items-center justify-center gap-3 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-sidebar-ring md:justify-start md:px-3"
          >
            <Icon size={19} className="shrink-0" />
            <span className="sr-only md:not-sr-only">{label}</span>
          </Link>
        ))}
      </nav>
      <div className="shrink-0 space-y-3 border-t border-sidebar-border px-2 py-4 md:px-4">
        <div className="flex items-center justify-center gap-3 md:justify-between">
          <span className="hidden text-sm text-muted-foreground md:block">Appearance</span>
          <ModeToggle />
        </div>
        {/* Keep the menu's focus guards inside a stable spacing container. */}
        <div>
          <UserMenu />
        </div>
      </div>
    </aside>
  );
}
