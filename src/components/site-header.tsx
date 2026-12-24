import Link from "next/link";
import { SiteLogo } from "@/components/site-logo";
import { SiteNav } from "@/components/site-nav";
import { siteConfig } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-white/95 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
      <div className="relative mx-auto flex max-w-5xl items-center justify-between gap-2 px-safe py-2 sm:gap-3 sm:py-4">
        <Link
          href="/"
          className="flex min-w-0 shrink-0 items-center gap-2.5 transition opacity-90 hover:opacity-100 active:opacity-100"
        >
          <SiteLogo variant="header" />
          <span className="hidden whitespace-nowrap font-display text-lg font-semibold leading-none tracking-[-0.015em] text-foreground min-[960px]:inline">
            {siteConfig.name}
          </span>
          <span className="sr-only">{siteConfig.name}</span>
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
