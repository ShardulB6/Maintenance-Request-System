import { Toaster } from "@Maintenance-Request-System/ui/components/sonner";
import {
  HeadContent,
  Outlet,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";

import Sidebar from "@/components/sidebar";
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
        <div className="flex min-h-dvh">
          {showSidebar && <Sidebar />}
          <div className="min-w-0 flex-1">
            <Outlet />
          </div>
        </div>
        <Toaster richColors />
      </ThemeProvider>
    </>
  );
}
