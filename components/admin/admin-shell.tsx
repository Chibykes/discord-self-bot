"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Category, Cpu, DocumentText, HambergerMenu, Logout, Profile2User, Setting2, Setting4, WalletMoney } from "iconsax-react";
import { useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ThemePicker } from "@/components/admin/theme-picker";
import { logoutAdmin } from "@/app/admin/login/actions";
import { Brand } from "@/components/site/brand";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const navItems = [
  { href: "/admin", label: "Overview", icon: Category },
  { href: "/admin/users", label: "Users", icon: Profile2User },
  { href: "/admin/bots", label: "Bots", icon: Cpu },
  { href: "/admin/tools", label: "Extra Tools", icon: Setting2 },
  { href: "/admin/billing", label: "Billing", icon: WalletMoney },
  { href: "/admin/settings", label: "Settings", icon: Setting4 },
  { href: "/admin/logs", label: "Logs", icon: DocumentText },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex flex-col">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 border-b border-sidebar-border px-1 py-3 text-xs tracking-wider uppercase",
              active
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span
              className={cn(
                active ? "text-[var(--accent-brand)]" : "text-muted-foreground"
              )}
            >
              <Icon size={16} aria-hidden color="currentColor" />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-[var(--surface)] px-5 py-6 md:flex">
        <Brand href="/admin" />
        <p className="mt-8 mb-3 text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
          {"// console"}
        </p>
        <NavLinks />
        <form action={logoutAdmin} className="mt-auto">
          <Button type="submit" variant="ghost" className="w-full justify-start gap-2 px-0">
            <Logout size={16} aria-hidden />
            Sign out
          </Button>
        </form>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/90 px-5 backdrop-blur">
          <div className="flex items-center gap-3 md:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Open navigation">
                  <HambergerMenu size={16} aria-hidden />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 rounded-none bg-[var(--surface)] p-5">
                <SheetHeader className="mb-6 p-0 text-left">
                  <SheetTitle className="sr-only">Admin navigation</SheetTitle>
                  <Brand href="/admin" />
                </SheetHeader>
                <NavLinks onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
          </div>
          <p className="hidden text-xs tracking-wider text-muted-foreground uppercase md:block">
            Manage users, bots, and the wire
          </p>
          <div className="ml-auto flex items-center gap-3">
            <ThemePicker />
            <form action={logoutAdmin} className="md:hidden">
              <Button type="submit" variant="outline" size="icon" aria-label="Sign out">
                <Logout size={16} aria-hidden />
              </Button>
            </form>
          </div>
        </header>
        <main className="flex-1 px-5 py-8 md:px-10">{children}</main>
      </div>
    </div>
  );
}
