# Demo ficticia de Gesto

Demo comercial independiente, con una empresa, marcas, clientes y cifras inventadas. No lee ni modifica la demo actual (`../index.html`): son dos archivos sin relación entre sí.

## Abrirla

Abre `index.html` con doble clic. No necesita servidor ni internet. Pulsa **Entrar a la demo ficticia**, o entra directo con `index.html?modo=ficticio`.

Sin ese paso no se muestra ningún dato, y cualquier otro valor de `modo` se rechaza. La franja amarilla permanece visible en todas las pantallas.

## Recorrido sugerido (5 minutos)

1. **Inicio.** Hay 6 pedidos por revisar: 3 se pueden aprobar y 3 están frenados. La lista de la derecha explica por qué.
2. **Pedidos.** Aprueba el de Almacén Farolindo. Se crea el despacho `FIC-DES-44` y el inventario baja.
3. **Un pedido frenado por cartera.** En el de Comercial Lirondel, pulsa **Ver cartera**, registra el pago y vuelve a Pedidos. Ya se puede aprobar.
4. **Un pedido frenado por inventario.** En el de Finca Cometaria, pulsa **Ver inventario**, recibe la reposición de Filtro Clarondo y apruébalo.
5. **Despachos.** Envía a ruta uno de los nuevos y márcalo como entregado.
6. **Ventas.** El total del mes, la región y la marca ya incluyen lo que aprobaste.
7. **Reiniciar demo** deja todo como al principio. Recargar la página hace lo mismo.

## Qué impide mezclar datos reales

| Barrera | Qué hace |
|---|---|
| Modo explícito | Solo arranca con `modo=ficticio` o al pulsar el botón de entrada. |
| Entorno | No arranca si la demo actual está cargada en la misma página. |
| Contrato cerrado | Cada registro necesita un código `FIC-…` y solo admite los campos previstos. Un campo como `nit`, `correo`, `telefono`, `logo` o `chat` invalida todo el conjunto. |
| Textos y montos | Rechaza más de 4 dígitos en un texto, correos, direcciones web, razones sociales (S.A., Ltda.), placas, archivos incrustados y menciones a SAP, CEN o chats. Los montos deben ser múltiplos de 100. |
| Armador | `construir.mjs` aplica lo anterior antes de generar el archivo. También revisa la plantilla y las vistas, y rechaza claves repetidas en el JSON. |
| Navegador | La política de seguridad bloquea la red, los archivos vecinos y cualquier script que no salió de `construir.mjs`. Si alguien edita un dato a mano en `index.html`, la demo no arranca. |
| Comparación | Las pruebas buscan los nombres, las palabras y las cifras de esta demo dentro de la demo actual, y fallan si encuentran alguno. No muestran contenido de la demo actual. |

**Lo que no detecta:** el nombre de una empresa real que no esté en la demo actual. Eso lo tiene que revisar una persona.

## Cambiar los datos

1. Edita `fuente/fixture.json`. No edites `index.html`: se genera.
2. Vuelve a armarlo: `node demo-ficticia/herramientas/construir.mjs`
3. Corre las pruebas: `node --test "demo-ficticia/pruebas/*.test.mjs"`

Los comandos se ejecutan desde la raíz del repositorio, con Node 22. No hay nada que instalar. Las pruebas de navegador usan Playwright y se omiten, avisando, si no está instalado.

## Quitarla

Borra la carpeta `demo-ficticia/`. Nada más en el repositorio depende de ella.
