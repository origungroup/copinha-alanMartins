"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/config/navigation";

interface NavLinksProps {
  items: readonly NavItem[];
  orientation?: "horizontal" | "vertical";
  /** Rota raiz que só fica ativa em correspondência exata (ex.: "/admin"). */
  exactRoot?: string;
  onNavigate?: () => void;
}

function NavLinksList({
  items,
  orientation = "horizontal",
  exactRoot,
  onNavigate,
  pathname,
}: NavLinksProps & { pathname: string | null }) {
  return (
    <ul className={cn("flex gap-1", orientation === "vertical" ? "flex-col" : "flex-row items-center")}>
      {items.map((item) => {
        const active =
          pathname !== null &&
          (item.href === exactRoot
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "block rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                active && "bg-muted text-foreground",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ActiveNavLinks(props: NavLinksProps) {
  const pathname = usePathname();
  return <NavLinksList {...props} pathname={pathname} />;
}

/**
 * Links de navegação com destaque da rota atual.
 * O caminho atual é dado da requisição (Cache Components): fica atrás de um Suspense,
 * com a lista sem destaque como fallback do shell estático.
 */
export function NavLinks(props: NavLinksProps) {
  return (
    <Suspense fallback={<NavLinksList {...props} pathname={null} />}>
      <ActiveNavLinks {...props} />
    </Suspense>
  );
}
