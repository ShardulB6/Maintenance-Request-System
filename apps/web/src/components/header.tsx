import { Link } from "@tanstack/react-router";
import { Wrench } from "lucide-react";
import { authClient } from "@/lib/auth-client";

import { ModeToggle } from "./mode-toggle";
import UserMenu from "./user-menu";

export default function Header() {
  const { data: session } = authClient.useSession();
  const links = [
    { to: "/", label: "Home" },
    { to: "/dashboard", label: "Dashboard" },
  ] as const;

  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
        <nav className="flex flex-wrap items-center gap-5 text-sm">
          <Link to="/" className="mr-2 flex items-center gap-2 font-semibold">
            <Wrench size={20} />
            Maintenance
          </Link>
          {links.map(({ to, label }) => {
            return (
              <Link key={to} to={to}>
                {label}
              </Link>
            );
          })}
          {session?.user.role === "admin" && <Link to="/admin/accounts">Account approvals</Link>}
        </nav>
        <div className="flex items-center gap-2">
          <ModeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
