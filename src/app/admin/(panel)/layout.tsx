import { Suspense } from "react";
import Link from "next/link";
import { ADMIN_NAV } from "@/config/navigation";
import { NavLinks } from "@/components/layout/nav-links";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { AdminUserMenu } from "@/components/features/admin/admin-user-menu";

export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-60 shrink-0 border-r bg-sidebar lg:flex lg:flex-col">
        <div className="flex h-14 items-center border-b px-4">
          <Link href="/admin" className="font-semibold tracking-tight">
            Copinha · Admin
          </Link>
        </div>
        <nav aria-label="Navegação do painel" className="flex-1 p-3">
          <NavLinks items={ADMIN_NAV} orientation="vertical" exactRoot="/admin" />
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-background px-4">
          <div className="flex items-center gap-2">
            <div className="lg:hidden">
              <MobileNav items={ADMIN_NAV} title="Painel" exactRoot="/admin" side="left" />
            </div>
            <Link href="/admin" className="font-semibold tracking-tight lg:hidden">
              Admin
            </Link>
          </div>
          {/* A sessão é lida na requisição: fica atrás de um Suspense (Cache Components). */}
          <Suspense fallback={<Skeleton className="h-8 w-32" />}>
            <AdminUserMenu />
          </Suspense>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 md:px-6">{children}</main>
        <Toaster richColors position="top-center" />
      </div>
    </div>
  );
}
