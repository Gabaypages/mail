import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Better Pangasinan Mail — Independent Civic Webmail",
  description:
    "Official webmail portal for Better Pangasinan team desks (support@, partnerships@, notifications@betterpangasinan.org).",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "64x64" },
      { url: "/logo.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.png",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      afterSignOutUrl="/sign-in"
      appearance={{
        variables: {
          colorPrimary: "#01407f",
          colorBackground: "#ffffff",
          borderRadius: "0.75rem",
          fontFamily: "var(--font-inter), Inter, sans-serif",
        },
        elements: {
          rootBox: "bp-clerk-root",
          cardBox: "bp-clerk-card",
          card: "bp-clerk-inner-card",
          headerTitle: "bp-clerk-title",
          headerSubtitle: "bp-clerk-subtitle",
          formFieldLabel: "bp-clerk-label",
          formFieldInput: "bp-clerk-input",
          formButtonPrimary: "bp-clerk-btn-primary",
          socialButtonsBlockButton: "bp-clerk-social-btn",
          footerActionLink: "bp-clerk-link",
          footer: "bp-clerk-footer",
        },
      }}
    >
      <html lang="en">
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&family=Roboto+Mono:wght@400;500;600&display=swap"
          />
        </head>
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
