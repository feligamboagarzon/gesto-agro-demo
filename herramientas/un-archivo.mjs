// Arma la demo completa en un solo HTML, para mandarla por correo o abrirla sin la carpeta.
// uso: node herramientas/un-archivo.mjs [salida.html]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lee = f => fs.readFileSync(path.join(raiz, f), 'utf8').replace(/^\/\/# allFunctionsCalledOnLoad\n/, ''); // incrustado, obligaría a compilar todo en el primer pintado
const js = carpeta => fs.readdirSync(path.join(raiz, carpeta)).filter(f => f.endsWith('.js')).sort().map(f => `${carpeta}/${f}`);

// flota.js antes que cen.js, que le agrega las órdenes a G.comercial. Y las áreas que comparten el reloj, en el orden de OPERACION
// (index.html): así, si SAP falla una vez, se entera primero la misma área que en la demo por partes.
const OPERACION = ['flota', 'cen', 'bodega', 'andenes', 'importaciones'].map(id => `apps/${id}.js`);
const archivos = [...new Set([...OPERACION, ...js('vendor'), ...js('apps'), 'reporte.js'])];
const bloques = archivos.map(f => {
  const codigo = lee(f);
  if (/<\/script/i.test(codigo)) throw new Error(`${f} contiene "</script": no se puede incrustar`);
  return `<script>\n${codigo}Gesto.vendor[${JSON.stringify(f)}] = true;\n</script>\n`;
}).join('');

const arranque = '<script>Gesto.arrancar();</script>';
const html = lee('index.html');
if (html.split(arranque).length !== 2) throw new Error('index.html debe terminar con un solo ' + arranque);
const salida = path.resolve(process.argv[2] || 'gesto-un-archivo.html');
fs.writeFileSync(salida, html.replace(arranque, () => bloques + arranque));
console.log(`${salida}  ${(fs.statSync(salida).size / 1024).toFixed(0)} KB, ${archivos.length} archivos incrustados`);
