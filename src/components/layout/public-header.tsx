import Link from "next/link";
import { PUBLIC_NAV } from "@/config/navigation";
import { NavLinks } from "@/components/layout/nav-links";
import { MobileNav } from "@/components/layout/mobile-nav";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="font-semibold tracking-tight">
          Copinha
        </Link>
        <nav aria-label="Navegação principal" className="hidden md:block">
          <NavLinks items={PUBLIC_NAV} />
        </nav>
        <div className="md:hidden">
          <MobileNav items={PUBLIC_NAV} title="Menu" />
        </div>
      </div>
    </header>
  );
}
