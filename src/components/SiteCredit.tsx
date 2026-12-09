import type { ReactNode } from "react";
import { siteCredit } from "@/lib/site-credit";

// Discreet but legible footer credit. Each link carries its own purpose in the
// visible text, so screen readers announce a full phrase instead of a brand.
export function SiteCredit(): ReactNode {
  const links = [siteCredit.paxmed, siteCredit.paxmkt];

  return (
    <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[0.78rem] leading-relaxed tracking-[0.04em] text-muted-foreground">
      {links.map((link, index) => (
        <span key={link.url} className="flex items-center gap-x-3">
          {index > 0 ? (
            <span aria-hidden="true" className="text-gold">
              •
            </span>
          ) : null}
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground/85 underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
          >
            {link.label}
          </a>
        </span>
      ))}
    </p>
  );
}
