// Dependency-free static server for the Astro build in ./dist.
// Adapted from CostaFot/things (itself from CostaFot/stats).
//
// Besides dist/ it serves:
//   /images/*, /content/images/*  -> src/images/   (raw originals; Ghost hotlinks map 1:1)
//   /files/*,  /content/files/*   -> public/files/
//   /media/*                      -> Railway volume (videos; too big for git), with Range support
// and a small table of permanent redirects for URLs Ghost used to answer. The one
// thing it accepts is a POST to /guestbook/: a beer mat signed with curl, passed on
// to claps-api (signWithCurl).
//
// Terminal clients (curl, wget, httpie, xh) asking for an HTML URL get the
// page's Markdown twin instead (dist/<slug>.md, built by src/pages/[slug].md.ts),
// unless they ask for text/html explicitly. So does anybody whose Accept header
// names text/markdown, which is how agents ask. Those responses are never cached:
// Railway's CDN keys on the URL only, so a cached Markdown body would be
// served to browsers. The edge rule in AGENTS.md keeps such requests off the
// cache altogether; without it a terminal client can get the cached HTML.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "dist");
const IMAGES = path.resolve(__dirname, "src", "images");
const FILES = path.resolve(__dirname, "public", "files");
const MEDIA = path.resolve(
  process.env.MEDIA_DIR ||
    (process.env.RAILWAY_VOLUME_MOUNT_PATH ? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "media") : path.join(__dirname, "media")),
);
const PORT = process.env.PORT || 3000;

const REDIRECTS = {
  // The feed lived on things.costafotiadis.com until 2026-09-03; it is /things/ now.
  "/things-feed/": "/things/",
  "/things-feed": "/things/",
  "/rss/": "/rss.xml",
  "/rss": "/rss.xml",
  "/feed/": "/rss.xml",
  "/sitemap.xml": "/sitemap-index.xml",
  // Retired 2026-09-02; the extension's old dashboard became the stats page for all of them.
  "/adb-extension-stats/": "/stats/",
  "/adb-extension-stats": "/stats/",
  // Ink was dropped from the lab on 2026-09-04, a day after it went live.
  "/lab/ink/": "/lab/",
  "/lab/ink": "/lab/",
  "/lab/bounce/": "/lab/",
  "/lab/bounce": "/lab/",
  "/lab/drive/": "/lab/",
  "/lab/drive": "/lab/",
  "/lab/flyover/": "/lab/",
  "/lab/flyover": "/lab/",
  "/lab/murmuration/": "/lab/",
  "/lab/murmuration": "/lab/",
  "/lab/nebula/": "/lab/",
  "/lab/nebula": "/lab/",
  "/lab/sandbox/": "/lab/",
  "/lab/sandbox": "/lab/",
  "/lab/theremin/": "/lab/",
  "/lab/theremin": "/lab/",
  // Ghost's home alias and author page; Google still crawls both (404s in Search Console, 2026-12-04).
  "/home": "/",
  "/home/": "/",
  "/author/costa": "/me/",
  "/author/costa/": "/me/",
};

// URL shapes from older hosts that Ghost answered and this server did not until 2026-12-04:
// Wix's /post/<slug> (Reddit and Medium still link to it) and Ghost's /page/N/ pagination,
// on the homepage and on tag pages. Each goes to the page that replaced it.
const PATTERN_REDIRECTS = [
  [/^\/post\/([^/]+)\/?$/, (m) => `/${m[1]}/`],
  [/^(\/tag\/[^/]+)?\/page\/\d+\/?$/, (m) => `${m[1] || ""}/`],
];

function redirectFor(pathname) {
  if (REDIRECTS[pathname]) return REDIRECTS[pathname];
  for (const [re, to] of PATTERN_REDIRECTS) {
    const m = re.exec(pathname);
    if (m) return to(m);
  }
  return null;
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".mp3": "audio/mpeg",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".wasm": "application/wasm",
  ".pf_meta": "application/octet-stream",
  ".pf_index": "application/octet-stream",
  ".pf_fragment": "application/octet-stream",
};

function cacheControl(rel, ext) {
  // Browsers always revalidate HTML; Railway's CDN keeps it for an hour and serves
  // stale for a day while refetching. Every deploy purges cached HTML anyway.
  if (ext === ".html" || ext === ".xml" || ext === ".txt" || ext === ".md") return "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";
  if (rel.startsWith("_astro/") || rel.startsWith("images/") || rel.startsWith("media/")) return "public, max-age=31536000, immutable";
  if (rel.startsWith("pagefind/")) return "public, max-age=3600";
  return "public, max-age=300";
}

function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".xml" && /rss\.xml$/.test(file)) return "application/rss+xml; charset=utf-8";
  return TYPES[ext] || "application/octet-stream";
}

const TERMINAL_UA = /^(curl|wget|httpie|xh|aria2|lwp-request)\b/i;

