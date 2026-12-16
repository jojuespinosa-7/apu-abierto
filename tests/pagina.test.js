const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

test("los scripts de la página compilan juntos y no repiten nombres globales", () => {
  const scripts = [...HTML.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="text\/plain")[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.ok(scripts.length > 5);
  // todos los <script> comparten el mismo ámbito global: un nombre repetido rompe la app entera
  assert.doesNotThrow(() => new vm.Script(scripts.join("\n;\n"), { filename: "index.html" }));
});
