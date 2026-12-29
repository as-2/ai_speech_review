// Make a self-contained offline copy of the reader with no network dependencies.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const text = (file) => readFileSync(file, "utf8");
const data = (file, mime) =>
  "data:" + mime + ";base64," + readFileSync(file).toString("base64");
const inlineCSS = (file) =>
  text(file).replace(
    /url\(["']?(assets\/[^"')]+)["']?\)/g,
    (_, file) => "url(" + data(file, "font/woff2") + ")",
  );
const licenses = ["dm-sans", "lora", "lucide"]
  .map((name) => text("assets/" + name + "-LICENSE.txt"))
  .join("\n");
const html = text("index.html")
  .replace(
    /<link rel="stylesheet" href="(fonts|style)\.css"\s*\/?>/g,
    (_, name) => "<style>" + inlineCSS(name + ".css") + "</style>",
  )
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, file) => "<script>\n" + text(file) + "\n</script>",
  )
  .replaceAll("assets/berlin.svg", data("assets/berlin.svg", "image/svg+xml"))
  .replaceAll("assets/logo-de.svg", data("assets/logo-de.svg", "image/svg+xml"))
  .replaceAll(
    "assets/tutor-de.svg",
    data("assets/tutor-de.svg", "image/svg+xml"),
  )
  .replaceAll("assets/tutor.svg", data("assets/tutor.svg", "image/svg+xml"))
  .replaceAll("assets/yo.svg", data("assets/yo.svg", "image/svg+xml"))
  .replaceAll("assets/logo.svg", data("assets/logo.svg", "image/svg+xml"))
  .replaceAll("assets/madrid.svg", data("assets/madrid.svg", "image/svg+xml"))
  .replace(
    "</head>",
    () => "<!--\n" + licenses.replaceAll("--", "- -") + "\n-->\n</head>",
  );
mkdirSync("dist", { recursive: true });
writeFileSync("dist/Habla.html", html);
