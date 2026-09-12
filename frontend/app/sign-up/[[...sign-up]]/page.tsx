import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { ThemePicker } from "@/components/admin/theme-picker";
import { Brand } from "@/components/site/brand";

const hasClerkKeys =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

const clerkAppearance = {
  variables: {
    colorPrimary: "#8b5cf6",
    borderRadius: "0px",
    fontFamily: '"Instrument Sans", Arial, Helvetica, sans-serif',
  },
};

export default function SignUpPage() {
  return (
    <div className="bg-grid flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border px-6 py-5">
        <Brand />
        <ThemePicker />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-16">
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// new account"}
        </p>
        <h1 className="font-display mt-4 text-4xl leading-none">SIGN UP</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Create a user account. This does not grant admin console access.
        </p>

        {hasClerkKeys ? (
          <div className="mt-8">
            <SignUp
              appearance={clerkAppearance}
              signInUrl="/sign-in"
              forceRedirectUrl="/dashboard"
            />
          </div>
        ) : (
          <div className="mt-8 space-y-4 border border-border bg-[var(--surface)] p-5">
            <p className="text-sm text-muted-foreground">
              Set Clerk keys in{" "}
              <code className="font-mono text-xs">.env.local</code> first.
            </p>
            <Link
              href="/sign-in"
              className="inline-block text-sm text-foreground underline-offset-4 hover:underline"
            >
              Already have an account
            </Link>
          </div>
        )}

        <p className="mt-6 font-mono text-xs text-muted-foreground">
          <span className="text-[var(--accent-brand)]">$</span> auth user
          --create <span className="animate-pulse">▍</span>
        </p>
      </main>
    </div>
  );
}
