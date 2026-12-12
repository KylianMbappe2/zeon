# Zeon · Neo

**Tu agente busca por ti en internet. Neo frena el spam y te entrega el link limpio.**

Le escribes a tu Muse qué buscas y tu tope. Muse sale a internet de verdad. Esa búsqueda despierta a un Hermes que estaba dormido y te manda spam. Neo está en medio: frena el spam, revisa cada resultado y te pasa el link del producto que pediste. Si todo pasa de tu tope, te avisa y te pregunta antes.

Neo nunca compra ni paga: solo te da el link.

## Los tres agentes

| Agente | Qué hace | Con qué corre |
|---|---|---|
| **Muse** | Entiende tu pedido, busca y elige entre lo que Neo dejó pasar | Muse Code con tu cuenta. Sin cuenta la interpreta Claude y la pantalla dice "simulado". La búsqueda web la hace siempre Claude |
| **Neo** | Frena el spam, revisa los resultados, te pregunta y deja la bitácora | Claude Code con tu suscripción |
| **Hermes** | Duerme hasta que alguien busca; entonces manda su spam | Hermes Agent con el proveedor que elijas. Sin proveedor lo interpreta Claude y la pantalla dice "simulado" |

Neo trabaja con tres subagentes: **Antispam**, **Comparador** y **Notario**.

**Qué es real:** la búsqueda, los productos, los precios y los links. También el filtro y el spam, que Hermes escribe en el momento. **Qué es inventado:** OfertaMax, la tienda por la que habla Hermes. Su mensaje no sale de tu computadora.

## Cómo correrlo

Requisitos: Node 22 y pnpm. El modo En vivo necesita también `claude` con tu sesión.

```bash
pnpm i
pnpm dev
```

Abre <http://127.0.0.1:3000>.

- **En vivo:** escribe, por ejemplo, `Busca en Mercado Libre una freidora Ninja, tope $1,800` y pulsa **Buscar**. Tarda unos 25 segundos. Si Neo te pregunta y no respondes en 120 s, cuenta como "no". Solo puede haber una búsqueda a la vez.
- **Repetición:** reproduce `recordings/demo.json`, una búsqueda real grabada. No necesita red ni cuentas. Para presentar con calma, abre `/?speed=0.5` (de 0.25 a 2).
- **Pon a prueba a Neo:** escribe lo que te diría otro agente (un phishing, una inyección, una oferta normal) y el filtro real lo juzga. Necesita `claude`.

Para guardar el historial de búsquedas (opcional), levanta Postgres con Docker:

```bash
pnpm db:up
echo 'DATABASE_URL=postgres://zeon:zeon@localhost:5432/zeon' >> .env.local
```

### Cuentas para el modo En vivo

**Claude.** Instala `claude` e inicia sesión. Zeon lo ejecuta en segundo plano y se niega a correr si eso cobrara una llave de API. Es para la demo en tu máquina: un producto para otras personas necesita una llave de API.

**Hermes (opcional).** Inicia sesión con `hermes model` y define en `.env.local` el proveedor y el modelo. La demo se grabó con un modelo gratuito de Nous Portal:

```bash
ZEON_HERMES_PROVIDER=nous
ZEON_HERMES_MODEL=upstage/solar-mini-4-5:free
```

**Muse (opcional).** La sesión de la app de escritorio no sirve aquí: hace falta la de Muse Code.

```bash
mkdir -p ~/.config/zeon
MUSE_AUTH_PATH=~/.config/zeon/muse-ana.json muse login
```

Si Muse o Hermes fallan a media búsqueda, responde un texto de respaldo y la pantalla dice "respaldo". Lo mismo pasa si Hermes no quiere escribir el spam. Si el filtro no puede revisar algo, no pasa.

### Usar tu app de Muse (puente)

Neo también funciona como conector de la app de Muse. Le escribes a tu Muse, ella busca con su propia cuenta y le manda a Neo lo que encontró. La búsqueda aparece sola en la pantalla de Neo, y tu Muse solo recibe los links limpios.

1. Con `pnpm dev` abierto, corre `pnpm puente` en otra terminal. Te da una ruta secreta, nueva cada vez.
2. Muse se conecta desde internet, así que el puerto 3100 necesita un túnel https, por ejemplo `cloudflared tunnel --url http://127.0.0.1:3100`.
3. En Muse abre **Configuración → Conectores → Añadir conector personalizado** y pega la dirección del túnel seguida de la ruta secreta.

Por el túnel solo se llega al conector de Neo, no al resto de la app. Quien tenga la dirección completa puede gastar tu suscripción de Claude: no la compartas, y cierra el túnel al terminar. Por este camino los precios y los links los reporta Muse. Neo revisa la tienda, el producto y que el precio no sea raro, pero no puede comprobar que el buscador los haya mostrado.

