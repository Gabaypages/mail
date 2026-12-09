import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, Roboto_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-roboto-mono",
});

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
      <html
        lang="en"
        className={`${inter.variable} ${plusJakartaSans.variable} ${robotoMono.variable}`}
      >
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
