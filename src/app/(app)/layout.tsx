import { AppShell } from "@/components/shell/app-shell";

/**
 * Static on purpose: sign-in is enforced by the middleware, and the shell reads the user and the Sources badge on the
 * client. A dynamic layout (cookies, database) made every page dynamic, so each menu click waited for a server render;
 * pages whose data loads on the client are now prebuilt and prefetched, and open at once.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
