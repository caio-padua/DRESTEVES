import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { canonicalURL, dentistStructuredData, publicOrigin } from "@/lib/seo";
import { sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

describe("Confirmed SEO rules", () => {
  it("uses the requested custom domain and a trailing slash on the homepage", () => {
    expect(canonicalURL("/")).toBe("https://drbrunoesteves.com.br/");
    expect(canonicalURL("/avaliacao")).toBe("https://drbrunoesteves.com.br/avaliacao");
    expect(canonicalURL("/acesso")).toBe("https://drbrunoesteves.com.br/acesso");
  });

  it("includes public pages but excludes login and the sitemap endpoint", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(sitemapStaticPaths(router)).toEqual(["/", "/avaliacao"]);
  });

  it("uses Dentist as a LocalBusiness subtype without unconfirmed claims", () => {
    expect(dentistStructuredData["@type"]).toBe("Dentist");
    expect(dentistStructuredData.address.addressLocality).toBe("Mogi das Cruzes");
    expect(dentistStructuredData.telephone).toBe("+55-11-96461-9998");
    for (const field of ["openingHours", "aggregateRating", "review", "medicalSpecialty", "hasCredential", "hasOfferCatalog"]) {
      expect(dentistStructuredData).not.toHaveProperty(field);
    }
  });

  it("links only the confirmed social channels", () => {
    expect(dentistStructuredData.sameAs).toEqual([
      "https://www.instagram.com/dr.esteves/",
      "https://t.me/+5511964619998",
      "https://wa.me/5511964619998",
    ]);
  });

  it("does not invent lastmod dates and deduplicates URLs", () => {
    const xml = sitemapXML(publicOrigin, [{ path: "/" }, { path: "/" }, { path: "/avaliacao" }]);
    expect(xml.match(/<url>/gu)).toHaveLength(2);
    expect(xml).not.toContain("lastmod");
    expect(xml).toContain("<loc>https://drbrunoesteves.com.br/</loc>");
  });

  it("rejects external or query-string sitemap locations", () => {
    expect(() => sitemapXML(publicOrigin, [{ path: "//example.com" }])).toThrow("Invalid sitemap path");
    expect(() => sitemapXML(publicOrigin, [{ path: "/?private=1" }])).toThrow("Invalid sitemap path");
  });
});