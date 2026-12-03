import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { publicPages } from "../src/config/seo.js";
import { pageTitles } from "../src/config/navigation.js";
import {
  adminRedirectPaths,
  PORTAL_ADMIN_URL,
} from "../src/config/services.js";

const dist = new URL("../dist/", import.meta.url);
for (const name of [
  "rumble-logo.webp",
  "rumble-logo-small.webp",
  "social-card.png",
]) {
  const image = await readFile(new URL(`static/images/${name}`, dist));
  assert.ok(
    image.length > 0,
    `Missing optimized image: ${name}. Run npm run optimize:assets locally and commit the generated images.`,
  );
}
const robots = await readFile(new URL("robots.txt", dist), "utf8");
const index = !robots.includes("Disallow: /\n");
const sitemap = new JSDOM(
  await readFile(new URL("sitemap.xml", dist), "utf8"),
  { contentType: "application/xml" },
);
const urls = [...sitemap.window.document.querySelectorAll("loc")].map(
  (node) => node.textContent,
);
assert.equal(urls.length, index ? Object.keys(publicPages).length : 0);
let origin;
for (const route of Object.keys(pageTitles)) {
  const html = await readFile(
    new URL(route.slice(1) + (route === "/" ? "" : "/") + "index.html", dist),
    "utf8",
  );
  const dom = new JSDOM(html);
  const document = dom.window.document;
  const canonicals = document.querySelectorAll('link[rel="canonical"]');
  assert.equal(canonicals.length, 1, `${route}: canonical`);
  origin ||= new URL(canonicals[0].href).origin;
  assert.equal(canonicals[0].href, new URL(route, origin).href);
  assert.equal(document.querySelectorAll("title").length, 1);
  assert.ok(
    document.querySelector('meta[name="description"]').content.length > 30,
  );
  assert.ok(
    document
      .querySelector('meta[property="og:image"]')
      .content.endsWith("/social-card.png"),
  );
  const isPublic = Boolean(publicPages[route]);
  assert.equal(
    document.querySelector('meta[name="robots"]').content.startsWith("index,"),
    index && isPublic,
  );
  if (isPublic)
    assert.ok(document.querySelector("#root h1"), `${route}: static heading`);
  assert.doesNotMatch(
    html,
    /mongodb(?:\+srv)?:\/\/|-----BEGIN .*PRIVATE KEY-----/,
  );
  dom.window.close();
}
assert.ok(urls.every((url) => new URL(url).origin === origin));
for (const route of adminRedirectPaths) {
  const file = route.slice(1) + (route.endsWith(".html") ? "" : "/index.html");
  const dom = new JSDOM(await readFile(new URL(file, dist), "utf8"));
  const document = dom.window.document;
  assert.equal(
    document.querySelector('meta[name="robots"]').content,
    "noindex, nofollow",
    route,
  );
  assert.equal(
    document.querySelector('meta[http-equiv="refresh"]').content,
    `0;url=${PORTAL_ADMIN_URL}`,
    route,
  );
  assert.equal(document.querySelector("a").href, PORTAL_ADMIN_URL, route);
  assert.equal(document.querySelector("form"), null, route);
  dom.window.close();
}
const missing = new JSDOM(await readFile(new URL("404.html", dist), "utf8"));
assert.match(
  missing.window.document.querySelector('meta[name="robots"]').content,
  /^noindex/,
);
missing.window.close();
sitemap.window.close();
console.log(
  "Static release checks passed: public HTML, canonical URLs, robots, sitemap, social tags, private-page noindex and legacy admin redirects.",
);
