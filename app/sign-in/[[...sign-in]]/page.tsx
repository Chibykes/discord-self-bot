import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { ThemePicker } from "@/components/admin/theme-picker";
import { Brand } from "@/components/site/brand";
import { isClerkEnabled } from "@/lib/clerk";

export const dynamic = "force-dynamic";

const clerkAppearance = {
  variables: {
    colorPrimary: "#8b5cf6",
    borderRadius: "0px",
    fontFamily: '"Instrument Sans", Arial, Helvetica, sans-serif',
  },
};

export default function SignInPage() {
  const hasClerkKeys = isClerkEnabled();

  return (
    <div className="bg-grid flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border px-6 py-5">
        <Brand />
        <ThemePicker />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-16">
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// user gate"}
        </p>
        <h1 className="font-display mt-4 text-4xl leading-none">SIGN IN</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Your account. Admins use a separate password — that gate does not
          open this one.
        </p>

        {hasClerkKeys ? (
          <div className="mt-8">
            <SignIn
              appearance={clerkAppearance}
              signUpUrl="/sign-up"
              forceRedirectUrl="/dashboard"
            />
          </div>
        ) : (
          <div className="mt-8 space-y-4 border border-border bg-[var(--surface)] p-5">
            <p className="text-sm text-muted-foreground">
              Set{" "}
              <code className="font-mono text-xs">
                NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
              </code>{" "}
              and <code className="font-mono text-xs">CLERK_SECRET_KEY</code> in{" "}
              <code className="font-mono text-xs">.env.local</code> to enable
              sign-in.
            </p>
            <Link
              href="/sign-up"
              className="inline-block text-sm text-foreground underline-offset-4 hover:underline"
            >
              Create account
            </Link>
          </div>
        )}

        <p className="mt-6 font-mono text-xs text-muted-foreground">
          <span className="text-[var(--accent-brand)]">$</span> auth user --clerk{" "}
          <span className="animate-pulse">▍</span>
        </p>
      </main>
    </div>
  );
}
