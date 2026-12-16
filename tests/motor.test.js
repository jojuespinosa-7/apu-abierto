const test = require("node:test");
const assert = require("node:assert/strict");
const { cargar } = require("./cargar");

const L = cargar(["crearMotor", "datosEjemplo", "calculaFSR", "fsrCategoria", "calculaCostoHorario", "revisaObra", "leeNumero", "fechaLocal",
  "calculaEstimacionDe", "congelaPUs", "puDeEstimacion", "OBRA_DEFAULT"]);
const cerca = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} no es ${b}`);

test("tarjetas de la obra de ejemplo (cuadran con el cálculo a mano)", () => {
  const S = L.datosEjemplo(), M = L.crearMotor(S);
  const pu = Object.fromEntries(Object.values(S.conceptos).map(c => [c.clave, M.tarjeta(c).pu]));
  assert.equal(pu["LOS-01"], 3857.82);
  assert.equal(pu["MUR-01"], 521.74);
  assert.equal(pu["EXC-01"], 231.33);
  const t = M.tarjeta(Object.values(S.conceptos).find(c => c.clave === "LOS-01"));
  cerca(t.cd, 3076.8215, 1e-6);   // concreto 2339.6965 + cuadrilla 492.50 + equipo 220 + HM 14.775 + ES 9.85
  cerca(M.totalPresupuesto(), 354438.50);
});

test("un auxiliar que se contiene a sí mismo marca error", () => {
  const S = L.datosEjemplo();
  const aux = Object.values(S.auxiliares).find(a => a.clave === "AUX-C250");
  aux.comps.push({ tipo: "a", ref: aux.id, cantidad: 1 });
  const M = L.crearMotor(S);
  assert.throws(() => M.tarjeta(Object.values(S.conceptos).find(c => c.clave === "LOS-01")), /Ciclo/);
  const r = L.revisaObra(S, L.crearMotor);
  assert.ok(r.problemas.some(p => p.id === "calculo"));
});

test("factor de salario real con los valores por omisión (art. 191)", () => {
  const r = L.calculaFSR({});
  assert.equal(r.tp, 383);
  assert.equal(r.tl, 294);
  cerca(r.fsr, 1.6284, 1e-4);
  const sm = L.fsrCategoria({}, 315.04);
  cerca(sm.cv, 0.0315, 1e-9);           // salario mínimo: cesantía 3.150 %
  assert.ok(sm.obreraPorPatron);
});

test("costo horario: cargos fijos según el Reglamento", () => {
  const r = L.calculaCostoHorario({ vad: 1000000, rescate: 0.2, ve: 10000, hea: 2000, tiie: 0.06, puntos: 0.04, seguro: 0.03, ko: 0.6 });
  cerca(r.partes.D, (800000) / 10000);                       // (Vm − Vr) / Ve
  cerca(r.partes.Im, (1000000 + 200000) * 0.10 / 4000);      // (Vm + Vr) i / 2Hea
  cerca(r.partes.Sm, (1000000 + 200000) * 0.03 / 4000);
  cerca(r.partes.Mn, 0.6 * 80);
  assert.equal(r.errores.length, 0);
});

test("números escritos con coma decimal o separador de miles", () => {
  const n = L.leeNumero;
  assert.equal(n("45,5"), 45.5);
  assert.equal(n("0,75"), 0.75);
  assert.equal(n("1,500"), 1500);
  assert.equal(n("0,500"), 0.5);
  assert.equal(n("1,234.56"), 1234.56);
  assert.equal(n("1.234,56"), 1234.56);
  assert.equal(n("12,345,678"), 12345678);
  assert.equal(n("$ 1 500.00"), 1500);
  assert.equal(n("16%"), 16);
  assert.equal(n("-3,5"), -3.5);
  assert.equal(n(""), null);
  assert.ok(Number.isNaN(n("abc")));
  assert.ok(Number.isNaN(n("1,2,3")));
  assert.ok(Number.isNaN(n("1.2.3")));
});

test("la fecha de hoy es la local, no la de Greenwich", () => {
  const noche = new Date(2026, 11, 16, 23, 30);   // 16 dic, 11:30 pm hora local
  assert.equal(L.fechaLocal(noche), "2026-12-16");
});
