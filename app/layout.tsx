import type { Metadata } from "next";
import { connection } from "next/server";
import { ClerkProvider } from "@clerk/nextjs";
import { QueryProvider } from "@/components/providers/query-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { getClerkPublishableKey } from "@/lib/clerk";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bot Console",
  description: "Admin console for users, bots, and live activity",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Request-time env. Static layout at Docker build has no Clerk keys; nested
  // /sign-in/* still SSR <SignIn />, which calls useSession and blows up.
  await connection();
  const publishableKey = getClerkPublishableKey();

  const tree = (
    <QueryProvider>
      <ThemeProvider>
        {children}
        <Toaster
          theme="dark"
          toastOptions={{
            style: {
              borderRadius: 0,
              border: "1px solid #27272e",
              background: "#131317",
              color: "#e8e8ea",
            },
          }}
        />
      </ThemeProvider>
    </QueryProvider>
  );

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="dark h-full antialiased"
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {publishableKey ? (
          <ClerkProvider publishableKey={publishableKey} dynamic>
            {tree}
          </ClerkProvider>
        ) : (
          tree
        )}
      </body>
    </html>
  );
}
