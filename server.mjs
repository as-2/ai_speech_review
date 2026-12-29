// Local-only Markdown access. Preview mode serves the application assets only.
import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const preview = process.argv.includes("--preview");
const port = preview ? 3000 : Number(process.env.PORT || 3000);
const base = fileURLToPath(new URL("./", import.meta.url));
const vault =
  process.env.SPEECH_REPORTS_DIR ||
  join(homedir(), "Documents", "personal_vault", "languages", "ai_speaking");
const assets = new Set([
  "index.html",
  "style.css",
  "examples.js",
  "parser.js",
  "app.js",
  ...(await readdir(join(base, "assets"))).map((name) => "assets/" + name),
]);
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

async function reports(path, prefix = "") {
  const files = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
    const file = join(path, entry.name);
    if (entry.isDirectory())
      files.push(...(await reports(file, prefix + entry.name + "/")));
    else if (entry.isFile() && /\.(md|markdown)$/i.test(entry.name)) {
      files.push({
        name: prefix + entry.name,
        text: await readFile(file, "utf8"),
      });
    }
  }
  return files;
}

createServer(async (req, res) => {
  const send = (status, data = "") => {
    res.writeHead(status);
    res.end(data);
  };
  if (
    !preview &&
    !["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host)
  )
    return send(403);
  if (req.method !== "GET") return send(405);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'" +
      (preview ? "" : "; frame-ancestors 'none'"),
  );
  const name = req.url.split("?")[0].slice(1) || "index.html";
  try {
    if (!preview && name === "api/sessions") {
      if (
        req.headers["x-habla"] !== "reader" ||
        (req.headers["sec-fetch-site"] &&
          req.headers["sec-fetch-site"] !== "same-origin")
      )
        return send(403);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      try {
        return send(200, JSON.stringify(await reports(vault)));
      } catch (error) {
        if (error.code === "ENOENT") return send(200, "[]");
        throw error;
      }
    }
    if (!assets.has(name)) return send(404);
    res.setHeader("Content-Type", mime[extname(name)] || "text/plain");
    const content = await readFile(join(base, name));
    send(
      200,
      !preview && name === "index.html"
        ? content.toString().replace("<html ", '<html data-local="true" ')
        : content,
    );
  } catch (error) {
    console.error(error.message);
    send(500);
  }
}).listen(port, preview ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("Habla · http://127.0.0.1:" + port);
  if (!preview) console.log("Carpeta de lectura:", vault);
});
