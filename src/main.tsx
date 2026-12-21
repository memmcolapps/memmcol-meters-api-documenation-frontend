import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { routeTree } from "./routeTree.gen";
import { queryClient } from "./lib/queryClient";
import { ToastProvider } from "./app/Toast";
import { RouteError } from "./app/RouteError";
import { emitToast } from "./app/toastContext";
import { setSessionExpiredHandler } from "./lib/api/session";
import { syncRememberedIdentity } from "./lib/rememberedIdentity";
import { adminAuthKeys } from "./features/auth/adminLogin";
import { profileKeys } from "./features/profile/profileQueries";

// A render that throws is contained to the failing route instead of blanking
// the whole app with the router's default fallback.
const router = createRouter({
  routeTree,
  defaultErrorComponent: RouteError,
  // Start loading a page's code (and its data, where the route prefetches it)
  // when the pointer rests on a link, so the click itself feels instant.
  // React Query decides freshness, so the router never skips a preload.
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// Any 401 from an authenticated endpoint signs the user out on the spot — no
// manual logout required.
// Remember who is signed in so a fresh load can skip waiting on the check.
syncRememberedIdentity(queryClient, [
  { name: "admin", queryKey: adminAuthKeys.current(), path: "/admin/auth/me" },
  { name: "customer", queryKey: profileKeys.current(), path: "/profile" },
]);

setSessionExpiredHandler(async (scope) => {
  const to = scope === "admin" ? "/admin/login" : "/login";
  if (router.state.location.pathname === to) return;

  emitToast({
    title: "Your session has expired",
    message: "Please sign in again to continue.",
    variant: "error",
  });

  await router.navigate({ to, replace: true });
  queryClient.clear();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ToastProvider>
  </StrictMode>,
);
