import type { ReactNode } from "react";
import { siteCredit } from "@/lib/site-credit";
import { PaxmedRasterGlow } from "@/components/PaxmedRasterGlow";
import { PaxmedSymbolGlow } from "@/components/PaxmedSymbolGlow";

// Discreet but legible footer credit. The owner-supplied symbol and the rendered
// champagne-gold logos remain links with complete accessible names.
// 10% smaller than the earlier 44px mark; the stylesheet aligns its top edge
// with the capital letters of the wordmark beside it.
const SYMBOL_SIZE = 40;

export function SiteCredit({ children }: { children?: ReactNode }): ReactNode {
  const links = [siteCredit.paxodonto, siteCredit.paxmkt];

  return (
    <div className="grid w-full grid-cols-1 items-center gap-8 min-[480px]:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-8">
      <div className="text-center min-[480px]:col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
        {children}
      </div>
      {links.map((link, index) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          data-brand={link.brand}
          className={`pax-credit group flex w-fit max-w-full items-start gap-3 rounded-md py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${
            index === 0
              ? "justify-self-center min-[480px]:justify-self-start lg:col-start-1 lg:row-start-1"
              : "justify-self-center min-[480px]:justify-self-end lg:col-start-3 lg:row-start-1"
          }`}
        >
          <span className="pax-credit-symbol">
            <PaxmedSymbolGlow src={link.symbol} size={SYMBOL_SIZE} />
          </span>
          <span className="pax-credit-copy min-w-0">
            <span className="pax-credit-kicker text-muted-foreground uppercase">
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
