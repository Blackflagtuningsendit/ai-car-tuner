// Minimal HTML -> Markdown conversion for "Markdown for Agents" content negotiation.
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "\u00a9", reg: "\u00ae", mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", middot: "\u00b7", trade: "\u2122" };

function decode(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => (n in ENTITIES ? ENTITIES[n] : m));
}

function abs(href, base) {
  try { return new URL(href, base).toString(); } catch { return href; }
}

export function htmlToMarkdown(html, baseUrl) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i);
  let s = html;
  const bodyMatch = s.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch) s = bodyMatch[1];
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<(script|style|noscript|svg|template|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<(input|link|meta)\b[^>]*>/gi, "");
  s = s.replace(/<img\b([^>]*)>/gi, (_, attrs) => {
    const src = (attrs.match(/\bsrc=["']([^"']+)["']/i) || [])[1];
    const alt = (attrs.match(/\balt=["']([^"']*)["']/i) || [])[1] || "";
    return src ? "![" + decode(alt) + "](" + abs(src, baseUrl) + ")" : "";
  });
  s = s.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_, attrs, inner) => {
    const href = (attrs.match(/\bhref=["']([^"']*)["']/i) || [])[1];
    const text = inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!href || href === "#") return text;
    return text ? "[" + text + "](" + abs(decode(href), baseUrl) + ")" : "";
  });
  for (let n = 1; n <= 6; n++) {
    const re = new RegExp("<h" + n + "\\b[^>]*>([\\s\\S]*?)<\\/h" + n + ">", "gi");
    s = s.replace(re, (_, inner) => "\n\n" + "#".repeat(n) + " " + inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() + "\n\n");
  }
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
    const t = inner.replace(/<[^>]+>/g, "").trim();
    return t ? "**" + t + "**" : "";
  });
  s = s.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
    const t = inner.replace(/<[^>]+>/g, "").trim();
    return t ? "*" + t + "*" : "";
  });
  s = s.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, inner) => "\u0060" + inner.replace(/<[^>]+>/g, "") + "\u0060");
  s = s.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => "\n\n> " + inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() + "\n\n");
  s = s.replace(/<li\b[^>]*>/gi, "\n- ");
  s = s.replace(/<\/li>/gi, "");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<hr\s*\/?>/gi, "\n\n---\n\n");
  s = s.replace(/<tr\b[^>]*>/gi, "\n");
  s = s.replace(/<\/(td|th)>/gi, " | ");
  s = s.replace(/<\/(p|div|section|article|header|footer|main|nav|ul|ol|table|thead|tbody|form|figure|figcaption|dl|dd|dt|h[1-6])>/gi, "\n\n");
  s = s.replace(/<(p|div|section|article|header|footer|main|nav|ul|ol|table|form)\b[^>]*>/gi, "\n");
  s = s.replace(/<[^>]+>/g, "");
  s = decode(s);
  s = s.split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).join("\n");
  s = s.replace(/\n{3,}/g, "\n\n").trim();
  let head = "";
  if (titleMatch) head += "# " + decode(titleMatch[1].trim()) + "\n\n";
  if (descMatch) head += "> " + decode(descMatch[1].trim()) + "\n\n";
  if (titleMatch && s.startsWith("# " + decode(titleMatch[1].trim()))) head = descMatch ? "> " + decode(descMatch[1].trim()) + "\n\n" : "";
  return head + s + "\n";
}

export function wantsMarkdown(request) {
  const accept = request.headers.get("accept") || "";
  return accept.split(",").some((part) => part.trim().toLowerCase().startsWith("text/markdown"));
}

export function addVaryAccept(response) {
  const headers = new Headers(response.headers);
  const vary = headers.get("vary");
  if (!vary) headers.set("vary", "Accept");
  else if (!vary.split(",").some((v) => v.trim().toLowerCase() === "accept") && vary.trim() !== "*") headers.set("vary", vary + ", Accept");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
