"use client";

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

export function NavLinks({ items, orientation = "horizontal", exactRoot, onNavigate }: NavLinksProps) {
  const pathname = usePathname();

  return (
    <ul className={cn("flex gap-1", orientation === "vertical" ? "flex-col" : "flex-row items-center")}>
      {items.map((item) => {
        const active =
          item.href === exactRoot
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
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
