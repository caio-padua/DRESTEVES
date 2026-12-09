import type { ReactNode } from "react";
import { siteCredit } from "@/lib/site-credit";
import { PaxmedRasterGlow } from "@/components/PaxmedRasterGlow";
import { PaxmedSymbolGlow } from "@/components/PaxmedSymbolGlow";

// Discreet but legible footer credit. The owner-supplied symbol and the rendered
// champagne-gold logos remain links with complete accessible names.
export function SiteCredit({ children }: { children?: ReactNode }): ReactNode {
  const links = [siteCredit.paxmed, siteCredit.paxmkt];

  return (
    <div className="grid w-full grid-cols-1 items-center gap-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-8">
      <div className="text-center sm:col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
        {children}
      </div>
      {links.map((link, index) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          data-brand={link.brand}
          className={`pax-credit group flex w-fit max-w-full items-center gap-3 rounded-md py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${
            index === 0
              ? "justify-self-start lg:col-start-1 lg:row-start-1"
              : "justify-self-end lg:col-start-3 lg:row-start-1"
          }`}
        >
          <PaxmedSymbolGlow src={link.symbol} size={44} />
          <span className="pax-credit-copy min-w-0">
            <span className="block text-[0.58rem] leading-none text-muted-foreground uppercase">
              Designed by
            </span>
            <PaxmedRasterGlow
              src={link.logo}
              alt={link.brand}
              className="pax-credit-logo"
            />
            <span className="pax-credit-subtitle">
              {link.subtitleLines.map((line, lineIndex) => (
                <span key={line} className="block">
                  {lineIndex > 0 ? " " : ""}
                  {line}
                </span>
              ))}
            </span>
          </span>
        </a>
      ))}
    </div>
  );
}
