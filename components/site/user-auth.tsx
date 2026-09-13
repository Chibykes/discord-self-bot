"use client";

import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";

const linkClass =
  "cursor-pointer text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground";

export function UserAuthControls() {
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
          <span className={linkClass}>Log in</span>
        </SignInButton>
        <SignUpButton mode="redirect" forceRedirectUrl="/dashboard">
          <span className={linkClass}>Sign up</span>
        </SignUpButton>
      </Show>
      <Show when="signed-in">
        <Link href="/dashboard" className={linkClass}>
          Dashboard
        </Link>
        <UserButton />
      </Show>
    </>
  );
}
