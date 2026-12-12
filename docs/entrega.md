# Zeon · Neo

**Tu agente busca por ti en internet. Neo frena el spam y te entrega el link limpio.**

## El problema

Cada vez más gente le pide a su agente que busque y compre. Pero en internet también hay agentes que esperan a que alguien busque para mandarle spam. Las empresas tienen filtros para protegerse de ellos. Las personas no.

## Qué hace

1. **Le escribes a tu Muse** qué buscas y tu tope: "Busca en Mercado Libre una freidora Ninja, tope $1,800".
2. **Muse busca en internet**, de verdad.
3. **Un Hermes dormido despierta** con esa búsqueda y te manda spam, escrito en el momento. **Neo lo frena.**
4. **Neo revisa cada resultado:** que el link sea de una tienda conocida, que sea lo que pediste y que el precio tenga sentido.
5. **Si todo pasa de tu tope, te avisa** con el precio más bajo que vio y te pregunta si quieres el link.
6. **Te entrega el link limpio** en el chat y deja una bitácora de una línea.

Neo nunca compra ni paga: eso siempre te toca a ti.

## Por qué es de uso personal

Está de tu lado, no del de la tienda. Conoce tu tope, no lo comparte con los vendedores, y solo te interrumpe cuando la decisión es tuya. Corre en tu máquina con tus propias cuentas.

## Cómo se usa

Una sola pantalla: tu Muse a la izquierda, Neo en medio y Hermes a la derecha. La conversación entre los tres se lee como un chat, y abajo escribes lo que buscas.

- **En vivo:** busca cualquier producto. Tarda unos 25 segundos.
- **Repetición:** reproduce una búsqueda real grabada, sin red ni cuentas.
- **Pon a prueba a Neo:** escribe tu propia estafa y mira si pasa.

## Cómo usamos agentes de IA

**En el producto conversan tres agentes:**

- **Muse** entiende tu pedido y elige. En la grabación la interpreta Claude y la pantalla lo dice ("simulado"). Con una sesión de Muse Code corre la real. La búsqueda web la hace Claude.
- **Neo** corre en Claude Code, con tres subagentes: *Antispam* (lee lo que mandan los extraños; no tiene herramientas y solo responde con etiquetas), *Comparador* (dice si cada resultado es lo que pediste) y *Notario*.
- **Hermes** manda el spam. Es Hermes Agent de verdad, con un modelo gratuito de Nous Portal.

El flujo corre en LangGraph, y la pregunta es una pausa real del grafo. El código, no el modelo, comprueba que cada link y cada precio salieron del buscador, y decide qué tiendas conoce.

**Qué es inventado:** solo OfertaMax, la tienda por la que habla Hermes. Los productos, precios y links son reales, tal como los mostró el buscador.

**Al construirlo:** el proyecto se hizo con Claude Code: 150 pruebas, una de punta a punta en el navegador y búsquedas reales antes de cada grabación.

## Stack

Next.js 16 · TypeScript · LangGraph · Claude Code · Hermes Agent · Muse · Postgres

## Cómo correrlo

```bash
pnpm i
pnpm dev
```

Abre <http://127.0.0.1:3000>, elige **Repetición** y pulsa **Reproducir**. Las cuentas para el modo En vivo están en el README.
