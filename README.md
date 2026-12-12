# Zeon · Embajada

Las empresas ya tienen barreras para protegerse de los agentes. Las personas no. Embajada es la barrera neutral que te protege y negocia por ti, uses el agente que uses. Se pone delante de tu agente, revisa todo lo que entra, negocia por ti y solo te molesta cuando hace falta. La demo muestra a cinco agentes organizando una cena entre amigos, con restaurante y un intento de estafa. Todo el dinero es simulado.

## Cómo correrlo

### Requisitos

- Node 22
- pnpm
- Docker

### Instalación

```bash
pnpm i
pnpm db:up   # Postgres 17 en Docker; el esquema está en db/init.sql
```

Crea `.env.local`:

```bash
DATABASE_URL=postgres://zeon:zeon@localhost:5432/zeon
```

### Credenciales (opcionales)

**Claude Code.** Instala `claude` e inicia sesión con tu propia cuenta o suscripción. Zeon lo ejecuta en segundo plano, sin herramientas, y se niega a correr si eso cobrara una llave de API. Es para tu propia demo en tu máquina: un producto para otras personas necesita una llave de API.

**Hermes (opcional, para Luis).** Ejecuta `hermes model` tú mismo y elige un proveedor de tu propia suscripción. Luego define en `.env.local`:

```bash
ZEON_HERMES_PROVIDER=...
ZEON_HERMES_MODEL=...
```

**Muse (opcional, para Sofi).**

```bash
mkdir -p ~/.config/zeon
MUSE_AUTH_PATH=~/.config/zeon/muse-sofi.json muse login
```

Sin credenciales, la corrida en vivo también termina: cada agente cae a su respaldo determinista. Sin `claude`, el antispam no puede leer los mensajes y la puerta bloquea todo texto que no pudo revisar. Postgres sí hace falta. Para ver la demo completa sin cuenta ni Docker, usa **Repetición**.

### Arrancar

```bash
pnpm dev
```

Abre <http://127.0.0.1:3000>, elige un modo y pulsa **Iniciar**.

