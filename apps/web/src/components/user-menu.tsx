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
import { useNavigate } from "@tanstack/react-router";
import { UserRound } from "lucide-react";

import type { Account } from "@/lib/accounts";
import { authClient } from "@/lib/auth-client";

export default function UserMenu({ account }: { account: Account }) {
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        title={account.name}
        render={
          <SidebarMenuButton
            tooltip={account.name}
            aria-label={`Account menu for ${account.name}`}
          />
        }
      >
        <UserRound />
        <span className="flex-1 truncate">{account.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={isMobile ? "top" : "right"}
        align="end"
        className="w-60 max-w-[calc(100vw-2rem)] bg-card"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>My account</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="font-normal">{account.email}</DropdownMenuLabel>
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
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
