/* eslint-env node, browser */
// Compone una captura para la ficha de Google Play: texto corto arriba y la pantalla completa debajo.
//
//   node docs/tienda/graficos/plantilla-captura.cjs <captura.png> "<texto>" <salida.png>
//
// Sale un PNG de 1080×1920 (9:16) sin transparencia: lo que pide Google para poder recomendar la app.
// Haz la captura en un teléfono con la barra de estado limpia (modo de demostración de Android), con
// datos inventados y sin nombres ni logos de bancos. Sin frases como «gratis», «mejor» o «descarga ya».
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { pathToFileURL } = require("node:url");

const ANCHO = 1080;
const ALTO = 1920;
const FUENTE = path.join(
  __dirname,
  "../../../node_modules/@expo-google-fonts/figtree/700Bold/Figtree_700Bold.ttf",
);
const NAVEGADORES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
];

const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));

function medidasPng(png, nombre) {
  if (png.length < 33 || png.toString("latin1", 1, 4) !== "PNG") {
    throw new Error(`${nombre} no es un PNG.`);
  }
  return {
    ancho: png.readUInt32BE(16),
    alto: png.readUInt32BE(20),
    tipoColor: png[25],
  };
}

const escapar = (texto) =>
  texto.replace(
    /[&<>]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c],
  );

function pagina(captura, texto) {
  const { ancho, alto } = medidasPng(captura, "La captura");
  // El texto y su margen quedan dentro del 20 % superior; el resto es para la pantalla.
  const escala = Math.min(1496 / alto, 920 / ancho);
  const w = Math.round(ancho * escala);
  const h = Math.round(alto * escala);
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Figtree;src:url(data:font/ttf;base64,${fs.readFileSync(FUENTE, "base64")})}
*{margin:0;box-sizing:border-box}
body{width:${ANCHO}px;height:${ALTO}px;overflow:hidden;background:#5EBE97;position:relative}
h1{position:absolute;left:${(ANCHO - w) / 2}px;bottom:${ALTO - 316}px;width:${w}px;
 font:700 88px/1.06 Figtree;letter-spacing:-.02em;color:#071D16;text-wrap:balance}
img{position:absolute;left:${(ANCHO - w) / 2}px;top:360px;width:${w}px;height:${h}px;
 border-radius:44px}
</style><h1>${escapar(texto)}</h1><img src="data:image/png;base64,${captura.toString("base64")}">`;
}

// Baja el cuerpo hasta que quepa en dos líneas. Por debajo de 56 px no se leería en la ficha.
const AJUSTAR = `(async()=>{await document.fonts.ready;await document.querySelector("img").decode();
const h=document.querySelector("h1");for(let c=88;c>=56;c-=2){h.style.fontSize=c+"px";
if(h.offsetHeight<=c*1.06*2+2&&h.scrollWidth<=h.offsetWidth)return c}return 0})()`;

async function renderizar(html) {
  const navegador = NAVEGADORES.find((ruta) => fs.existsSync(ruta));
  if (!navegador) throw new Error("No se encontró Chrome ni Edge.");
  const temporal = fs.mkdtempSync(path.join(os.tmpdir(), "platario-captura-"));
  const archivo = path.join(temporal, "captura.html");
  fs.writeFileSync(archivo, html);
  const proceso = spawn(navegador, [
    "--headless=new",
    "--remote-debugging-port=0",
    "--no-first-run",
    "--hide-scrollbars",
    "--disable-lcd-text",
    "--font-render-hinting=none",
    `--user-data-dir=${path.join(temporal, "perfil")}`,
    "about:blank",
  ]);
  try {
    let puerto;
    for (let i = 0; i < 100 && !puerto; i++) {
      await esperar(100);
      const aviso = path.join(temporal, "perfil", "DevToolsActivePort");
      if (fs.existsSync(aviso))
        puerto = fs.readFileSync(aviso, "utf8").split("\n")[0];
    }
    if (!puerto) throw new Error("El navegador no arrancó.");
    const pestanas = await (
      await fetch(`http://127.0.0.1:${puerto}/json`)
    ).json();
    const ws = new WebSocket(
      pestanas.find((p) => p.type === "page").webSocketDebuggerUrl,
    );
    await new Promise((listo) => (ws.onopen = listo));
    const pendientes = new Map();
    let cargada;
    const carga = new Promise((listo) => (cargada = listo));
    ws.onmessage = ({ data }) => {
      const mensaje = JSON.parse(data);
      if (mensaje.method === "Page.loadEventFired") cargada();
      pendientes.get(mensaje.id)?.(mensaje);
    };
    let id = 0;
    const pedir = (method, params = {}) =>
      new Promise((listo, falla) => {
        pendientes.set(++id, (m) =>
          m.error ? falla(new Error(m.error.message)) : listo(m.result),
        );
        ws.send(JSON.stringify({ id, method, params }));
      });
    await pedir("Page.enable");
    await pedir("Emulation.setDeviceMetricsOverride", {
      width: ANCHO,
      height: ALTO,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await pedir("Page.navigate", { url: pathToFileURL(archivo).href });
    await carga;
    const ajuste = await pedir("Runtime.evaluate", {
      expression: AJUSTAR,
      awaitPromise: true,
      returnByValue: true,
    });
    if (!ajuste.result.value)
      throw new Error("El texto no cabe en dos líneas: acórtalo.");
    const foto = await pedir("Page.captureScreenshot", { format: "png" });
    return Buffer.from(foto.data, "base64");
  } finally {
    proceso.kill();
    await esperar(400);
    fs.rmSync(temporal, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  }
}

async function main() {
  const [entrada, texto, salida] = process.argv.slice(2);
  if (!entrada || !texto?.trim() || !salida) {
    throw new Error(
      'Uso: node plantilla-captura.cjs <captura.png> "<texto>" <salida.png>',
    );
  }
  const png = await renderizar(pagina(fs.readFileSync(entrada), texto.trim()));
  const { ancho, alto, tipoColor } = medidasPng(png, "El resultado");
  if (ancho !== ANCHO || alto !== ALTO || tipoColor !== 2) {
    throw new Error(
      `Resultado inesperado: ${ancho}×${alto}, tipo de color ${tipoColor}.`,
    );
  }
  fs.writeFileSync(salida, png);
  console.log(
    `${salida}: ${ancho}×${alto}, ${Math.round(png.length / 1024)} KB`,
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
