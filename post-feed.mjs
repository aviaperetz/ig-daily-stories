// Posts the feed item (reel / carousel / image) that is due now (within 6h, not yet posted).
// Env: IG_TOKEN, IG_USER_ID, REPO (owner/name). Logs to feed-posted.json.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fbReel, fbPhotos } from "./fb.mjs";

const V = "v27.0";
const { IG_TOKEN, IG_USER_ID = "17841474439041228", REPO = "aviaperetz/ig-daily-stories" } = process.env;
const items = JSON.parse(readFileSync("feed.json", "utf8"));
const log = existsSync("feed-posted.json") ? JSON.parse(readFileSync("feed-posted.json", "utf8")) : {};
const now = Date.now();
const due = items.find((s) => !log[s.id] && Date.parse(s.at) <= now && now - Date.parse(s.at) < 6 * 3600e3);
if (!due) { console.log("Feed: nothing due."); process.exit(0); }

const url = (m) => m.startsWith("R:")
  ? `https://github.com/${REPO}/releases/download/media/${m.slice(2)}`
  : `https://raw.githubusercontent.com/${REPO}/main/feed/${m}`;

async function graph(path, params = {}, method = "GET") {
  const body = new URLSearchParams({ ...params, access_token: IG_TOKEN });
  const u = `https://graph.facebook.com/${V}/${path}`;
  const r = method === "GET" ? await fetch(`${u}?${body}`) : await fetch(u, { method, body });
  const j = await r.json();
  if (j.error) throw new Error(`${path}: ${j.error.message}`);
  return j;
}
async function ready(id, tries = 100) {
  for (let i = 0; i < tries; i++) {
    const s = await graph(id, { fields: "status_code" });
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR") throw new Error("container error " + id);
    await new Promise((r) => setTimeout(r, 6000));
  }
  throw new Error("timeout " + id);
}

console.log("Feed due:", due.id, due.type, due.il);
let c;
if (due.type === "reel") {
  c = await graph(`${IG_USER_ID}/media`, { media_type: "REELS", video_url: url(due.media[0]), caption: due.caption, share_to_feed: "true" }, "POST");
} else if (due.media.length === 1) {
  c = await graph(`${IG_USER_ID}/media`, { image_url: url(due.media[0]), caption: due.caption }, "POST");
} else {
  const kids = [];
  for (const m of due.media) {
    const k = await graph(`${IG_USER_ID}/media`, { image_url: url(m), is_carousel_item: "true" }, "POST");
    await ready(k.id); kids.push(k.id);
  }
  c = await graph(`${IG_USER_ID}/media`, { media_type: "CAROUSEL", children: kids.join(","), caption: due.caption }, "POST");
}
await ready(c.id);
const p = await graph(`${IG_USER_ID}/media_publish`, { creation_id: c.id }, "POST");
const info = await graph(p.id, { fields: "permalink" });
const fb = due.type === "reel" ? await fbReel(url(due.media[0]), due.caption) : await fbPhotos(due.media.map(url), due.caption);
log[due.id] = { media_id: p.id, permalink: info.permalink, fb, at: new Date().toISOString() };
writeFileSync("feed-posted.json", JSON.stringify(log, null, 1));
console.log("Published", due.id, info.permalink);
