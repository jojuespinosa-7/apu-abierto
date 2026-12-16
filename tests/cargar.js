/* Carga los bloques <script id="..."> de index.html que no tocan la página (motor, factores, etc.)
   y regresa las funciones pedidas. Así las pruebas usan exactamente el código publicado. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const BLOQUES = ["util", "motor", "referencia", "sugerir", "factores", "obrafn", "revision", "ejemplo"];

function bloque(id) {
  const m = HTML.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) throw new Error("No encontré el bloque <script id=\"" + id + "\"> en index.html");
  return m[1];
}

function cargar(nombres) {
  const codigo = BLOQUES.map(bloque).join("\n;\n") + `\n;({ ${nombres.join(", ")} })`;
  return vm.runInNewContext(codigo, { console, Intl, Date, Math, JSON }, { filename: "index.html" });
}

module.exports = { cargar };
