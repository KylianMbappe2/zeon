# Zeon · Neo

**Tu agente sale de compras por internet. Neo frena las estafas y negocia por ti.**

Le pides un perfume a tu Muse. Muse lo busca y trae cuatro ofertas: dos buenas y dos estafas. Mientras tanto, el Hermes de otra tienda te manda spam. Neo está en medio: deja pasar lo bueno, frena lo demás, negocia con el Hermes de la tienda y solo te pregunta cuando el precio pasa tu límite.

Las tiendas y el producto son de ejemplo. Neo aparta el pedido, pero nunca paga.

## Los tres agentes

| Agente | Qué hace | Con qué corre |
|---|---|---|
| **Muse** | Compra por ti: busca y elige entre lo que Neo dejó pasar | Muse Code con tu cuenta. Sin cuenta la interpreta Claude y la pantalla dice "simulado" |
| **Neo** | Filtra, negocia, te pregunta, verifica y deja la bitácora | Claude Code con tu suscripción |
| **Hermes** | Vende por la tienda Esencia Norte | Hermes Agent con el proveedor que elijas. Sin proveedor lo interpreta Claude y la pantalla dice "simulado" |

El spam viene de **OfertaMax**, otro Hermes con mensajes de guion: la pantalla lo marca como "simulado". El filtro que lo frena es real.

Neo trabaja con cuatro subagentes: **Antispam**, **Negociador**, **Verificador** y **Notario**.

## Cómo correrlo

Requisitos: Node 22, pnpm y Docker.

```bash
pnpm i
pnpm db:up   # Postgres 17 en Docker; el esquema está en db/init.sql
echo 'DATABASE_URL=postgres://zeon:zeon@localhost:5432/zeon' > .env.local
pnpm dev
```

Abre <http://127.0.0.1:3000>, elige un modo y pulsa **Iniciar**.

- **Repetición:** reproduce `recordings/demo.json`, una corrida real grabada. No necesita red, llaves ni Docker. Para presentar con calma, abre `/?speed=0.5` (de 0.25 a 2).
- **En vivo:** corren los agentes y la pregunta la respondes tú. Si no respondes en 120 s, cuenta como "no". Solo puede haber una corrida a la vez.
- **Pon a prueba a Neo:** escribe lo que te diría otro agente (un phishing, una inyección, una oferta normal) y el filtro real lo juzga. Nada es guion. Necesita `claude` con tu sesión.

### Cuentas para el modo En vivo

**Claude.** Instala `claude` e inicia sesión. Zeon lo ejecuta en segundo plano, sin herramientas, y se niega a correr si eso cobrara una llave de API. Es para la demo en tu máquina: un producto para otras personas necesita una llave de API.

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

Si un agente falla a media corrida, responde un respaldo determinista y la pantalla dice "respaldo". Sin `claude`, el antispam no puede leer los mensajes y Neo bloquea todo texto que no pudo revisar.

