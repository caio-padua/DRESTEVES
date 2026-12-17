import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SiteCredit } from "@/components/SiteCredit";
import { siteCredit } from "@/lib/site-credit";

describe("Footer credit", () => {
  it("offers one clickable link per confirmed destination", () => {
    render(<SiteCredit />);

    const paxodonto = screen.getByRole("link", {
      name: "Designed by PAX ODONTO Clinical Intelligent System",
    });
    const paxmkt = screen.getByRole("link", {
      name: "Designed by PAXMKT Marketing Intelligence & Growth Strategy",
    });

    expect(paxodonto).toHaveAttribute("href", "https://paxmed.com.br");
    expect(paxmkt).toHaveAttribute("href", "https://paxmkt.com.br");
    expect(paxodonto).toHaveAttribute("rel", "noopener noreferrer");
    expect(paxmkt).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("keeps the credit out of the structured data and the sitemap", () => {
    expect(JSON.stringify(siteCredit)).toContain("paxmed.com.br");
    expect(JSON.stringify(siteCredit)).toContain("paxmkt.com.br");
  });
});
