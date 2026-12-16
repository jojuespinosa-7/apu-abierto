const test = require("node:test");
const assert = require("node:assert/strict");
const { cargar } = require("./cargar");

const L = cargar(["sugiereTarjeta", "sugFactor", "sugParametros", "datosEjemplo", "crearMotor", "revisaObra"]);
const clave = (S, l) => l.ref ? (l.tipo === "i" ? S.insumos[l.ref] : S.auxiliares[l.ref]).clave : null;

test("conversión de unidades para ligar insumos del catálogo", () => {
  assert.equal(L.sugFactor("t", "kg"), 1000);
  assert.equal(L.sugFactor("kg", "ton"), 0.001);
  assert.equal(L.sugFactor("hr", "jor"), 1 / 8);
  assert.equal(L.sugFactor("m2", "m2"), 1);
  assert.equal(L.sugFactor("m3", "kg"), null);
});

test("lee f'c y espesor de la descripción", () => {
  assert.deepEqual({ ...L.sugParametros("Firme de 10 cm de espesor f'c=200 kg/cm2") }, { fc: 200, espesor: 10 });
  assert.deepEqual({ ...L.sugParametros("Aplanado e=2.5 cm") }, { espesor: 2.5 });
});

test("firme: plantilla ligada al catálogo y escalada al espesor", () => {
  const S = L.datosEjemplo();
  const ops = L.sugiereTarjeta(S, "Firme de concreto f'c=150 kg/cm2 de 8 cm de espesor", "m2");
  const op = ops.find(o => o.fuente === "plantilla");
  assert.match(op.titulo, /Firme/);
  const cem = op.lineas.find(l => clave(S, l) === "CEM-01");
  assert.ok(Math.abs(cem.cantidad - 0.31 * 0.08 * 1.05) < 1e-9);
  /* no hay cuadrilla «1 albañil + 2 peones»: se desglosa por persona, sin confundirla con CUA-01 */
  assert.ok(!op.lineas.some(l => clave(S, l) === "CUA-01"));
  const peon = op.lineas.find(l => clave(S, l) === "MO-PEO");
  assert.ok(Math.abs(peon.rendimiento - 25 * 10 / 8 / 2) < 1e-9);
  assert.ok(op.lineas.every(l => l.ref));      // todo existe en el catálogo de ejemplo
});

test("concepto parecido de la obra se propone primero", () => {
  const S = L.datosEjemplo();
  const ops = L.sugiereTarjeta(S, "Losa de concreto f'c=250 kg/cm2", "m3");
  assert.equal(ops[0].fuente, "obra");
  assert.match(ops[0].titulo, /LOS-01/);
  assert.equal(ops[0].lineas.length, 4);
  /* unidad distinta: no se propone la tarjeta de m3 */
  assert.ok(!L.sugiereTarjeta(S, "Losa de concreto f'c=250", "m2").some(o => o.fuente === "obra"));
});

test("lo que no está en el catálogo sale como insumo nuevo; unidad del concepto en toneladas", () => {
  const S = L.datosEjemplo();
  const op = L.sugiereTarjeta(S, "Acero de refuerzo fy=4200 en castillos", "ton")[0];
  const varilla = op.lineas.find(l => l.nuevo && /Varilla/.test(l.nuevo.descripcion));
  assert.equal(varilla.cantidad, 1070);       // 1.07 kg por kg = 1070 kg por tonelada
  const peon = op.lineas.find(l => clave(S, l) === "MO-PEO");
  assert.equal(peon.rendimiento, 0.25);       // 250 kg por jornada = 0.25 t
});

test("sin coincidencias no inventa nada", () => {
  assert.equal(L.sugiereTarjeta(L.datosEjemplo(), "Barandal de herrería", "m").length, 0);
});

test("un borrador IA sin revisar es error en Revisión", () => {
  const S = L.datosEjemplo();
  const c = Object.values(S.conceptos)[0];
  c.borradorIA = { fuente: "plantilla", titulo: "x", fecha: "2026-12-16" };
  assert.ok(L.revisaObra(S, L.crearMotor).problemas.some(p => p.id === "borrador-ia" && p.nivel === "error"));
  delete c.borradorIA;
  assert.ok(!L.revisaObra(S, L.crearMotor).problemas.some(p => p.id === "borrador-ia"));
});

test("Claude: el mensaje lleva el concepto, tarjetas parecidas y el catálogo", () => {
  const L2 = cargar(["sugPromptIA", "datosEjemplo"]);
  const p = L2.sugPromptIA(L2.datosEjemplo(), "Losa de concreto f'c=250", "m3");
  assert.match(p.user, /Concepto: Losa de concreto/);
  assert.match(p.user, /LOS-01 \(m3\)/);           // ejemplo propio
  assert.match(p.user, /CEM-01 \| MAT \| t \| Cemento/);
  assert.match(p.user, /CUA-02 \| CUADRILLA/);
  assert.match(p.system, /herramienta menor/);
});

test("Claude: la respuesta se liga al catálogo por clave y lo demás sale nuevo", () => {
  const L2 = cargar(["sugDeRespuestaIA", "datosEjemplo"]);
  const S = L2.datosEjemplo();
  const op = L2.sugDeRespuestaIA(S, { notas: "Supone acarreo a 20 m.", lineas: [
    { seccion: "MAT", clave: "cem-01", descripcion: "Cemento", unidad: "t", cantidad: 0.02, rendimiento: 0 },
    { seccion: "MO", clave: "CUA-01", descripcion: "Cuadrilla", unidad: "jor", cantidad: 0, rendimiento: 12 },
    { seccion: "EQ", clave: "", descripcion: "Cortadora de disco", unidad: "hr", cantidad: 0, rendimiento: 4 },
    { seccion: "MAT", clave: "", descripcion: "Malla electrosoldada 6x6-10/10", unidad: "m2", cantidad: 1.1, rendimiento: 0 },
    { seccion: "MAT", clave: "ARE-01", descripcion: "Arena", unidad: "m3", cantidad: 0, rendimiento: 0 },
  ] });
  assert.equal(op.fuente, "ia");
  assert.equal(op.detalle, "Supone acarreo a 20 m.");
  assert.equal(op.lineas.length, 4);                // la de cantidad 0 se descarta
  const [cem, cua, cort, malla] = op.lineas;
  assert.equal(S.insumos[cem.ref].clave, "CEM-01"); assert.equal(cem.cantidad, 0.02);
  assert.equal(cua.tipo, "a"); assert.equal(S.auxiliares[cua.ref].clave, "CUA-01"); assert.equal(cua.rendimiento, 12);
  assert.equal(cort.nuevo.tipo, "EQ"); assert.equal(cort.rendimiento, 4);
  assert.equal(malla.nuevo.unidad, "m2"); assert.equal(malla.cantidad, 1.1);
});
