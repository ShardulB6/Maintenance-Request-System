import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@Maintenance-Request-System/ui/components/dropdown-menu";
import { SidebarMenuButton, useSidebar } from "@Maintenance-Request-System/ui/components/sidebar";
import { Skeleton } from "@Maintenance-Request-System/ui/components/skeleton";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronsUpDown, LogIn, UserRound } from "lucide-react";

import { authClient } from "@/lib/auth-client";

export default function UserMenu() {
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Skeleton className="h-9 w-full" />;
  }

  if (!session) {
    return (
      <SidebarMenuButton
        render={<Link to="/login" />}
        tooltip="Sign in"
        aria-label="Sign in"
        onClick={() => setOpenMobile(false)}
      >
        <LogIn />
        <span>Sign In</span>
      </SidebarMenuButton>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        title={session.user.name}
        render={
          <SidebarMenuButton
            tooltip={session.user.name}
            aria-label={`Account menu for ${session.user.name}`}
          />
        }
      >
        <UserRound />
        <span className="flex-1 truncate">{session.user.name}</span>
        <ChevronsUpDown className="ml-auto group-data-[collapsible=icon]:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={isMobile ? "top" : "right"}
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
                    setOpenMobile(false);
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
