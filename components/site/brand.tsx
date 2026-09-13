import Link from "next/link";

export function BrandMark({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 3h7v4h-7v-4Z" />
    </svg>
  );
}

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <span className="flex h-7 w-7 items-center justify-center bg-[var(--accent-brand)] text-white">
        <BrandMark />
      </span>
      <span className="text-sm font-bold tracking-widest text-foreground uppercase">
        Bot Console
      </span>
    </Link>
  );
}
