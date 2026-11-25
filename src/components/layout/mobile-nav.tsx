"use client";

import { useState, type ReactNode } from "react";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NavLinks } from "@/components/layout/nav-links";
import type { NavItem } from "@/config/navigation";

interface MobileNavProps {
  items: readonly NavItem[];
  title: string;
  exactRoot?: string;
  side?: "left" | "right";
  footer?: ReactNode;
}

/** Menu em gaveta para telas pequenas. */
export function MobileNav({ items, title, exactRoot, side = "right", footer }: MobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Abrir menu">
          <MenuIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side={side} className="w-72">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <nav aria-label={title} className="px-4">
          <NavLinks
            items={items}
            orientation="vertical"
            exactRoot={exactRoot}
            onNavigate={() => setOpen(false)}
          />
        </nav>
        {footer ? <div className="mt-auto border-t p-4">{footer}</div> : null}
      </SheetContent>
    </Sheet>
  );
}