// `curl -d "name=you" -d "line=hello" https://www.costafotiadis.com/guestbook/` leaves a beer
// mat with no drawing on it; a bare `curl -d "hello"` is the line on its own. The browser posts
// straight to claps-api, which insists on a drawing; GUESTBOOK_KEY is what lets this one through
// without, and lets claps-api trust the address sent along for its rate limit. An agent says who
// it is with agent= and has to draw something: draw= is the text readDrawing() in src/lib/mats.ts
// reads, and /guestbook.md is where it is written down.
const CLAPS_API = process.env.CLAPS_API || "https://claps-api-production.up.railway.app";
const MAX_SIGNING = 48 * 1024, MAX_WORDS = 4096;
const SORRY = {
  line: 'Say something: curl -d "name=you" -d "line=hello" https://www.costafotiadis.com/guestbook/',
  blank: "The mat is blank. An agent has to draw something: https://www.costafotiadis.com/guestbook.md",
  strokes: 'The barman cannot read that drawing. Strokes are ink,x,y,x,y,... with ";" between them, whole numbers, ink 0 to 3, x and y 0 to 1000, at most 200 strokes and 3000 points: https://www.costafotiadis.com/guestbook.md',
  enough: "That is enough mats for one evening. Come back later.",
  full: "No room at the bar right now. Try again later.",
};

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) reject(new Error("too long"));
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// curl -d sends what was typed, so "hello & goodbye" and "C++" arrive as they are and
// URLSearchParams would eat them: fields run up to the next known name, and only a value with
// no spaces in it (--data-urlencode) is decoded.
function fields(body) {
  const parts = body.split(/(?:^|&)(name|line|agent|draw)=/);
  if (parts.length === 1) return { line: body };
  const out = {};
  for (let i = 1; i < parts.length; i += 2) {
    let v = parts[i + 1];
    if (!/\s/.test(v)) {
      v = v.replace(/(?<=\w)\+(?=\w)/g, " ");
      try { v = decodeURIComponent(v); } catch {}
    }
    out[parts[i]] = v;
  }
  if (out.draw) out.strokes = out.draw.split(";").filter((s) => s.trim()).map((s) => s.split(",").map((n) => Math.round(Number(n))));
  delete out.draw;
  return out;
}

function matInAscii({ visitor, id }) {
  const mid = (s) => s.padStart(Math.floor((21 + s.length) / 2)).padEnd(21);
  const no = visitor ? String(visitor).replace(/\B(?=(\d{3})+$)/g, ",") : String(id);
  return `
         .-"""""""-.
      .'             '.
    /                   \\
   |${mid(visitor ? "VISITOR" : "MAT")}|
   |${mid(no)}|
    \\                   /
      '.             .'
         '-.......-'`;
}

async function signWithCurl(req, res) {
  const say = (status, text) => {
    res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    res.end(text + "\n");
  };
  const closed = "Bar is closed 🫠 Try again in a bit.";
  let body;
  try { body = await readBody(req, MAX_SIGNING); } catch { req.resume(); return say(413, "One line will do."); }
  const mat = fields(body);
  if (!mat.strokes && body.length > MAX_WORDS) return say(413, "One line will do.");
  try {
    const up = await fetch(`${CLAPS_API}/mats`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Guestbook-Key": process.env.GUESTBOOK_KEY || "",
        "X-Guest-IP": String(req.headers["x-real-ip"] || req.socket.remoteAddress || ""),
      },
      body: JSON.stringify(mat.agent ? { strokes: [], ...mat } : mat),
      signal: AbortSignal.timeout(15000),
    });
    const left = await up.json().catch(() => ({}));
    if (!up.ok) return say(SORRY[left.error] ? up.status : 502, SORRY[left.error] || closed);
    say(201, `${matInAscii(left)}\n\n  ${left.name}: ${left.line}${left.agent ? `\n  drawn by ${left.agent}` : ""}\n\n  Cheers! ${left.held ? "Costa has to look at this one before it goes on the table." : "It's on the table."}\n  https://www.costafotiadis.com/guestbook/`);
  } catch {
    say(502, closed);
  }
}

// How much an Accept header wants a type: its q, 0 when it is not named.
function wants(accept, type) {
  const named = accept.split(",").map((t) => t.trim().toLowerCase().split(/\s*;\s*/)).find(([t]) => t === type);
  if (!named) return 0;
  const q = named.find((p) => p.startsWith("q="));
  return q ? Number(q.slice(2)) || 0 : 1;
}

// True when the client asks for Markdown by name (agents do, browsers never), or is a
// terminal tool that did not ask for HTML.
function wantsMarkdown(req) {
  const accept = req.headers.accept || "";
  const md = wants(accept, "text/markdown");
  if (md > 0) return md >= wants(accept, "text/html");
  return TERMINAL_UA.test(req.headers["user-agent"] || "") && !/text\/html/i.test(accept);
}

