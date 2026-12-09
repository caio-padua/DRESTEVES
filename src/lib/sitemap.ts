import type { AnyRouter, ParsedLocation } from "@tanstack/react-router";

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    sitemap: boolean | "exclude-subtree";
  }
}

export const sitemapRouteInventoryVersion = 1;

interface SitemapRoute {
  id: string;
  fullPath: string;
  isRoot: boolean;
  parentRoute?: SitemapRoute;
  options: { staticData?: { sitemap: boolean | "exclude-subtree" } };
}

export function isSitemapRouteIncluded(route: SitemapRoute | undefined): boolean {
  if (route === undefined || route.isRoot || route.options.staticData?.sitemap !== true) {
    return false;
  }
  for (let ancestor = route.parentRoute; ancestor !== undefined; ancestor = ancestor.parentRoute) {
    if (ancestor.options.staticData?.sitemap === "exclude-subtree") {
      return false;
    }
  }
  return true;
}

export function sitemapStaticPaths(router: AnyRouter): Array<string> {
  const paths = new Set<string>();
  for (const route of Object.values<SitemapRoute>(router.routesById)) {
    if (!isSitemapRouteIncluded(route) || /[$*]/u.test(route.fullPath)) {
      continue;
    }
    const location = router.buildLocation({ to: route.fullPath });
    const path = sitemapPathForLocation(router, location, route.id);
    if (path !== undefined) {
      paths.add(path);
    }
  }
  return [...paths].toSorted();
}

export function sitemapPathForLocation(
  router: AnyRouter,
  location: Pick<ParsedLocation, "pathname" | "publicHref">,
  routeId: string,
): string | undefined {
  if (!isSafeSitemapPath(location.pathname) || !isSafeSitemapPath(location.publicHref)) {
    return undefined;
  }
  const [, params, foundRoute] = router.getMatchedRoutes(location.pathname);
  return params["**"] === undefined && foundRoute?.id === routeId && isSitemapRouteIncluded(foundRoute)
    ? location.publicHref
    : undefined;
}

export interface SitemapEntry {
  path: string;
  lastmod?: string;
}

function isSafeSitemapPath(pathname: string): boolean {
  if (!pathname.startsWith("/") || pathname.startsWith("//") || /[?#\\]/u.test(pathname)) {
    return false;
  }
  try {
    return decodeURI(new URL(pathname, "https://sitemap.invalid").pathname) === decodeURI(pathname);
  } catch {
    return false;
  }
}

function escapeXML(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export function sitemapXML(baseURL: string, entries: Array<SitemapEntry>): string {
  const origin = new URL(baseURL);
  if (!/^https?:$/u.test(origin.protocol) || origin.username !== "" || origin.password !== "" || origin.pathname !== "/" || origin.search !== "" || origin.hash !== "") {
    throw new Error("The sitemap base URL must be the public site origin");
  }
  const seen = new Set<string>();
  const urls: Array<string> = [];
  for (const entry of entries) {
    if (!isSafeSitemapPath(entry.path)) {
      throw new Error("Invalid sitemap path");
    }
    const url = new URL(entry.path, origin);
    if (seen.has(url.href)) {
      continue;
    }
    seen.add(url.href);
    urls.push(`<url><loc>${escapeXML(url.href)}</loc>${entry.lastmod === undefined ? "" : `<lastmod>${escapeXML(entry.lastmod)}</lastmod>`}</url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`;
}