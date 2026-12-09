import type { ReactNode } from "react";
import { siteCredit } from "@/lib/site-credit";

// Discreet but legible footer credit. The owner-supplied symbol and the rendered
// champagne-gold logos remain links with complete accessible names.
export function SiteCredit({ children }: { children?: ReactNode }): ReactNode {
  const links = [siteCredit.paxmed, siteCredit.paxmkt];

  return (
    <div className="grid w-full grid-cols-1 items-center gap-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-12">
      <div className="text-center sm:col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
        {children}
      </div>
      {links.map((link, index) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`group flex w-fit max-w-full items-center gap-3 rounded-md py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${
            index === 0
              ? "justify-self-start lg:col-start-1 lg:row-start-1"
              : "justify-self-end lg:col-start-3 lg:row-start-1"
          }`}
        >
          <img
            src={link.symbol}
            alt=""
            aria-hidden="true"
            className="h-11 w-11 shrink-0 object-contain"
          />
          <span className="min-w-0">
            <span className="block text-[0.58rem] leading-none tracking-[0.16em] text-muted-foreground uppercase">
              Designed by
            </span>
            <img
              src={link.logo}
              alt={link.brand}
              className="mt-1.5 h-6 w-auto max-w-40 object-contain object-left sm:h-7"
            />
            <span className="mt-1.5 block max-w-48 text-[0.62rem] leading-relaxed tracking-[0.04em] text-muted-foreground transition-colors group-hover:text-primary">
              {link.subtitle}
            </span>
          </span>
        </a>
      ))}
    </div>
  );
}
