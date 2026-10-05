import { Button } from "@Maintenance-Request-System/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@Maintenance-Request-System/ui/components/dropdown-menu";
import { Skeleton } from "@Maintenance-Request-System/ui/components/skeleton";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogIn, UserRound } from "lucide-react";

import { authClient } from "@/lib/auth-client";

export default function UserMenu() {
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Skeleton className="h-9 w-full" />;
  }

  if (!session) {
    return (
      <Link
        to="/login"
        title="Sign in"
        className="flex min-h-9 items-center justify-center gap-2 rounded-lg border px-2 text-sm font-medium hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring md:justify-start md:px-3"
      >
        <LogIn size={16} className="shrink-0" />
        <span className="sr-only md:not-sr-only">Sign In</span>
      </Link>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        title={session.user.name}
        render={
          <Button
            variant="outline"
            className="w-full justify-center overflow-hidden md:justify-start"
          />
        }
      >
        <UserRound size={16} />
        <span className="sr-only md:not-sr-only md:truncate">{session.user.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
        align="end"
        className="w-60 max-w-[calc(100vw-2rem)] bg-card"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>My Account</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>{session.user.email}</DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              authClient.signOut({
                fetchOptions: {
                  onSuccess: () => {
                    navigate({
                      to: "/login",
                      replace: true,
                    });
                  },
                },
              });
            }}
          >
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