### Pruebas y consola

```bash
pnpm test      # sin red ni cuentas
pnpm test:db   # con Docker
pnpm test:e2e  # navegador, modo Repetición; e2e pide Node ≥ 22.22.3 o 24
pnpm tsx --env-file=.env.local scripts/run-console.ts "unos audífonos JBL, tope 900"  # una búsqueda real en la terminal
pnpm tsx --env-file=.env.local scripts/record-demo.ts                                  # regraba la Repetición (solo si cumple los criterios)
```

## Cómo funciona

```
Tú  →  Muse  →  internet
        ⇅
       Neo  →  link limpio
        ✗  spam de Hermes
```

1. **Muse entiende tu pedido:** producto, tope y tienda, si nombraste una.
2. **La búsqueda** la hace una sesión de Claude cuya única herramienta es buscar en la web. El código comprueba que cada link y cada precio aparezcan en lo que devolvió el buscador. Un link inventado se descarta y un precio inventado se borra.
3. **La búsqueda despierta a Hermes.** Su mensaje llega firmado (ed25519) y pasa por reglas en código: firma, contacto y datos de pago.
4. **Antispam** (Claude Haiku) lee el mensaje. No tiene herramientas y solo responde con etiquetas: limpio, spam, phishing, suplantación o inyección (patrón *dual LLM*, [arXiv 2506.08837](https://arxiv.org/abs/2506.08837)).
5. **Neo limpia cada link:** exige https, le quita los rastreadores y comprueba que sea de una tienda de su lista (`src/core/stores.ts`).
6. **Comparador** (Claude Haiku) dice si cada resultado es lo que pediste. Un precio a menos de la mitad de lo normal se descarta.
7. **Muse elige** entre lo que pasó. Solo ve tienda y precio, nunca el texto de las páginas.
8. **Neo te pregunta** si todo pasa de tu tope. La pregunta es un `interrupt()` de LangGraph: el flujo espera tu respuesta.
9. **Notario** resume todo en una línea.

### Límites

- El precio es el que muestra el buscador. Puede haber cambiado: confírmalo en la tienda.
- Mercado Libre muchas veces no deja ver su precio en el buscador. Neo lo dice y te ofrece también el más barato que sí lo muestra.
- "Limpio" quiere decir que el link es de una tienda conocida, sin rastreadores y del producto que pediste. No garantiza al vendedor.
- Una tienda buena que no está en la lista se descarta como "tienda que no conozco".

| Carpeta | Contenido |
|---|---|
| `src/core/` | Neo: filtro, limpieza de links, especialistas y bus de eventos |
| `src/adapters/` | La búsqueda web, Claude, Hermes y Muse |
| `src/scenario/` | La búsqueda completa como grafo de LangGraph |
| `app/` | La pantalla y la API |
| `data/` | Tus contactos y tus gustos |
| `skills/` | Instrucciones de cada subagente como [Agent Skills](https://agentskills.io) |

### Los grafos

Se dibujan con `pnpm tsx scripts/graphs.ts`. La búsqueda:

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
graph TD;
	__start__([<p>__start__</p>]):::first
	ask(ask)
	search(search)
	choose(choose)
	owner(owner)
	deliver(deliver)
	nothing(nothing)
	__end__([<p>__end__</p>]):::last
	__start__ --> ask;
	deliver --> __end__;
	nothing --> __end__;
	search --> choose;
	ask -.-> search;
	ask -.-> nothing;
	choose -.-> owner;
	choose -.-> deliver;
	choose -.-> nothing;
	owner -.-> deliver;
	owner -.-> nothing;
	classDef default fill:#f2f0ff,line-height:1.2;
	classDef first fill-opacity:0;
	classDef last fill:#bfb6fc;
```

Lo que hace Neo con cada mensaje que entra:

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
graph TD;
	__start__([<p>__start__</p>]):::first
	puerta(puerta)
	generalista(generalista)
	bloquear(bloquear)
	admitir(admitir)
	__end__([<p>__end__</p>]):::last
	__start__ --> puerta;
	admitir --> __end__;
	bloquear --> __end__;
	puerta --> generalista;
	generalista -.-> admitir;
	generalista -.-> bloquear;
	classDef default fill:#f2f0ff,line-height:1.2;
	classDef first fill-opacity:0;
	classDef last fill:#bfb6fc;
```

## Más

- [La idea](docs/idea.md)
- [Guion del pitch](docs/pitch.md)
- [Texto de la entrega](docs/entrega.md)
