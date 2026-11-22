"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton, UserButton } from "@clerk/nextjs";
import { Category, Cpu, DocumentText, HambergerMenu, Logout, Profile, Setting2 } from "iconsax-react";
import { useState } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { ThemePicker } from "@/components/admin/theme-picker";
import { Brand } from "@/components/site/brand";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatCredits } from "@/lib/credits";
import { useMe, useMyWallet } from "@/services/me/queries";

const navItems = [
  { href: "/dashboard", label: "Overview", icon: Category },
  { href: "/dashboard/bots", label: "Bots", icon: Cpu },
  { href: "/dashboard/tools", label: "Extra Tools", icon: Setting2 },
  { href: "/dashboard/logs", label: "Logs", icon: DocumentText },
  { href: "/dashboard/account", label: "Account", icon: Profile },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Account" className="flex flex-col">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/dashboard" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 border-b border-sidebar-border px-1 py-3 text-xs tracking-wider uppercase",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className={active ? "text-[var(--accent-brand)]" : "text-muted-foreground"}>
              <Icon size={16} aria-hidden color="currentColor" />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function SignOut() {
  return (
    <SignOutButton>
      <Button type="button" variant="ghost" className="w-full justify-start gap-2 px-0">
        <Logout size={16} aria-hidden />
        Sign out
      </Button>
    </SignOutButton>
  );
}

function CreditsBalance() {
  const me = useMe();
  const wallet = useMyWallet();
  const balance = wallet.data?.balance ?? me.data?.user.creditBalance ?? 0;
  const pending = wallet.isPending && me.isPending;

  return (
    <Link
      href="/dashboard/account"
      className="flex items-center gap-2 rounded-md border border-border bg-[var(--surface)] px-2.5 py-1.5 transition-colors hover:border-[var(--accent-brand)]/50"
      title="Credits balance — fund on Account"
    >
      <Image
        src="/images/coin.png"
        alt=""
        width={20}
        height={20}
        className="size-5 shrink-0 object-contain"
        aria-hidden
      />
      <span className="font-mono text-sm tabular-nums tracking-tight">
        {pending ? "—" : formatCredits(balance)}
      </span>
      <span className="sr-only">credits</span>
    </Link>
  );
}

export function UserShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const me = useMe();
  const name = me.data?.user.name;

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-[var(--surface)] px-5 py-6 md:flex">
        <Brand href="/dashboard" />
        <p className="mt-8 mb-3 text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
          {"// account"}
        </p>
        <NavLinks />
        <div className="mt-auto space-y-3">
          {name ? (
            <p className="truncate text-xs tracking-wider text-muted-foreground uppercase">
              {name}
            </p>
          ) : null}
          <SignOut />
        </div>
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
              <SheetContent side="left" className="flex w-72 flex-col rounded-none bg-[var(--surface)] p-5">
                <SheetHeader className="mb-6 p-0 text-left">
                  <SheetTitle className="sr-only">Account navigation</SheetTitle>
                  <Brand href="/dashboard" />
                </SheetHeader>
                <NavLinks onNavigate={() => setOpen(false)} />
                <div className="mt-auto">
                  <SignOut />
                </div>
              </SheetContent>
            </Sheet>
          </div>
          <p className="hidden text-xs tracking-wider text-muted-foreground uppercase md:block">
            Your bots, wire, and logs
          </p>
          <div className="ml-auto flex items-center gap-3">
            <CreditsBalance />
            <ThemePicker />
            <UserButton />
          </div>
        </header>
        <main className="flex-1 px-5 py-8 md:px-10">{children}</main>
      </div>
    </div>
  );
}
