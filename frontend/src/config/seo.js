import { pageTitle } from "./navigation.js";

export const DEFAULT_SITE_URL = "https://revolutionrumble.com.au";
export const siteUrl = normalizeSiteUrl(
  import.meta.env?.VITE_SITE_URL || DEFAULT_SITE_URL,
);
export const allowIndexing = import.meta.env?.VITE_ALLOW_INDEXING !== "false";
export const publicPages = {
  "/": {
    title: "Revolution Rumble Tour | Tenpin Bowling Tournaments",
    description:
      "Bowl bold. Make noise. Discover the next Revolution Rumble tenpin bowling tournament, explore the tour calendar, and follow the competition.",
  },
  "/events": {
    title: "Tenpin Bowling Events & Tour Calendar | Revolution Rumble",
    description:
      "Explore Revolution Rumble bowling tournaments. Find upcoming events, venues, entry fees and formats, then sign in to secure your place on the lanes.",
  },
  "/squads": {
    title: "Tournament Squads & Bowling Line-ups | Revolution Rumble",
    description:
      "Find Revolution Rumble tournament squad lists, see who is bowling, and plan your tournament day. Select an event to explore the line-up.",
  },
  "/results": {
    title: "Bowling Tournament Results & Standings | Revolution Rumble",
    description:
      "Follow Revolution Rumble bowling tournament results, standings and game scores. Select a tournament to explore performances across every stage.",
  },
  "/player-stats": {
    title: "Bowler Statistics & Tour Performances | Revolution Rumble",
    description:
      "Explore Revolution Rumble bowler statistics, tournament averages, high games and high series. Follow player performances across the tenpin bowling tour.",
  },
};

export function normalizeSiteUrl(value) {
  const url = new URL(value);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "VITE_SITE_URL must be an HTTP(S) origin without credentials, path, query or fragment.",
    );
  }
  if (
    url.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(url.hostname)
  ) {
    throw new Error("VITE_SITE_URL must use HTTPS outside local development.");
  }
  return url.origin;
}

export function pageMetadata(
  pathname,
  { origin = siteUrl, index = allowIndexing, event, notFound = false } = {},
) {
  const path = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  const eventPage = /^\/events\/[^/]+$/.test(path);
  const base = publicPages[path];
  const title = event?.name
    ? `${event.name} | Revolution Rumble Tour`
    : base?.title || `${pageTitle(path)} | Revolution Rumble`;
  const description = event?.name
    ? (
        event.description ||
        `Explore ${event.name}${event.location ? ` at ${event.location}` : ""}. View tournament details, squads and results, and sign in to enter.`
      )
        .replace(/\s+/g, " ")
        .slice(0, 170)
    : base?.description ||
      (eventPage
        ? "Explore Revolution Rumble tournament details, venues, squads and results. Sign in to secure your place in the tenpin bowling competition."
        : "Sign in to Revolution Rumble to manage your bowling account and tournament entries.");
  const canonical = new URL(
    normalizeSiteUrl(origin) + (path.startsWith("/") ? path : `/${path}`),
  ).href;
  return {
    title: notFound ? "Page not found | Revolution Rumble" : title,
    description,
    canonical,
    robots:
      index && !notFound && (base || eventPage)
        ? "index, follow, max-image-preview:large"
        : "noindex, follow",
    image: `${normalizeSiteUrl(origin)}/static/images/social-card.png`,
    structuredData:
      path === "/" && !notFound
        ? {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": `${origin}/#organization`,
                name: "Revolution Rumble Tour",
                url: `${origin}/`,
                logo: `${origin}/static/images/rumble-logo.webp`,
              },
              {
                "@type": "WebSite",
                "@id": `${origin}/#website`,
                name: "Revolution Rumble Tour",
                url: `${origin}/`,
                inLanguage: "en-AU",
                publisher: { "@id": `${origin}/#organization` },
              },
            ],
          }
        : null,
  };
}

export function applyMetadata(document, metadata) {
  document.title = metadata.title;
  const setMeta = (attribute, key, content) => {
    let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
    if (!element) {
      element = document.createElement("meta");
      element.setAttribute(attribute, key);
      document.head.append(element);
    }
    element.content = content;
  };
  for (const [key, value] of Object.entries({
    description: metadata.description,
    robots: metadata.robots,
    "twitter:card": "summary_large_image",
    "twitter:title": metadata.title,
    "twitter:description": metadata.description,
    "twitter:image": metadata.image,
  }))
    setMeta("name", key, value);
  for (const [key, value] of Object.entries({
    "og:type": "website",
    "og:locale": "en_AU",
    "og:site_name": "Revolution Rumble Tour",
    "og:title": metadata.title,
    "og:description": metadata.description,
    "og:url": metadata.canonical,
    "og:image": metadata.image,
    "og:image:alt": "Revolution Rumble Tour — Bowl bold. Make noise.",
  }))
    setMeta("property", key, value);
  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = metadata.canonical;
  document.getElementById("site-structured-data")?.remove();
  if (metadata.structuredData) {
    const script = document.createElement("script");
    script.id = "site-structured-data";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(metadata.structuredData);
    document.head.append(script);
  }
}