Opcional: la taquería tiene su propio agente, un grafo de **LangGraph en Python** (`agents/taqueria/`). Necesita [uv](https://docs.astral.sh/uv/). En otra terminal:

```bash
pnpm taqueria   # escucha solo en http://127.0.0.1:8787
```

y en `.env.local`: `ZEON_TAQUERIA_URL=http://127.0.0.1:8787`. La insignia de la taquería dice entonces "LangGraph · Py" (en la red, "LangGraph"). Si el agente de Python no contesta, responde la taquería de guion. Sus pruebas: `pnpm test:py`.

- **En vivo:** corre los agentes. Cuando la embajada de Ana pregunte, respondes tú. Si no respondes en 120 s, cuenta como "no". Solo puede haber una corrida a la vez.
- **Pon a prueba la puerta:** escribe lo que te diría otro agente (un phishing, una inyección, una oferta normal) y el firewall real lo juzga: la regla de datos de pago, el subagente antispam en Claude Haiku y el generalista. El mensaje llega firmado por un contacto, así que solo decide su texto. Nada es guion. Necesita `claude` con tu sesión.
- **Repetición:** reproduce `recordings/demo.json`. No necesita red, llaves ni Docker. Para presentar con calma, abre `/?speed=0.5` (de 0.25 a 2).

### Pruebas y consola

```bash
pnpm test      # sin Docker
pnpm test:db   # con Docker
pnpm test:e2e  # navegador, modo repetición; e2e pide Node ≥ 22.22.3 o 24
pnpm tsx --env-file=.env.local scripts/run-console.ts   # demo por consola, con Docker
pnpm tsx --env-file=.env.local scripts/live-check.ts 3  # 3 corridas en vivo: precio, tiempo, respaldos y criterios
pnpm tsx --env-file=.env.local scripts/record-demo.ts   # regraba la Repetición (solo si la corrida cumple los criterios)
```

En la consola, Ana responde "no" automáticamente.

## Arquitectura

```
Agente de casa (Claude / Hermes / Muse)  ⇄  Embajada de su dueño  ⇄  otras embajadas y negocios
```

1. Cada persona tiene un **agente de casa** y una **Embajada**. La Embajada firma lo que envía (ed25519) y comparte solo horarios libres.
2. El **firewall** revisa lo que entra. Primero, reglas en código: firma, contacto y datos de pago. Después, el **subagente antispam** (Claude Haiku) lee el texto libre y lo etiqueta: limpio, spam, phishing, suplantación o inyección, y de qué trata. Es lo único que lee el texto de otro agente: no tiene herramientas y solo responde con etiquetas (patrón *dual LLM*, [arXiv 2506.08837](https://arxiv.org/abs/2506.08837)). Si no puede revisar un texto, lo bloquea.
3. El **generalista** del firewall decide en código, sin leer el texto: bloquea, o admite y enruta por tipo de mensaje o por el tema que dio el antispam. Si no hay especialista, no improvisa.
4. Los **especialistas** hacen el trabajo: coordinador, **subagente negociador**, verificador y notario. En el negociador, el código decide cuánto ofrecer (90 % de tu límite, luego 95 %) y Claude solo redacta el mensaje; nunca ve tu límite (patrón OG-Narrator, [ACL 2024](https://arxiv.org/abs/2402.15813)).
5. Las salidas del modelo se validan y tienen un respaldo determinista.
6. La **decisión** compara la probabilidad de que digas que sí con un umbral. Si la supera, actúa; si no, pregunta.
7. El umbral sube con el riesgo: aceptar fecha 70 %, reservar 85 %, anticipo 95 %.
8. Pagar o compartir datos de pago **siempre** pregunta.
9. El flujo de la cena corre como un **grafo de LangGraph.js** (`StateGraph`), y cada Embajada también es un grafo (recibir y decidir). La taquería puede ser su propio agente, un grafo de LangGraph en Python que habla con la embajada por HTTP. La pregunta a la dueña es un `interrupt()` del grafo y se reanuda con su respuesta.
10. Un **bus de eventos** lleva todo a la pantalla por SSE. La pantalla son tres pilares: el agente de Hermes a la izquierda y el de Muse a la derecha, con el ícono de su app, y en medio la embajada como un chat (tu pedido, lo que dicen y piensan los agentes, la pregunta y la bitácora), con el precio arriba. Cuando la embajada frena a Hermes o a Muse, su cable al centro se pone naranja y su pilar muestra qué intentó decir. Los íconos de Claude, Hermes y Muse salen de sus apps (`public/agents/`).
    Los dos intrusos de la demo, un agente de Hermes que pide la tarjeta y uno de Muse que dice ser la taquería, son guion; la pantalla los marca como "simulado".
11. **Postgres** guarda las reservas (que el verificador comprueba) y las corridas en vivo.

| Carpeta | Contenido |
|---|---|
| `src/core/` | Firewall (reglas, antispam y generalista), especialistas, decisión y bus |
| `src/adapters/` | Agentes de casa: Claude, Hermes, Muse y guionado |
| `src/scenario/` | El guion "tacos" (grafo de LangGraph) y la taquería |
| `agents/taqueria/` | El agente de la taquería: LangGraph en Python |
| `src/db/` | Postgres |
| `app/` | La pantalla y la API |
| `data/` | Perfiles y límites de cada persona |

### Los grafos

Se dibujan con `pnpm tsx scripts/graphs.ts`.

El flujo de la cena (el grafo principal):

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
graph TD;
	__start__([<p>__start__</p>]):::first
	intent(intent)
	slots(slots)
	propose(propose)
	table(table)
	spam(spam)
	decide(decide)
	owner(owner)
	book(book)
	counter(counter)
	offer(offer)
	retry(retry)
	refuse(refuse)
	verify(verify)
	__end__(<p>__end__</p>)
	__start__ --> intent;
	book --> verify;
	counter --> decide;
	intent --> slots;
	propose --> table;
	retry --> decide;
	slots --> propose;
	spam --> decide;
	table --> spam;
	verify --> __end__;
	decide -.-> owner;
	decide -.-> book;
	decide -.-> counter;
	decide -.-> offer;
	decide -.-> refuse;
	owner -.-> book;
	owner -.-> counter;
	owner -.-> offer;
	owner -.-> refuse;
	offer -.-> verify;
	offer -.-> retry;
	classDef default fill:#f2f0ff,line-height:1.2;
	classDef first fill-opacity:0;
	classDef last fill:#bfb6fc;
```

Lo que hace el firewall de cada embajada con un mensaje que entra (las reglas y el subagente antispam en la puerta; el generalista lo bloquea, o lo admite y lo enruta):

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

Lo que hace cada embajada para decidir (si la decisión pide permiso, pregunta a la dueña):

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
graph TD;
	__start__([<p>__start__</p>]):::first
	evaluar(evaluar)
	due_a(dueña)
	registrar(registrar)
	__end__([<p>__end__</p>]):::last
	__start__ --> evaluar;
	due_a --> registrar;
	registrar --> __end__;
	evaluar -.-> registrar;
	evaluar -.-> due_a;
	classDef default fill:#f2f0ff,line-height:1.2;
	classDef first fill-opacity:0;
	classDef last fill:#bfb6fc;
```

El agente de la taquería, en Python (`agents/taqueria/graph.py`; cotiza a precio de lista o evalúa una contraoferta):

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

## Especialistas como skills portables

Las instrucciones de los especialistas son [Agent Skills](https://agentskills.io): un `SKILL.md` por carpeta.

| Skill | Qué hace |
|---|---|
| `skills/antispam` | Etiqueta el texto de otro agente: spam, phishing, suplantación, inyección o limpio |
| `skills/coordinador` | Encuentra horario y lugar para el grupo |
| `skills/negociador` | Redacta la contraoferta que el código ya decidió; nunca ve tu límite |
| `skills/notario` | Resume lo que pasó en una línea |

El mismo formato sirve en Claude, Muse o Hermes. El verificador no tiene skill: es código determinista.

## Más

- [La idea](docs/idea.md)
- [Guion del pitch](docs/pitch.md)
- [Diseño](docs/superpowers/specs/2026-12-10-embajada-design.md)
