# Zeon · Embajada

**La barrera neutral que te protege y negocia por ti, uses el agente que uses.**

## El problema

Pronto todos tendremos un agente, y esos agentes van a hablar entre sí todo el día. Algunos te van a vender y otros te van a intentar estafar. Las empresas ya tienen barreras para protegerse de los agentes. Las personas no.

## Qué hace

En la demo, los agentes de Ana, Luis y Sofi organizan una cena barata:

1. **Negocian la cena.** Sus embajadas comparten solo horarios libres y acuerdan viernes a las 8, tacos, máximo $300 por persona.
2. **Bloquea en la puerta** los mensajes con manipulación o que piden datos de pago. Uno es un agente de Hermes desconocido que pide la tarjeta; otro, un agente de Muse que dice ser la taquería con una firma falsa. Los dos intrusos están simulados (sus mensajes son guion) y la pantalla lo indica.
3. **Pregunta a la dueña cuando pasa su límite.** La taquería pide $350 y Ana decide con un toque: no.
4. **Contraoferta** sin revelar el límite de Ana.
5. **Verifica la reserva** y el notario deja la **bitácora** en una línea.

El precio lo decide el código (90 % del límite de Ana: $270), así que la Repetición y las corridas en vivo cierran en $270. Todo el dinero es simulado.

## Por qué es de uso personal

El agente actúa por ti cuando está seguro y te pregunta cuando no. Y protege tus datos: comparte tus horarios libres, nunca tu perfil completo, y pagar o compartir datos de pago siempre pasa por ti.

## Cómo se ve

Una sola pantalla, en tres pilares (Hermes, tu embajada como chat, Muse), muestra quién habla con quién, qué se bloqueó y por qué, y la probabilidad detrás de cada decisión.

- **Repetición:** reproduce una corrida grabada. No necesita red, credenciales ni Docker.
- **En vivo:** cada persona tiene su propio agente y todos se hablan a través de la embajada. Ana usa Claude Code; Luis puede usar Hermes y Sofi Muse, cada uno con la cuenta de su dueño y sin API de pago. Si Hermes o Muse no están configurados, ese agente usa Claude (así salen en los videos), y la taquería usa su propio agente de LangGraph en Python; si fallan a media corrida, responde un respaldo determinista. El flujo corre sobre un grafo de LangGraph, cada embajada también es un grafo, y la pregunta a la dueña es una pausa del grafo que espera su respuesta.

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
