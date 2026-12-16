# APU/abierto

Herramienta libre para armar **tarjetas de análisis de precios unitarios (APU)** de obra, desde la computadora o el celular.

**Úsala aquí:** https://jojuespinosa-7.github.io/apu-abierto/

![Logo](iconos/icono-192.png)

## Qué hace

- Catálogo de insumos: materiales, mano de obra, herramienta y equipo.
- Auxiliares y cuadrillas.
- Tarjetas de precio unitario con costo directo, indirectos, financiamiento y utilidad.
- Factor de salario real y costo horario de maquinaria.
- Presupuesto y estimaciones.
- Importa Excel y PDF (por ejemplo, de Neodata) y exporta a PDF y Excel.
- Comparte tarjetas y presupuestos por WhatsApp como imagen.

## Instalarla como app

- **Android (Chrome):** abre la página y toca *Instalar app* (o menú ⋮ → *Agregar a la pantalla principal*).
- **iPhone (Safari):** botón Compartir → *Agregar a inicio*.
- **Computadora (Chrome o Edge):** ícono de instalar en la barra de direcciones.

Después de abrirla una vez con internet, funciona **sin conexión**.

## Dónde se guardan tus datos

En esta versión los datos se guardan **solo en tu navegador** (localStorage), en el dispositivo donde trabajas. No se envían a ningún servidor.

- No se sincronizan entre celular y computadora.
- Si borras los datos del navegador, se pierden. Exporta un **respaldo** desde *Datos* de vez en cuando.
- Para pasar una obra a otro dispositivo, exporta el respaldo y vuelve a importarlo allá.

## Cómo está hecha

Es un solo archivo `index.html` con JavaScript sin framework. No hay que compilar nada.

| Archivo | Para qué |
|---|---|
| `index.html` | La app completa |
| `manifest.webmanifest` | Nombre, colores e íconos para instalarla |
| `sw.js` | Guarda la app y sus librerías para abrir sin internet |
| `iconos/` | Logo (matriz desfasada) en varios tamaños |
| `tests/` | Pruebas del motor de cálculo, estimaciones y lectura de números |

Para probarla en tu computadora: `python3 -m http.server` en esta carpeta y abre http://localhost:8000.

Pruebas: `npm test` (Node 18 o más nuevo, sin instalar nada). Cargan los bloques de cálculo directamente de `index.html` y corren solas en GitHub en cada cambio.

Al publicar cambios grandes, sube el número de `VERSION` en `sw.js` para que los teléfonos descarguen la versión nueva.

## Colaborar

Se agradecen reportes de errores, sugerencias y mejoras. Abre un *issue* o un *pull request*.

Los cálculos siguen el Reglamento de la Ley de Obras Públicas y Servicios Relacionados con las Mismas (México). Revisa siempre los resultados antes de usarlos en un concurso o contrato.

## Licencia

[MIT](LICENSE). Calculado con APU Abierto · Herramienta libre de ingeniería de costos.
