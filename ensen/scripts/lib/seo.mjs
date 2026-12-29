// 検索エンジン・SNS 向けの情報（canonical・OGP・構造化データ・sitemap・robots）と、外部サービスの設定。
// 外部サービスの値は data/meta/site.json に入れる。空なら、その機能はページに出ない。
import { esc, SITE_NAME } from "./html.mjs";

export const siteConfig = (model) => model.db.meta.site || {};

// ページの公開 URL。index.html は末尾の / にそろえる
export function pageUrl(base, path) {
  return base + path.replace(/(^|\/)index\.html$/, "$1");
}

// 「{{castle:x|表示名}}」を文字だけにする
export function plainText(model, s) {
  return String(s ?? "")
    .replace(/\{\{([a-z_]+:[a-z0-9-]+)(?:\|([^}]*))?\}\}/g, (_, ref, label) => label || model.get(ref)?.name || model.get(ref)?.title || "")
    .replace(/\s+/g, " ").trim();
}

export function clip(s, n = 120) {
  const a = [...s];
  return a.length <= n ? s : a.slice(0, n - 1).join("") + "…";
}

export function summary(model, lead, paras) {
  return clip(lead + plainText(model, (paras || []).map((p) => p.p || "").join("")));
}

export const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

export function headTags(ctx, { path, fullTitle, description, breadcrumbs, noindex, article }) {
  const cfg = siteConfig(ctx.model), base = cfg.base_url;
  const out = [];
  if (ctx.preview || noindex) out.push(`<meta name="robots" content="noindex${ctx.preview ? "" : ",follow"}">`);
  out.push(`<meta property="og:site_name" content="${esc(SITE_NAME)}">`, `<meta property="og:locale" content="ja_JP">`,
    `<meta property="og:type" content="${article ? "article" : "website"}">`,
    `<meta property="og:title" content="${esc(fullTitle)}">`, `<meta property="og:description" content="${esc(description)}">`,
    `<meta name="twitter:card" content="summary_large_image">`);
  if (base && path) {
    const url = pageUrl(base, path);
    if (path !== "404.html") out.push(`<link rel="canonical" href="${esc(url)}">`, `<meta property="og:url" content="${esc(url)}">`);
    out.push(`<meta property="og:image" content="${esc(base)}assets/img/ogp.png">`, `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`, `<meta property="og:image:alt" content="${esc(SITE_NAME)}">`);
    if (path === "index.html") out.push(jsonLd({ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url }));
    if (breadcrumbs.length) {
      const items = [["index.html", "トップ"], ...breadcrumbs];
      out.push(jsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([h, name], i) => ({
        "@type": "ListItem", position: i + 1, name,
        item: h ? new URL(i === 0 ? "index.html" : h, i === 0 ? base : base + path).href.replace(/index\.html$/, "") : url })) }));
    }
  }
  if (!ctx.preview && path === "index.html" && cfg.search_console_verification) out.push(`<meta name="google-site-verification" content="${esc(cfg.search_console_verification)}">`);
  if (!ctx.preview && cfg.ga4_id) {
    out.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(cfg.ga4_id)}"></script>`,
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config",${JSON.stringify(cfg.ga4_id)},{allow_google_signals:false,allow_ad_personalization_signals:false});</script>`);
  }
  return out.join("\n");
}

// 誤り報告フォームの URL。{title} {url} をそのページの内容に置きかえる
export function reportUrl(ctx, { path, title }) {
  const cfg = siteConfig(ctx.model);
  if (!cfg.report_form_url) return "";
  const enc = encodeURIComponent;
  return cfg.report_form_url.replaceAll("{title}", enc(title)).replaceAll("{url}", enc(pageUrl(cfg.base_url || "", path)));
}

export function sitemap(base, pages) {
  const urls = pages.filter((p) => !p.noindex && p.path !== "404.html")
    .map((p) => `<url><loc>${esc(pageUrl(base, p.path))}</loc>${p.updated ? `<lastmod>${p.updated}</lastmod>` : ""}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export function configErrors(cfg = {}) {
  const e = [], u = /^https:\/\/[^\s"<>]+$/;
  if (cfg.base_url && !/^https:\/\/[^\s"<>]+\/$/.test(cfg.base_url)) e.push("base_url は https:// で始まり / で終わる形にしてください");
  if (cfg.ga4_id && !/^G-[A-Z0-9]+$/.test(cfg.ga4_id)) e.push("ga4_id は G- で始まる測定IDにしてください");
  if (cfg.search_console_verification && !/^[\w-]+$/.test(cfg.search_console_verification)) e.push("search_console_verification は確認タグの content の値だけにしてください");
  for (const k of ["contact_form_url", "report_form_url"]) if (cfg[k] && !u.test(cfg[k])) e.push(`${k} は https:// の URL にしてください`);
  return e;
}
