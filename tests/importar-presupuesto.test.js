/* Lectura de un presupuesto en PDF (catálogo sin tarjetas). Las páginas se arman a mano con
   fragmentos {s, x, y, w} como los que entrega pdf.js, con el acomodo de un presupuesto real:
   clave a la izquierda, descripción en varios renglones, unidad, cantidad, P.U., importe y %. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const bloque = id => HTML.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
const IMP = vm.runInNewContext(["util", "motor", "importador"].map(bloque).join("\n;\n") + "\n;IMP", { console, Intl, Date, Math, JSON });

const it = (s, x, y) => ({ s, x, y, w: s.length * 4.4 });
function renglon(y, clave, desc, unidad, cant, pu, imp, pct) {
  const r = [];
  if (clave) r.push(it(clave, 44, y));
  r.push(it(desc, 105, y + 0.8));
  if (unidad) r.push(it(unidad, 284, y), it(cant, 341, y), it(pu, 395, y), it(imp, 452, y), it(pct, 521, y));
  return r;
}
function pagina(cuerpo, conEncabezado = true) {
  const p = [it("Página 1 de 1", 543, 764)];
  if (conEncabezado) p.push(it("Obra:", 82, 676.7), it("PAVIMENTACIÓN DE LA CALLE PRUEBA", 105, 678), it("Fecha:", 476, 676.7), it("10/12/2026", 506, 676.7),
    it("Lugar:", 79, 618.7), it(", IRAPUATO, GUANAJUATO", 105, 618.7), it("ART 45 A.IX RLOPySRM", 432, 618.4));
  p.push(it("Código", 60, 570), it("Concepto", 176, 570), it("Unidad", 288, 570), it("Cantidad", 330, 570), it("P. Unitario", 384, 570), it("Importe", 453, 570), it("%", 522, 570));
  return p.concat(cuerpo.flat(), [it("ADMINISTRADOR UNICO: ING. EJEMPLO", 200, 60)]);
}

const pags = [
  pagina([
    [it("PRELIMINARES", 44, 555)],
    renglon(540, "1.1", "Trazo y nivelación del terreno con equipo", "m2", "1,250.0000", "$12.40", "$15,500.00", "1.00%"),
    [it("topográfico.", 105, 532)],
    renglon(520, "1.2", "Demolición de banqueta de concreto", "m3", "35.5000", "$410.00", "$14,555.00", "1.00%"),
    [it("TERRACERÍAS", 44, 500)],
    [it("UEC.UB.10.100.1155", 44, 480), it("m3", 284, 480), it("845.0900", 341, 480), it("$862.73", 401, 480), it("$729,084.50", 458, 480), it("3.24%", 524, 480),
      it("Capa Base Hidráulica, con material producto de la", 105, 480.8)],
    [it("trituración de roca sana.", 105, 472)],
  ]),
  pagina([
    renglon(540, "8.3", "Acarreo en camión en kilómetros subsecuentes al 1ro.", "m3-km", "138,815.5840", "$11.26", "$1,563,063.48", "6.94%"),
    [it("TOTAL DEL PRESUPUESTO MOSTRADO SIN IVA:", 20, 300), it("$2,322,202.98", 470, 300)],
    [it("IVA 16.00%", 20, 290), it("$371,552.48", 470, 290)],
    [it("TOTAL DEL PRESUPUESTO MOSTRADO:", 20, 280), it("$2,693,755.46", 470, 280)],
  ], false),
];

test("presupuesto en PDF: conceptos, partidas, claves largas y total del documento", () => {
  assert.equal(IMP.leerPDF(pags, "p.pdf").analisis.length, 0, "no son tarjetas de análisis");
  const L = IMP.leerPresupuestoPDF(pags, "p.pdf");
  const c = JSON.parse(JSON.stringify(L.analisis.map(x => [x.clave, x.unidad, x.cantidadObra, x.puDoc, x.partida])));
  assert.deepEqual(c, [
    ["1.1", "m2", 1250, 12.4, "PRELIMINARES"],
    ["1.2", "m3", 35.5, 410, "PRELIMINARES"],
    ["UEC.UB.10.100.1155", "m3", 845.09, 862.73, "TERRACERÍAS"],
    ["8.3", "m3-km", 138815.584, 11.26, "TERRACERÍAS"],
  ]);
  assert.equal(L.analisis[0].descripcion, "Trazo y nivelación del terreno con equipo topográfico.");
  assert.equal(L.analisis[2].descripcion, "Capa Base Hidráulica, con material producto de la trituración de roca sana.");
  assert.ok(!L.analisis.some(x => /ADMINISTRADOR/.test(x.descripcion)), "el pie de página no se pega a la descripción");
  assert.equal(L.encabezado.obra, "PAVIMENTACIÓN DE LA CALLE PRUEBA");
  assert.equal(L.encabezado.lugar, "IRAPUATO, GUANAJUATO");
  assert.equal(L.encabezado.fecha, "2026-12-10");
  assert.equal(L.presupuesto.totalDoc, 2322202.98);
  assert.equal(L.presupuesto.ivaDoc, 371552.48);
  assert.equal(L.avisos.length, 0, L.avisos.join(" · "));

  // la obra creada reproduce cada importe y el total del documento
  const res = IMP.importar([L], { fuente: "p.pdf" });
  assert.equal(res.verificacion.iguales, 4);
  assert.equal(Math.round(res.verificacion.total * 100) / 100, 2322202.98);
  assert.equal(res.presupuesto.totalDoc, 2322202.98);
  assert.equal(res.presupuesto.partidas, 2);
  const conceptos = Object.values(res.datos.conceptos);
  assert.ok(conceptos.every(k => k.comps.length === 1 && k.comps[0].tipo === "a"));
  assert.ok(Object.values(res.datos.auxiliares).every(a => a.comps.length === 0 && a.clave.startsWith("PU-")));
});

test("presupuesto en PDF: avisa si cantidad × P.U. no da el importe", () => {
  const malo = [pagina([renglon(540, "9.9", "Concepto con importe mal", "pza", "3.0000", "$100.00", "$310.00", "1%")])];
  const L = IMP.leerPresupuestoPDF(malo, "m.pdf");
  assert.equal(L.analisis.length, 1);
  assert.match(L.avisos[0], /9\.9/);
});
