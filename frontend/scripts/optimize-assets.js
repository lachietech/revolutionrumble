import sharp from "sharp";
import { fileURLToPath } from "node:url";

const asset = (name) =>
  fileURLToPath(new URL(`../public/static/images/${name}`, import.meta.url));
await sharp(asset("whitebghighres.png"))
  .resize({ width: 1100, withoutEnlargement: true })
  .webp({ quality: 85 })
  .toFile(asset("rumble-logo.webp"));
await sharp(asset("whitebghighres.png"))
  .resize({ width: 160, withoutEnlargement: true })
  .webp({ quality: 85 })
  .toFile(asset("rumble-logo-small.webp"));
const logo = await sharp(asset("whitebghighres.png"))
  .resize({ width: 750, height: 370, fit: "inside" })
  .png()
  .toBuffer();
const background = Buffer.from(
  '<svg width="1200" height="630"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#192b3b"/><stop offset="1" stop-color="#315b73"/></linearGradient></defs><rect width="1200" height="630" fill="url(#bg)"/></svg>',
);
await sharp(background)
  .composite([{ input: logo, gravity: "center" }])
  .png()
  .toFile(asset("social-card.png"));
console.log("Generated optimized tour logos and social sharing image.");
