import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createServer, loadEnv } from "vite";
import {
  normalizeSiteUrl,
  pageMetadata,
  publicPages,
  DEFAULT_SITE_URL,
} from "../src/config/seo.js";
import { pageTitles } from "../src/config/navigation.js";
import {
  adminRedirectPaths,
  PORTAL_ADMIN_URL,
} from "../src/config/services.js";

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );

export function seoHead(metadata) {
  const meta = (attribute, key, value) =>
    `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  return [
    `<title>${escapeHtml(metadata.title)}</title>`,
    `<link rel="canonical" href="${escapeHtml(metadata.canonical)}" />`,
    meta("name", "description", metadata.description),
    meta("name", "robots", metadata.robots),
    meta("property", "og:type", "website"),
    meta("property", "og:locale", "en_AU"),
    meta("property", "og:site_name", "Revolution Rumble Tour"),
    meta("property", "og:title", metadata.title),
    meta("property", "og:description", metadata.description),
    meta("property", "og:url", metadata.canonical),
    meta("property", "og:image", metadata.image),
    meta("property", "og:image:width", "1200"),
    meta("property", "og:image:height", "630"),
    meta(
      "property",
      "og:image:alt",
      "Revolution Rumble Tour — Bowl bold. Make noise.",
    ),
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "twitter:title", metadata.title),
    meta("name", "twitter:description", metadata.description),
    meta("name", "twitter:image", metadata.image),
    metadata.structuredData
      ? `<script id="site-structured-data" type="application/ld+json">${JSON.stringify(metadata.structuredData).replace(/</g, "\\u003c")}</script>`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function robotsText(origin, index) {
  return index
    ? `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
}

export function sitemapXml(origin, index) {
  const urls = index
    ? Object.keys(publicPages)
        .map(
          (route) =>
            `  <url><loc>${escapeHtml(new URL(route, origin).href)}</loc></url>`,
        )
        .join("\n")
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function staticSeo() {
  let config;
  return {
    name: "static-seo",
    apply: "build",
    configResolved(value) {
      config = value;
    },
    async closeBundle() {
      const env = {
        ...loadEnv(config.mode, config.envDir, "VITE_"),
        ...process.env,
      };
      const origin = normalizeSiteUrl(env.VITE_SITE_URL || DEFAULT_SITE_URL);
      const index = env.VITE_ALLOW_INDEXING !== "false";
      const out = path.resolve(config.root, config.build.outDir);
      const template = await readFile(path.join(out, "index.html"), "utf8");
      const server = await createServer({
        configFile: config.configFile,
        mode: config.mode,
        server: { middlewareMode: true, hmr: false, watch: null },
        appType: "custom",
      });
      try {
        const { render } = await server.ssrLoadModule("/src/prerender.jsx");
        for (const route of Object.keys(pageTitles)) {
          const metadata = pageMetadata(route, { origin, index });
          const content = publicPages[route] ? render(route) : "";
          const html = template
            .replace(
              /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/,
              `<!-- seo:start -->\n${seoHead(metadata)}\n<!-- seo:end -->`,
            )
            .replace(
              '<div id="root"></div>',
              `<div id="root" data-prerender-path="${escapeHtml(route)}">${content}</div>`,
            );
          const directory = path.join(out, route.slice(1));
          await mkdir(directory, { recursive: true });
          await writeFile(path.join(directory, "index.html"), html);
        }
        // Static redirects also work before JavaScript loads and on hosts that
        // serve generated files directly instead of the SPA fallback.
        for (const route of adminRedirectPaths) {
          const file = path.join(
            out,
            route.slice(1),
            ...(route.endsWith(".html") ? [] : ["index.html"]),
          );
          await mkdir(path.dirname(file), { recursive: true });
          const destination = escapeHtml(PORTAL_ADMIN_URL);
          await writeFile(
            file,
            `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Website management | Nielsen Innovations</title><meta name="robots" content="noindex, nofollow"><meta http-equiv="refresh" content="0;url=${destination}"></head><body><p>Website administration has moved to the <a href="${destination}">Nielsen Innovations client portal</a>.</p></body></html>`,
          );
        }
        const notFound = pageMetadata("/404", {
          origin,
          index: false,
          notFound: true,
        });
        await writeFile(
          path.join(out, "404.html"),
          template.replace(
            /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/,
            `<!-- seo:start -->\n${seoHead(notFound)}\n<!-- seo:end -->`,
          ),
        );
        await writeFile(
          path.join(out, "robots.txt"),
          robotsText(origin, index),
        );
        await writeFile(
          path.join(out, "sitemap.xml"),
          sitemapXml(origin, index),
        );
        console.log(
          `Generated static SEO pages, robots.txt and sitemap.xml for ${origin} (indexing ${index ? "enabled" : "disabled"}).`,
        );
      } finally {
        await server.close();
      }
    },
  };
}
