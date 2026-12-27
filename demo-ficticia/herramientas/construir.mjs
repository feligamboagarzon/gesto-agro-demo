// Arma demo-ficticia/index.html desde fuente/. Uso:
//   node demo-ficticia/herramientas/construir.mjs              escribe el archivo
//   node demo-ficticia/herramientas/construir.mjs --verificar  solo comprueba que esté al día
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const raiz = new URL('../', import.meta.url);
export const leer = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8').replace(/\r\n/g, '\n');
const huella = (texto) => `'sha256-${createHash('sha256').update(texto).digest('base64')}'`;

export function cargarNucleo() {
  const contexto = vm.createContext({ URLSearchParams });
  vm.runInContext(leer('fuente/nucleo.js'), contexto);
  return contexto.GestoFicticio;
}

// La plantilla y las vistas también son texto visible: se revisan antes de armar.
export function revisarFuentes(leerFuente = leer) {
  const crudo = leerFuente('fuente/fixture.json'), compacto = (t) => t.replace(/\s+/g, '');
  if (compacto(crudo) !== compacto(JSON.stringify(JSON.parse(crudo)))) throw new Error('FUENTE_NO_PERMITIDA: fixture.json tiene una clave repetida o un formato que oculta datos');
  for (const ruta of ['fuente/plantilla.html', 'fuente/vistas.js'])
    for (const [motivo, patron] of [['número largo', /(?:\d[ .'’-]?){7,}/], ['documento tributario', /\bnit\b/i], ['correo', /@/], ['dirección web', /https?:|www\./i], ['razón social', /\bS\.\s?A\.|\bLtda\b/]])
      if (patron.test(leerFuente(ruta))) throw new Error(`FUENTE_NO_PERMITIDA: ${ruta} (${motivo})`);
}

export function armar(fixture = JSON.parse(leer('fuente/fixture.json'))) {
  revisarFuentes();
  cargarNucleo().validarFixture(fixture);
  const datos = JSON.stringify(fixture).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const estilos = '\n' + leer('fuente/estilos.css'), nucleo = '\n' + leer('fuente/nucleo.js'), vistas = '\n' + leer('fuente/vistas.js') + `iniciarDemoFicticia(${datos});\n`;
  // Los hashes hacen que el navegador se niegue a ejecutar cualquier script que no salió de este armador.
  const csp = `default-src 'none'; script-src ${huella(nucleo)} ${huella(vistas)}; style-src ${huella(estilos)}; base-uri 'none'; form-action 'none'`;
  const partes = { CSP: csp, ESTILOS: estilos, NUCLEO: nucleo, VISTAS: vistas };
  return leer('fuente/plantilla.html').replace(/\{\{(\w+)\}\}/g, (_, clave) => partes[clave]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const html = armar();
  if (process.argv.includes('--verificar')) {
    if (leer('index.html') !== html) { console.error('index.html no coincide con fuente/. Vuelve a construirlo.'); process.exit(1); }
    console.log('index.html está al día.');
  } else {
    writeFileSync(new URL('index.html', raiz), html);
    console.log(`index.html escrito (${Buffer.byteLength(html)} bytes).`);
  }
}