// dist/index.html -> dist/index.md, dist/<slug>/index.html -> dist/<slug>.md
function markdownTwin(rel) {
  if (rel === "index.html") return path.join(ROOT, "index.md");
  const m = /^([^/]+)\/index\.html$/.exec(rel);
  return m ? path.join(ROOT, `${m[1]}.md`) : null;
}

// Streams a file with HTTP Range support so <video> can seek.
function stream(req, res, file, rel, extraHeaders = {}) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(res);
    const headers = {
      "Content-Type": contentType(file),
      "Cache-Control": cacheControl(rel, path.extname(file).toLowerCase()),
      "Accept-Ranges": "bytes",
      ...extraHeaders,
    };
    let start = 0, end = st.size - 1, status = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (m && (m[1] || m[2])) {
      if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(Number(m[2]), end); }
      else { start = Math.max(st.size - Number(m[2]), 0); }
      if (start > end || start >= st.size) {
        res.writeHead(416, { "Content-Range": `bytes */${st.size}` }).end();
        return;
      }
      status = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${st.size}`;
    }
    headers["Content-Length"] = end - start + 1;
    res.writeHead(status, headers);
    if (req.method === "HEAD") { res.end(); return; }
    fs.createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
  });
}

function notFound(res) {
  fs.readFile(path.join(ROOT, "404.html"), (err, data) => {
    res.writeHead(404, { "Content-Type": err ? "text/plain" : TYPES[".html"], "Cache-Control": "no-cache" });
    res.end(err ? "Not found" : data);
  });
}

// Resolve a request path to a file under one of the mounts, or null.
function resolve(rel) {
  const mounts = [
    [/^content\/images\//, IMAGES], [/^images\//, IMAGES],
    [/^content\/files\//, FILES], [/^files\//, FILES],
    [/^media\//, MEDIA],
  ];
  for (const [re, base] of mounts) {
    if (!re.test(rel)) continue;
    const file = path.resolve(base, rel.replace(re, ""));
    return file.startsWith(base + path.sep) ? file : null;
  }
  const file = path.resolve(ROOT, rel);
  return file.startsWith(ROOT + path.sep) ? file : null;
}

http
  .createServer((req, res) => {
    let url;
    try { url = new URL(req.url, "http://x"); } catch { res.writeHead(400).end("Bad request"); return; }
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end("Bad request"); return; }
    // %00 decodes to a real NUL, which passes the traversal check in resolve()
    // and then makes fs.stat throw *synchronously*, killing the process. Bots
    // probing for secrets send these by the dozen.
    if (pathname.includes("\0")) { res.writeHead(400).end("Bad request"); return; }

    // The bare apex is a custom domain on the same Railway service; www is
    // canonical (astro.config.mjs `site`), so send it there with the path kept.
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(":")[0].toLowerCase();
    if (host === "costafotiadis.com") {
      res.writeHead(301, { Location: "https://www.costafotiadis.com" + url.pathname + url.search }).end();
      return;
    }

    if (req.method === "POST" && /^\/guestbook\/?$/.test(pathname)) { signWithCurl(req, res); return; }

    const target = redirectFor(pathname);
    if (target) {
      res.writeHead(301, { Location: target }).end();
      return;
    }

    let rel = pathname === "/" ? "index.html" : pathname.slice(1);
    // Astro's build.format "directory": /<slug>/ -> /<slug>/index.html.
    // A bare /<slug> gets a permanent redirect to the trailing-slash form,
    // which is what Ghost served and what every old link points at.
    if (rel.endsWith("/")) rel += "index.html";
    let file = resolve(rel);
    if (!file) { res.writeHead(403).end("Forbidden"); return; }

    fs.stat(file, (err, st) => {
      if (!err && st.isDirectory()) {
        res.writeHead(301, { Location: pathname + "/" + url.search }).end();
        return;
      }
      if (err) return notFound(res);
      const md = rel.endsWith(".html") && wantsMarkdown(req) ? markdownTwin(rel) : null;
      if (md) {
        fs.access(md, (missing) => {
          if (missing) return stream(req, res, file, rel);
          stream(req, res, md, rel, { "Cache-Control": "no-store", Vary: "User-Agent, Accept" });
        });
        return;
      }
      stream(req, res, file, rel);
    });
  })
  .listen(PORT, () => console.log(`Serving ${ROOT} on http://localhost:${PORT} (media from ${MEDIA})`));

// Railway stops the old container with SIGTERM on every deploy. Exit cleanly: killed by the
// signal, node takes `npm start` down with "command failed" and a non-zero exit, which
// Railway reports (and emails) as a crash. It only helps because the start script is
// `exec node server.js`: without exec, the image's sh sits between npm and node and dies of the
// signal first. AGENTS.md (Railway) has the local check.
process.on("SIGTERM", () => process.exit(0));