**Precios de la tienda en Python (opcional).** Esencia Norte puede decidir sus precios con un grafo de **LangGraph en Python** (`agents/tienda/`). Necesita [uv](https://docs.astral.sh/uv/). En otra terminal:

```bash
pnpm tienda   # escucha solo en http://127.0.0.1:8787
```

y en `.env.local`: `ZEON_TIENDA_URL=http://127.0.0.1:8787`.

### Pruebas y consola

```bash
pnpm test      # sin Docker
pnpm test:db   # con Docker
pnpm test:py   # la tienda en Python
pnpm test:e2e  # navegador, modo Repetición; e2e pide Node ≥ 22.22.3 o 24
pnpm tsx --env-file=.env.local scripts/live-check.ts 3  # 3 corridas en vivo: precio, tiempo, respaldos y criterios
pnpm tsx --env-file=.env.local scripts/record-demo.ts   # regraba la Repetición (solo si la corrida cumple los criterios)
```

## Cómo funciona

```
Tú  →  Muse  ⇄  Neo  ⇄  Hermes (Esencia Norte) y otras tiendas
                 ✗  estafas y spam
```

1. **Todo mensaje va firmado** (ed25519). Una oferta que dice ser de Esencia Norte con otra llave cae por firma inválida.
2. **Reglas en código:** firma, contacto y datos de pago.
3. **Antispam** (Claude Haiku) es lo único que lee el texto ajeno. No tiene herramientas y solo responde con etiquetas: limpio, spam, phishing, suplantación o inyección (patrón *dual LLM*, [arXiv 2506.08837](https://arxiv.org/abs/2506.08837)). Si no puede revisar un texto, lo bloquea.
4. **Muse elige** entre las ofertas que pasaron. Solo ve tienda, precio y días de entrega, nunca el texto de las tiendas.
5. **Neo decide** comparando la probabilidad de que digas que sí con un umbral que sube con el riesgo. Si no llega, te pregunta. La pregunta es un `interrupt()` de LangGraph: el flujo espera tu respuesta.
6. **Negociador** (Claude Sonnet): el código decide cuánto ofrecer (90 % de tu límite, luego 95 %) y Claude solo redacta. Nunca ve tu límite, así que no lo puede revelar (patrón OG-Narrator, [ACL 2024](https://arxiv.org/abs/2402.15813)).
7. **Hermes solo pone las palabras:** el precio lo decide la tienda en código. Si Hermes dice otro precio, se usa una plantilla.
8. **Verificador** comprueba en Postgres que el pedido existe, y **Notario** resume todo en una línea.

| Carpeta | Contenido |
|---|---|
| `src/core/` | Neo: filtro, decisión, especialistas y bus de eventos |
| `src/adapters/` | Claude, Hermes, Muse y la tienda en Python |
| `src/scenario/` | La compra (grafo de LangGraph) y las tiendas de ejemplo |
| `agents/tienda/` | Los precios de Esencia Norte: LangGraph en Python |
| `app/` | La pantalla y la API |
| `data/` | Tu perfil, tu límite y el perfil de la tienda |
| `skills/` | Instrucciones de antispam, negociador y notario como [Agent Skills](https://agentskills.io) |

### Los grafos

Se dibujan con `pnpm tsx scripts/graphs.ts`. La compra:

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
graph TD;
	__start__([<p>__start__</p>]):::first
	ask(ask)
	search(search)
	choose(choose)
	decide(decide)
	owner(owner)
	order(order)
	counter(counter)
	bid(bid)
	retry(retry)
	refuse(refuse)
	verify(verify)
	__end__(<p>__end__</p>)
	__start__ --> ask;
	ask --> search;
	choose --> decide;
	counter --> decide;
	order --> verify;
	retry --> decide;
	search --> choose;
	verify --> __end__;
	decide -.-> owner;
	decide -.-> order;
	decide -.-> counter;
	decide -.-> bid;
	decide -.-> refuse;
	owner -.-> order;
	owner -.-> counter;
	owner -.-> bid;
	owner -.-> refuse;
	bid -.-> verify;
	bid -.-> retry;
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

La tienda en Python (`agents/tienda/graph.py`):

```mermaid
---
config:
  flowchart:
    curve: linear
---
graph TD;
	__start__([<p>__start__</p>]):::first
	leer(leer)
	cotizar(cotizar)
	evaluar(evaluar)
	aceptar(aceptar)
	rechazar(rechazar)
	__end__([<p>__end__</p>]):::last
	__start__ --> leer;
	evaluar -.-> aceptar;
	evaluar -.-> rechazar;
	leer -.-> cotizar;
	leer -.-> evaluar;
	aceptar --> __end__;
	cotizar --> __end__;
	rechazar --> __end__;
	classDef default fill:#f2f0ff,line-height:1.2
	classDef first fill-opacity:0
	classDef last fill:#bfb6fc
```

## Más

- [La idea](docs/idea.md)
- [Guion del pitch](docs/pitch.md)
- [Texto de la entrega](docs/entrega.md)
