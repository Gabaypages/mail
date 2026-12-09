"use client";

import { UserButton } from "@clerk/nextjs";
import { Menu, Search, SlidersHorizontal } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface AppHeaderProps {
  userRole?: "admin" | "member";
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onMenuToggle?: () => void;
  className?: string;
}

export function AppHeader({
  searchQuery = "",
  onSearchChange,
  onMenuToggle,
  className,
}: AppHeaderProps) {

  return (
    <header
      className={className}
      style={{
        position: "sticky",
        top: 0,
        zIndex: 30,
        backgroundColor: "var(--paper)",
        borderBottom: "3px solid var(--blue-deep)",
        padding: "0.6rem 0.85rem",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.65rem",
          maxWidth: "100%",
        }}
      >
        {/* Brand Lockup + Mobile Menu Toggle */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
          {onMenuToggle && (
            <button
              type="button"
              onClick={onMenuToggle}
              className="bp-btn bp-btn-ghost bp-mobile-menu-btn"
              style={{ minHeight: "2.35rem", padding: "0.35rem" }}
              aria-label="Open navigation menu"
            >
              <Menu size={20} color="#01407f" />
            </button>
          )}
          <Link
            href="/inbox"
            className="bp-header-brand"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.65rem",
              textDecoration: "none",
              flexShrink: 0,
            }}
          >
            <Image src="/logo.png" alt="Better Pangasinan" width={38} height={38} />
            <div className="bp-brand-copy">
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 700,
                  fontSize: "1.05rem",
                  lineHeight: 1.1,
                  color: "var(--blue-deep)",
                }}
              >
                Better Pangasinan
              </div>
              <div
                style={{
                  fontSize: "0.7rem",
                  fontStyle: "italic",
                  color: "var(--ink-soft)",
                }}
              >
                Independent Civic Technology
              </div>
            </div>
          </Link>
        </div>

        {/* Global Gmail-Style Search Bar */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            maxWidth: "42rem",
            position: "relative",
            display: "flex",
            alignItems: "center",
          }}
        >
          <Search
            size={17}
            style={{
              position: "absolute",
              left: "0.85rem",
              color: "var(--ink-soft)",
              pointerEvents: "none",
            }}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search mail"
            className="bp-input"
            style={{
              paddingLeft: "2.35rem",
              paddingRight: "1rem",
              backgroundColor: "var(--bg)",
              borderColor: "var(--line)",
              borderRadius: "var(--radius-pill)",
              minHeight: "2.5rem",
              fontSize: "0.9rem",
            }}
          />
          <SlidersHorizontal
            size={16}
            className="bp-hide-mobile"
            style={{
              position: "absolute",
              right: "0.9rem",
              color: "var(--ink-soft)",
              pointerEvents: "none",
            }}
          />
        </div>

        {/* Right Clerk UserButton */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexShrink: 0 }}>
          <UserButton />
        </div>
      </div>
    </header>
  );
}
