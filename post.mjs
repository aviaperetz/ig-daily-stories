// Posts the story that is due now (scheduled time passed within the last 6h, not yet posted).
// Env: IG_TOKEN, IG_USER_ID, IMAGE_BASE (public base URL of stories/), DRY=1 to only print.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fbStory } from "./fb.mjs";

const V = "v27.0";
const { IG_TOKEN, IG_USER_ID = "17841474439041228", IMAGE_BASE, DRY } = process.env;
const stories = JSON.parse(readFileSync("stories.json", "utf8"));
const posted = existsSync("posted.json") ? JSON.parse(readFileSync("posted.json", "utf8")) : {};
const now = Date.now();
const due = stories.find((s) => !posted[s.id] && Date.parse(s.at) <= now && now - Date.parse(s.at) < 6 * 3600e3);
if (!due) { console.log("Nothing due."); process.exit(0); }

const urls = due.frames ? due.frames.map((_, i) => `${IMAGE_BASE}/${due.id}-${i + 1}.jpg`) : [`${IMAGE_BASE}/${due.id}.jpg`];
console.log("Due:", due.id, due.il, urls.join(" "));
if (DRY) process.exit(0);

async function graph(path, params = {}, method = "GET") {
  const body = new URLSearchParams({ ...params, access_token: IG_TOKEN });
  const url = `https://graph.facebook.com/${V}/${path}`;
  const r = method === "GET" ? await fetch(`${url}?${body}`) : await fetch(url, { method, body });
  const j = await r.json();
  if (j.error) throw new Error(`${path}: ${j.error.message}`);
  return j;
}

const ids = [], fb = [];
for (const image_url of urls) {
  const c = await graph(`${IG_USER_ID}/media`, { media_type: "STORIES", image_url }, "POST");
  for (let i = 0; i < 30; i++) {
    const st = await graph(c.id, { fields: "status_code" });
    if (st.status_code === "FINISHED") break;
    if (st.status_code === "ERROR") throw new Error("container error");
    await new Promise((r) => setTimeout(r, 3000));
  }
  const p = await graph(`${IG_USER_ID}/media_publish`, { creation_id: c.id }, "POST");
  ids.push(p.id); console.log("Published frame", image_url, p.id);
  fb.push(await fbStory(image_url));
  await new Promise((r) => setTimeout(r, 5000));
}
posted[due.id] = { media_ids: ids, fb, at: new Date().toISOString() };
writeFileSync("posted.json", JSON.stringify(posted, null, 1));
console.log("Published story", due.id, ids.length, "frames");
