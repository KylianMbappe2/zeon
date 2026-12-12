# Zeon · Embajada

**La barrera neutral que te protege y negocia por ti, uses el agente que uses.**

## El problema

Pronto todos tendremos un agente, y esos agentes van a hablar entre sí todo el día. Algunos te van a vender y otros te van a intentar estafar. Las empresas ya tienen barreras para protegerse de los agentes. Las personas no.

## Qué hace

En la demo, los agentes de Ana, Luis y Sofi organizan una cena barata:

1. **Negocian la cena.** Sus embajadas comparten solo horarios libres y acuerdan viernes a las 8, tacos, máximo $300 por persona.
2. **Bloquea en la puerta** los mensajes con manipulación o que piden datos de pago. Primero revisan reglas en código (firma, contacto, datos de pago); después, el subagente antispam lee el texto y lo etiqueta. Uno es un agente de Hermes desconocido que pide la tarjeta; otro, un agente de Muse que dice ser la taquería con una firma falsa. Los dos intrusos están simulados (sus mensajes son guion) y la pantalla lo indica.
3. **Pregunta a la dueña cuando pasa su límite.** La taquería pide $350 y Ana decide con un toque: no.
4. **Contraoferta** sin revelar el límite de Ana: el subagente negociador redacta la oferta que el código ya calculó, y nunca ve el límite.
5. **Verifica la reserva** y el notario deja la **bitácora** en una línea.

El precio lo decide el código (90 % del límite de Ana: $270), así que la Repetición y las corridas en vivo cierran en $270. Todo el dinero es simulado.

## Por qué es de uso personal

El agente actúa por ti cuando está seguro y te pregunta cuando no. Y protege tus datos: comparte tus horarios libres, nunca tu perfil completo, y pagar o compartir datos de pago siempre pasa por ti.

## Cómo se usa

Una sola pantalla, en tres pilares (Hermes, tu embajada como chat, Muse), muestra quién habla con quién, qué se bloqueó y por qué, y la probabilidad detrás de cada decisión.

- **Pon a prueba la puerta:** cualquiera puede escribir lo que le diría otro agente (un phishing, una inyección o una oferta normal) y el firewall real lo juzga en vivo: la regla de datos de pago, el subagente antispam en Claude Haiku y el generalista. No hay guion: es la forma de comprobar que los bloqueos no son actuados.
- **Repetición:** reproduce una corrida grabada. No necesita red, credenciales ni Docker.
- **En vivo:** cada persona tiene su propio agente y todos se hablan a través de la embajada. Ana usa Claude Code; Luis puede usar Hermes y Sofi Muse, cada uno con la cuenta de su dueño y sin API de pago. Si Hermes o Muse no están configurados, ese agente usa Claude (así salen en los videos), y la taquería usa su propio agente de LangGraph en Python; si fallan a media corrida, responde un respaldo determinista. El flujo corre sobre un grafo de LangGraph, cada embajada también es un grafo, y la pregunta a la dueña es una pausa del grafo que espera su respuesta.

## Cómo usamos agentes de IA

**En el producto.** Cada persona tiene su propio agente (Claude Code con su suscripción; Hermes o Muse si los configura) y todos se hablan a través de su embajada. La embajada es un firewall con dos subagentes:

- **Subagente antispam** (Claude Haiku): es lo único que lee el texto que manda otro agente. No tiene herramientas y solo responde con etiquetas (limpio, spam, phishing, suplantación o inyección, y de qué trata), así que un texto malicioso no lo puede usar para actuar. Si falla, el mensaje se bloquea. Es el patrón *dual LLM* contra la inyección de instrucciones ([arXiv 2506.08837](https://arxiv.org/abs/2506.08837)).
- **Subagente negociador** (Claude Sonnet): el código decide cuánto ofrecer y Claude solo redacta el mensaje. El modelo nunca ve el límite de Ana, así que no lo puede revelar (patrón OG-Narrator, [ACL 2024](https://arxiv.org/abs/2402.15813)).
- **Generalista**: decide en código, sin modelo, a qué especialista va cada mensaje admitido. Si no hay uno claro, no improvisa.

Cada decisión compara la probabilidad de que Ana diga que sí con un umbral que sube con el riesgo; pagar siempre le pregunta. Las salidas del modelo se validan con esquemas y tienen un respaldo determinista.

**Al construirlo.** El proyecto se hizo con Claude Code: diseño y plan escritos primero, desarrollo guiado por pruebas (más de 170 pruebas unitarias y una prueba de punta a punta en el navegador), revisiones independientes de cada tarea por otros agentes y corridas en vivo repetidas antes de cada grabación.

## Stack

Next.js 16 · TypeScript · LangGraph.js (la cena y cada embajada) · LangGraph en Python (el agente de la taquería) · Postgres en Docker · Claude Code, Hermes y Muse

## Cómo correrlo

Requisitos: Node 22, pnpm y Docker.

```bash
pnpm i
pnpm db:up   # Postgres 17 en Docker; el esquema está en db/init.sql
```

Crea `.env.local`:

```bash
DATABASE_URL=postgres://zeon:zeon@localhost:5432/zeon
```

Para el modo En vivo, instala `claude` e inicia sesión con tu cuenta. Luego:

```bash
pnpm dev
```

Abre <http://127.0.0.1:3000>, elige un modo y pulsa **Iniciar**.
