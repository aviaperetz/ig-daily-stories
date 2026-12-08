// Renders stories.json -> stories/<id>.jpg (1080x1920) with headless Chrome. Local only.
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(".");
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const days = JSON.parse(readFileSync("stories.json", "utf8")).filter((d) => d.frames);
const stories = days.flatMap((d) => d.frames.map((f, i) => ({ body: "", kicker: "", ...f, id: `${d.id}-${i + 1}`, cta: i === d.frames.length - 1 ? d.cta || "" : "" })));
const u = (p) => pathToFileURL(resolve(root, p)).href;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>");
const BG = { beige: ["#F3EBDD", "#E9DCC6", "#26384D", "#5E93BF"], navy: ["#26384D", "#1c2a3a", "#F3EBDD", "#9CC3E0"], blue: ["#9CC3E0", "#5E93BF", "#26384D", "#F3EBDD"] };

for (const s of stories) {
  const photo = s.type === "photo";
  const [c1, c2, fg, accent] = photo ? ["#000", "#000", "#F3EBDD", "#9CC3E0"] : BG[s.bg];
  const html = `<!doctype html><html dir="rtl" lang="he"><head><meta charset="utf-8"><style>
@font-face{font-family:H;src:url(${u("src/Heebo-Bold.ttf")});font-weight:700}
@font-face{font-family:H;src:url(${u("src/Heebo-ExtraBold.ttf")});font-weight:800}
@font-face{font-family:H;src:url(${u("src/Heebo-Black.ttf")});font-weight:900}
*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden}
body{font-family:H;color:${fg};background:linear-gradient(160deg,${c1},${c2});position:relative}
.ph{position:absolute;inset:0;background:url(${photo ? u("src/photos/" + s.photo) : ""}) center 20%/cover}
.sh{position:absolute;inset:0;background:linear-gradient(180deg,rgba(38,56,77,0) 35%,rgba(38,56,77,.75) 58%,rgba(38,56,77,.96) 84%)}
.box{position:absolute;left:90px;right:90px;bottom:390px;${photo ? "" : "top:250px;display:flex;flex-direction:column;justify-content:center;"}}
.k{display:inline-block;font-weight:800;font-size:40px;letter-spacing:1px;color:${photo ? "#26384D" : fg};background:${photo ? "#9CC3E0" : "transparent"};${photo ? "padding:10px 30px;border-radius:40px" : `border-bottom:6px solid ${accent};padding-bottom:10px`};margin-bottom:44px;align-self:flex-start}
.t{font-weight:900;font-size:${photo ? 92 : 104}px;line-height:1.12;margin-bottom:40px}
.b{font-weight:700;font-size:${photo ? 50 : 56}px;line-height:1.45;opacity:.95}
.c{margin-top:60px;font-weight:800;font-size:44px;line-height:1.35;background:${photo ? "#F3EBDD" : fg};color:${photo ? "#26384D" : c1};padding:28px 40px;border-radius:28px;text-align:center}
.sig{position:absolute;bottom:310px;left:0;right:0;text-align:center;font-weight:700;font-size:32px;opacity:.7}
</style></head><body>${photo ? '<div class="ph"></div><div class="sh"></div>' : ""}
<div class="box">${s.kicker ? `<div class="k">${esc(s.kicker)}</div>` : ""}<div class="t">${esc(s.title)}</div>${s.body ? `<div class="b">${esc(s.body)}</div>` : ""}${s.cta ? `<div class="c">${esc(s.cta)}</div>` : ""}</div>
<div class="sig">אביה פרץ · פשוט להתחתן</div></body></html>`;
  writeFileSync(`stories/${s.id}.html`, html);
  const png = resolve(`stories/${s.id}.png`);
  execFileSync(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--force-device-scale-factor=1", "--window-size=1080,1920", "--virtual-time-budget=3000", `--screenshot=${png}`, u(`stories/${s.id}.html`)], { stdio: "ignore" });
  if (!existsSync(png)) throw new Error("render failed " + s.id);
  console.log("rendered", s.id);
}
