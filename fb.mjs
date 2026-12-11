// Facebook Page cross-posting. Active only when the token can see a Page (me/accounts).
// Never throws: a Facebook failure must not block Instagram. Returns a result or null.
const V = "v27.0";
const T = process.env.IG_TOKEN;
const PAGE_ID = process.env.FB_PAGE_ID || "";

async function call(path, params = {}, method = "GET", token = T) {
  const body = new URLSearchParams({ ...params, access_token: token });
  const u = `https://graph.facebook.com/${V}/${path}`;
  const r = method === "GET" ? await fetch(`${u}?${body}`) : await fetch(u, { method, body });
  const j = await r.json();
  if (j.error) throw new Error(`FB ${path}: ${j.error.message}`);
  return j;
}

let pageCache;
async function page() {
  if (pageCache !== undefined) return pageCache;
  try {
    const a = await call("me/accounts", { fields: "id,name,access_token" });
    pageCache = (PAGE_ID ? a.data.find((p) => p.id === PAGE_ID) : a.data[0]) || null;
  } catch { pageCache = null; }
  if (!pageCache) console.log("FB: no Page access on this token, skipping Facebook.");
  return pageCache;
}

async function safe(label, fn) {
  try { const p = await page(); if (!p) return null; const r = await fn(p); console.log("FB published", label, JSON.stringify(r)); return r; }
  catch (e) { console.log("FB failed", label, e.message); return { error: e.message }; }
}

export const fbStory = (imageUrl) => safe("story", async (p) => {
  const photo = await call(`${p.id}/photos`, { url: imageUrl, published: "false" }, "POST", p.access_token);
  return call(`${p.id}/photo_stories`, { photo_id: photo.id }, "POST", p.access_token);
});

export const fbReel = (videoUrl, caption) => safe("reel", async (p) => {
  const s = await call(`${p.id}/video_reels`, { upload_phase: "start" }, "POST", p.access_token);
  const up = await fetch(`https://rupload.facebook.com/video-upload/${V}/${s.video_id}`, {
    method: "POST", headers: { Authorization: `OAuth ${p.access_token}`, file_url: videoUrl },
  });
  if (!up.ok) throw new Error("FB reel upload " + up.status + " " + (await up.text()));
  return call(`${p.id}/video_reels`, { upload_phase: "finish", video_id: s.video_id, video_state: "PUBLISHED", description: caption }, "POST", p.access_token);
});

export const fbPhotos = (imageUrls, caption) => safe(imageUrls.length > 1 ? "album post" : "photo post", async (p) => {
  if (imageUrls.length === 1) return call(`${p.id}/photos`, { url: imageUrls[0], caption }, "POST", p.access_token);
  const ids = [];
  for (const url of imageUrls) ids.push((await call(`${p.id}/photos`, { url, published: "false" }, "POST", p.access_token)).id);
  const params = { message: caption };
  ids.forEach((id, i) => (params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id })));
  return call(`${p.id}/feed`, params, "POST", p.access_token);
});
