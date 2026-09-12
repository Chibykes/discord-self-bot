import { SignIn } from "@clerk/nextjs";
import { Brand } from "@/components/site/brand";

export default function SignInPage() {
  if (
    !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    !process.env.CLERK_SECRET_KEY
  ) {
    return (
      <div className="flex min-h-screen flex-col">
        <header className="border-b border-border px-6 py-5">
          <Brand />
        </header>
        <div className="mx-auto flex max-w-md flex-1 flex-col justify-center px-6">
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            // clerk
          </p>
          <h1 className="font-display mt-4 text-4xl">USER LOGIN</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Set{" "}
            <code className="font-mono text-xs">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code>{" "}
            and <code className="font-mono text-xs">CLERK_SECRET_KEY</code> in{" "}
            <code className="font-mono text-xs">.env.local</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <SignIn />
    </div>
  );
}
