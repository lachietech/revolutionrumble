import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import {
  applyMetadata,
  normalizeSiteUrl,
  pageMetadata,
  publicPages,
} from "../src/config/seo.js";
import { robotsText, seoHead, sitemapXml } from "../scripts/static-seo.js";

test("sitemap contains canonical public pages and excludes all account routes", () => {
  const sitemap = sitemapXml("https://revolutionrumble.com.au", true);
  const xml = new JSDOM(sitemap, { contentType: "application/xml" });
  const urls = [...xml.window.document.querySelectorAll("loc")].map(
    (node) => node.textContent,
  );
  assert.deepEqual(
    urls,
    Object.keys(publicPages).map(
      (path) => new URL(path, "https://revolutionrumble.com.au").href,
    ),
  );
  assert.ok(urls.every((url) => !/[?#]/.test(url)));
  assert.match(
    robotsText("https://revolutionrumble.com.au", true),
    /Sitemap: https:\/\/revolutionrumble\.com\.au\/sitemap\.xml/,
  );
  // Account pages can be crawled so their noindex directives can be read.
  assert.doesNotMatch(
    robotsText("https://revolutionrumble.com.au", true),
    /Disallow: \/admin/,
  );
  xml.window.close();
});

test("staging builds disable indexing and omit sitemap entries", () => {
  assert.equal(
    robotsText("https://preview.example.test", false),
    "User-agent: *\nDisallow: /\n",
  );
  assert.doesNotMatch(
    sitemapXml("https://preview.example.test", false),
    /<loc>/,
  );
  assert.equal(pageMetadata("/", { index: false }).robots, "noindex, follow");
});

test("account, admin and unknown pages are noindex; public titles are unique", () => {
  for (const path of [
    "/account/setup",
    "/account/reset",
    "/account/security",
    "/admin/login",
    "/admin/tournaments",
    "/register",
    "/enter",
    "/bowler-hub",
    "/not-found",
  ]) {
    assert.equal(pageMetadata(path).robots, "noindex, follow", path);
  }
  assert.equal(
    new Set(Object.keys(publicPages).map((path) => pageMetadata(path).title))
      .size,
    Object.keys(publicPages).length,
  );
  assert.equal(
    pageMetadata("/events/missing", { notFound: true }).robots,
    "noindex, follow",
  );
});

test("origin validation and metadata serialization prevent injection and external canonicals", () => {
  for (const url of [
    "javascript:alert(1)",
    "https://name:password@example.com",
    "https://example.com/path",
    "https://example.com/?secret=1",
    "http://example.com",
  ]) {
    assert.throws(() => normalizeSiteUrl(url));
  }
  assert.equal(
    new URL(pageMetadata("//external.example/path").canonical).origin,
    "https://revolutionrumble.com.au",
  );
  const html = seoHead(
    pageMetadata("/events/test", {
      event: {
        name: '"><script>alert(1)</script>',
        description: "<img src=x onerror=alert(1)>",
      },
    }),
  );
  const dom = new JSDOM(`<head>${html}</head>`);
  assert.equal(dom.window.document.querySelectorAll("script").length, 0);
  assert.equal(dom.window.document.querySelectorAll("img").length, 0);
  dom.window.close();
});

test("client navigation updates a single canonical, social tags and structured data", () => {
  const dom = new JSDOM("<head></head>");
  const document = dom.window.document;
  applyMetadata(document, pageMetadata("/"));
  assert.ok(document.getElementById("site-structured-data"));
  applyMetadata(
    document,
    pageMetadata("/events/test", {
      event: { name: "Logan Open", location: "Logan City Tenpin" },
    }),
  );
  assert.match(document.title, /^Logan Open/);
  assert.equal(
    document.querySelector('meta[property="og:url"]').content,
    "https://revolutionrumble.com.au/events/test",
  );
  applyMetadata(document, pageMetadata("/account/security"));
  assert.equal(document.querySelectorAll('link[rel="canonical"]').length, 1);
  assert.equal(document.querySelectorAll('meta[name="description"]').length, 1);
  assert.equal(
    document.querySelector('meta[name="robots"]').content,
    "noindex, follow",
  );
  assert.equal(document.getElementById("site-structured-data"), null);
  dom.window.close();
});
