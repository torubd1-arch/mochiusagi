// サイト内リンクの確認
import fs from "node:fs";
import path from "node:path";

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

export function checkLinks(dir) {
  const files = walk(dir);
  const ids = new Map();
  const getIds = (f) => {
    if (!ids.has(f)) ids.set(f, new Set([...fs.readFileSync(f, "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
    return ids.get(f);
  };
  const broken = [];
  for (const f of files) {
    const html = fs.readFileSync(f, "utf8");
    for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const href = m[1].replace(/&amp;/g, "&");
      if (/^(https?:|mailto:|data:|javascript:)/.test(href)) continue;
      const [p, hash] = href.split("#");
      const clean = p.split("?")[0];
      const target = clean ? path.resolve(path.dirname(f), clean) : f;
      if (!fs.existsSync(target)) { broken.push({ from: path.relative(dir, f), href }); continue; }
      if (hash && target.endsWith(".html") && !getIds(target).has(hash)) broken.push({ from: path.relative(dir, f), href });
    }
  }
  return { broken, pages: files.length };
}
