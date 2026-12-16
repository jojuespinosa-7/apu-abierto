const test = require("node:test");
const assert = require("node:assert/strict");
const { cargar } = require("./cargar");

const L = cargar(["crearMotor", "datosEjemplo", "calculaEstimacionDe", "congelaPUs", "puDeEstimacion", "revisaObra"]);
const cerca = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ${b}`);

function obra(extra = {}) {
  const S = L.datosEjemplo();
  Object.assign(S.obra, extra);
  S.estimaciones = {};
  const id = clave => Object.values(S.conceptos).find(c => c.clave === clave).id;
  return { S, id };
}
const puDe = S => { const M = L.crearMotor(S); return id => M.tarjeta(S.conceptos[id]).pu; };

test("carátula: IVA sobre importe − amortización y retención sobre importe", () => {
  const { S, id } = obra({ anticipo: 0.30, iva: 0.16, retencion: 0.005 });
  const e = { id: "e1", numero: 1, cantidades: { [id("MUR-01")]: 100 } };   // 100 m2 × 521.74 = 52,174
  S.estimaciones.e1 = e;
  const r = L.calculaEstimacionDe(S, e).resumen;
  cerca(r.importe, 52174);
  cerca(r.amortizacion, 15652.20);
  cerca(r.subtotal, 36521.80);
  cerca(r.iva, 5843.49);
  cerca(r.retencion, 260.87);
  cerca(r.neto, 36521.80 + 5843.49 - 260.87);
});

test("sin anticipo la carátula queda igual que antes", () => {
  const { S, id } = obra({ anticipo: 0, iva: 0.16 });
  const e = { id: "e1", numero: 1, cantidades: { [id("EXC-01")]: 10 } };
  S.estimaciones.e1 = e;
  const r = L.calculaEstimacionDe(S, e).resumen;
  cerca(r.iva, 370.13);
  cerca(r.neto, 2313.30 + 370.13);
});

test("la amortización nunca pasa del anticipo y se liquida al estimar todo", () => {
  const { S, id } = obra({ anticipo: 0.30 });
  const total = L.crearMotor(S).totalPresupuesto();
  const cons = Object.values(S.conceptos);
  // estimación 1: la mitad de todo; estimación 2: el resto
  S.estimaciones.e1 = { id: "e1", numero: 1, cantidades: Object.fromEntries(cons.map(c => [c.id, c.cantidadObra / 2])) };
  S.estimaciones.e2 = { id: "e2", numero: 2, cantidades: Object.fromEntries(cons.map(c => [c.id, c.cantidadObra / 2])) };
  const c1 = L.calculaEstimacionDe(S, S.estimaciones.e1), c2 = L.calculaEstimacionDe(S, S.estimaciones.e2);
  cerca(c1.anticipo.total, Math.round(total * 0.30 * 100) / 100);
  cerca(c1.resumen.amortizacion + c2.resumen.amortizacion, c1.anticipo.total);
  cerca(c2.anticipo.saldo, 0);
  // una aditiva estimada de más no amortiza por encima del anticipo
  S.estimaciones.e3 = { id: "e3", numero: 3, cantidades: { [id("EXC-01")]: 10 } };
  const c3 = L.calculaEstimacionDe(S, S.estimaciones.e3);
  assert.equal(c3.resumen.amortizacion, 0);
});

test("una estimación con PU fijo no cambia si después cambia un precio", () => {
  const { S, id } = obra();
  const e = { id: "e1", numero: 1, cantidades: { [id("MUR-01")]: 100 } };
  S.estimaciones.e1 = e;
  assert.equal(L.congelaPUs(e, puDe(S)), 1);
  const antes = L.calculaEstimacionDe(S, e).resumen.importe;
  Object.values(S.insumos).find(i => i.clave === "BLK-15").precio = 30;   // sube el block
  const c = L.calculaEstimacionDe(S, e);
  cerca(c.resumen.importe, antes);
  assert.equal(c.puCambiados, 1);
  // la siguiente estimación, sin PU fijo todavía, usa el precio nuevo
  const e2 = { id: "e2", numero: 2, cantidades: { [id("MUR-01")]: 10 } };
  S.estimaciones.e2 = e2;
  const c2 = L.calculaEstimacionDe(S, e2);
  cerca(c2.estimadoAnterior, antes);
  assert.ok(c2.filas.find(f => f.con.id === id("MUR-01")).pu > 521.74);
});

test("congelar no pisa un PU que ya estaba fijo", () => {
  const { S, id } = obra();
  const e = { id: "e1", numero: 1, cantidades: { [id("MUR-01")]: 5 }, pus: { [id("MUR-01")]: 500 } };
  assert.equal(L.congelaPUs(e, puDe(S)), 0);
  assert.equal(e.pus[id("MUR-01")], 500);
});

test("revisión: herramienta menor cobrada en Parámetros y en la tarjeta", () => {
  const { S, id } = obra({ herramientaMenor: 0.03 });
  S.conceptos[id("EXC-01")].comps.push({ tipo: "p", clave: "%MO-HM", descripcion: "Herramienta menor", seccion: "EQ", cantidad: 0.03 });
  const r = L.revisaObra(S, L.crearMotor);
  const p = r.problemas.find(x => x.id === "pct-doble");
  assert.ok(p, "debe avisar del cobro doble");
  assert.equal(p.items.length, 1);
  S.obra.herramientaMenor = 0;
  assert.ok(!L.revisaObra(S, L.crearMotor).problemas.some(x => x.id === "pct-doble"));
});

test("un extraordinario sin autorizar no entra a la estimación", () => {
  const { S, id } = obra();
  const ex = { id: "cx", clave: "EXT-01", descripcion: "Extra", unidad: "m3", partida: "EXTRAORDINARIOS", cantidadObra: 0,
    comps: S.conceptos[id("EXC-01")].comps, extra: { autorizado: false, cantidadSol: 5 } };
  S.conceptos.cx = ex;
  const e = { id: "e1", numero: 1, cantidades: { cx: 5, [id("EXC-01")]: 1 } };
  S.estimaciones.e1 = e;
  const c = L.calculaEstimacionDe(S, e);
  assert.ok(!c.filas.some(f => f.con.id === "cx"));
  assert.ok(Math.abs(c.resumen.importe - 231.33) < 0.005);
  assert.ok(L.revisaObra(S, L.crearMotor).problemas.some(p => p.id === "estimado-sin-autorizar"));
  ex.extra.autorizado = true; ex.cantidadObra = 5;
  assert.ok(L.calculaEstimacionDe(S, e).resumen.importe > 231.33 * 5);
});
