import { SidebarProvider, SidebarTrigger } from "@Maintenance-Request-System/ui/components/sidebar";
import { Toaster } from "@Maintenance-Request-System/ui/components/sonner";
import { TooltipProvider } from "@Maintenance-Request-System/ui/components/tooltip";
import {
  HeadContent,
  Outlet,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";

import AppSidebar from "@/components/sidebar";
import { ThemeProvider } from "@/components/theme-provider";

import "../index.css";

export interface RouterAppContext {}

export const Route = createRootRouteWithContext<RouterAppContext>()({
  component: RootComponent,
  head: () => ({
    meta: [
      {
        title: "Maintenance-Request-System",
      },
      {
        name: "description",
        content: "Maintenance-Request-System is a web application",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "/favicon.ico",
      },
    ],
  }),
});

function RootComponent() {
  const showSidebar = useRouterState({
    select: (state) =>
      state.matches.some(
        (match) => match.routeId === "/_auth" || (match.routeId === "/" && !!match.context.account),
      ),
  });

  return (
    <>
      <HeadContent />
      <ThemeProvider
        attribute="class"
        defaultTheme="light"
        disableTransitionOnChange
        storageKey="vite-ui-theme"
      >
        <TooltipProvider>
          {showSidebar ? (
            <SidebarProvider className="min-h-dvh">
              <AppSidebar />
              <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
                  <SidebarTrigger />
                  <span className="text-sm font-medium">Maintenance Request System</span>
                </header>
                <Outlet />
              </div>
            </SidebarProvider>
          ) : (
            <div className="min-h-dvh min-w-0">
              <Outlet />
            </div>
          )}
        </TooltipProvider>
        <Toaster richColors />
      </ThemeProvider>
    </>
  );
}
