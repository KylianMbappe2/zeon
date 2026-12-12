# Pitch · Neo (3 minutos)

## 1. Problema (0:00 – 0:30)

> Tu agente ya puede comprar por ti.
> Pero en internet también hay agentes que venden, mandan spam y estafan.
> Las empresas tienen filtros para protegerse. Tú no.
> Neo se pone en medio: frena el spam, negocia por ti y te entrega el link limpio.

## 2. Demo (0:30 – 2:15)

Usa **En vivo**. Si algo falla, cambia a **Repetición** y sigue hablando. A la izquierda está tu Muse, en medio Neo y a la derecha dos Hermes. Cada punto que viaja por la línea es un mensaje; si es rojo, Neo lo frenó.

| Qué pasa en pantalla | Qué decir |
|---|---|
| Escribe "Busca en Mercado Libre una freidora Ninja, tope $3,000". | "Le escribo a mi Muse lo que busco y hasta cuánto pago." |
| Muse busca (unos 20 s). | "Esto es internet de verdad. Ningún resultado está preparado." |
| Los dos Hermes despiertan. | "Estaban dormidos. Alguien buscó, y ya me quieren vender algo." |
| Neo frena al primero. | "Neo no lo conoce y su antispam lo marca. No pasa." |
| Aparecen los resultados. | "Neo revisa cada uno: de quién es el link, si es lo que pedí y si el precio tiene sentido." |
| Neo negocia con el segundo. | "Este vende por una tienda. Hoy la tienda es inventada; pronto las tiendas tendrán su propio agente. Neo usa el precio real de internet y nunca dice mi tope. Hermes decide el suyo." |
| Neo te pregunta. Pulsa **Sí, cierra el trato**. | "Me dice en cuánto quedó, cuánto cuesta en internet y me pregunta." |
| Salen los links. Abre uno. | "Aquí están, limpios, para comparar. Neo no paga: eso me toca a mí." |
| Abre **Pon a prueba a Neo**. | "Y no es actuado: díganme una estafa y la escribo." |

## 3. Qué existe ya (2:15 – 2:40)

> Kong, MuleSoft y Gravitee ya filtran agentes, pero para empresas.
> Meta y Sierra definen cómo hablan los agentes personales, pero lo define una gran empresa.
> No encontramos un filtro del lado de la persona que funcione con el agente que ya usa.

La investigación es del 2026-12-10, con fuentes mezcladas; no verificamos cómo funcionan esos productos. Fuentes en [idea.md](idea.md).

## 4. Hacia dónde crece (2:40 – 3:00)

> La mayoría usará un agente fácil, como Muse. Otros, más técnicos, tendrán los suyos, como Hermes.
> Todos van a necesitar un filtro en medio. Hoy cuida tus compras; mañana, tu correo y tus mensajes.

## Si preguntan

- **¿Qué es simulado?** Muse la interpreta Claude cuando no hay sesión de Muse Code. OfertaMax y Hogarela son tiendas inventadas, así que el descuento es una demostración. La búsqueda, los links, los precios, Hermes y el filtro son reales.
- **¿Y si no hay trato?** Neo sigue como siempre: te da el link, o te pregunta si todo pasa de tu tope.
- **¿Puede revelar mi tope?** El modelo que redacta las ofertas nunca lo recibe. El código fija cada monto.
- **¿Es 100 % seguro?** No, ningún filtro lo es. "Limpio" quiere decir tienda conocida, sin rastreadores y el producto que pediste. Si el filtro falla, no deja pasar. Y pagar siempre te toca a ti.
- **¿Por qué a veces Mercado Libre sale sin precio?** Porque el buscador no siempre lo muestra. Neo lo dice en vez de inventarlo.
- **¿Y si el modelo inventa un link?** El código lo compara con lo que devolvió el buscador. Si no está, se descarta.

Para presentar la Repetición con calma, abre `/?speed=0.5`.
