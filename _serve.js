const http = require("http");
const fs = require("fs");
const path = require("path");
const root = __dirname;
const types = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".md": "text/plain; charset=utf-8"
};
http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";
  if (urlPath.endsWith("/")) urlPath += "index.html";
  let file = path.join(root, path.normalize(urlPath).replace(/^(\.\.[/\\])+/, ""));
  if (file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    file = path.join(file, "index.html");
  }
  if (file.startsWith(root) && !path.extname(file) && (!fs.existsSync(file) || !fs.statSync(file).isFile())) {
    const html = file + ".html";
    if (fs.existsSync(html) && fs.statSync(html).isFile()) file = html;
  }
  if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
  fs.createReadStream(file).pipe(res);
}).listen(8765, "127.0.0.1", () => console.log("listening"));
