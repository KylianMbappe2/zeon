# Zeon · Neo

**Tu agente sale de compras por internet. Neo frena las estafas y negocia por ti.**

## El problema

Ya hay agentes que compran por nosotros. Pero en internet también hay agentes que venden, mandan spam y estafan. Las empresas tienen filtros para protegerse de ellos. Las personas no.

## Qué hace

En la demo le pides un perfume a tu agente Muse:

1. **Muse busca** y encuentra cuatro ofertas.
2. **Neo frena dos estafas.** Una pide el CVV de tu tarjeta. La otra dice ser una tienda conocida, pero su firma no coincide.
3. **Neo frena el spam** que manda el Hermes de otra tienda: un descuento falso, un paquete "detenido" y un mensaje que intenta darle órdenes a tu agente.
4. **Muse elige** la mejor oferta entre las que pasaron.
5. **Neo te pregunta** solo una cosa: la tienda pide $1,350 y tu límite es $1,200. Dices que no.
6. **Neo negocia** con el Hermes de la tienda, sin revelar tu límite, y cierra en $1,080.
7. **Verifica el pedido** y deja una bitácora de una línea.

Neo aparta el pedido, pero nunca paga: pagar siempre te toca a ti.

## Por qué es de uso personal

Está de tu lado, no del de la tienda. Conoce tu límite y tus gustos, no los comparte, y solo te interrumpe cuando la decisión es tuya. Muse y Hermes corren con tus propias cuentas.

## Cómo se usa

Una sola pantalla: tu Muse a la izquierda, Neo en medio y Hermes a la derecha. La conversación entre los tres se lee como un chat.

- **En vivo:** corren los agentes y tú respondes la pregunta.
- **Repetición:** reproduce una corrida real grabada, sin red ni cuentas.
- **Pon a prueba a Neo:** escribe tu propia estafa y mira si pasa. No hay guion.

## Cómo usamos agentes de IA

**En el producto conversan tres agentes:**

- **Muse** compra por ti. En la grabación la interpreta Claude y la pantalla lo dice ("simulado"). Con una sesión de Muse Code corre la real.
- **Neo** corre en Claude Code, con cuatro subagentes: *Antispam* (lo único que lee texto ajeno; no tiene herramientas y solo responde con etiquetas), *Negociador* (redacta la oferta que el código ya calculó y nunca ve tu límite), *Verificador* y *Notario*.
- **Hermes** vende por la tienda. Es Hermes Agent de verdad, con un modelo gratuito de Nous Portal.

El flujo corre en LangGraph, y la pregunta es una pausa real del grafo. Las reglas de seguridad y los precios los decide el código, no el modelo.

**Qué es de ejemplo:** las tiendas, el producto y los mensajes de estafa son inventados. El filtro que los juzga es real.

**Al construirlo:** el proyecto se hizo con Claude Code, con desarrollo guiado por pruebas (180 pruebas y una de punta a punta en el navegador) y corridas en vivo antes de cada grabación.

## Stack

Next.js 16 · TypeScript · LangGraph (TypeScript y Python) · Postgres · Claude Code · Hermes Agent · Muse

## Cómo correrlo

```bash
pnpm i
pnpm db:up
echo 'DATABASE_URL=postgres://zeon:zeon@localhost:5432/zeon' > .env.local
pnpm dev
```

Abre <http://127.0.0.1:3000>, elige **Repetición** y pulsa **Iniciar**. Las cuentas para el modo En vivo están en el README.
