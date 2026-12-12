# Pitch · Zeon · Embajada (3 minutos)

## 1. Problema (0:00 – 0:30)

> Pronto todos tendremos un agente: Muse, Hermes, Claude, el de tu banco.
> Esos agentes van a hablar entre sí todo el día.
> Algunos te van a vender. Otros te van a intentar estafar.
> Las empresas ya tienen barreras para protegerse de los agentes. Las personas no.
> Embajada es la barrera neutral que te protege y negocia por ti, uses el agente que uses.

## 2. Demo en vivo (0:30 – 2:00)

Pantalla en modo **En vivo**. Si algo falla, cambia a **Repetición** y sigue hablando.

La pantalla son **tres pilares**: a la izquierda el agente de Hermes, a la derecha el de Muse, cada uno con el ícono de su app, y en medio tu embajada. La embajada es un **chat**: tu pedido a la derecha y, a la izquierda, lo que tu agente, los de tus amigos y el restaurante dicen y piensan, sin nombres, solo su logo y su papel. Arriba del chat, el precio: lo que pide el restaurante, tu límite (solo lo ves tú), la oferta y el acuerdo. Cuando la embajada frena a Hermes o a Muse, su cable hacia el centro se pone naranja y su pilar muestra qué intentó decir y por qué no pasó. Si te pierdes, señala los cables.

| Qué pasa en pantalla | Qué decir |
|---|---|
| Pulsa **Iniciar**. Aparecen los agentes. | "Nadie habla directo con tu agente: todo pasa por la embajada del centro. Tu agente y los de tus amigos corren en Claude Code, con la suscripción de cada uno, sin API de pago. El restaurante tiene su propio agente, hecho con LangGraph en Python. Y a los lados hay dos agentes ajenos: uno de Hermes y otro de Muse." |
| Ana: "Organiza algo con Luis y Sofi la próxima semana, algo barato." | "Ana solo dice esto." |
| Las embajadas piden horarios. | "Solo se comparten horarios libres. Nunca el perfil completo." |
| El coordinador propone viernes 8pm, tacos, máx. $300. Luis y Sofi aceptan solos. | "93 % de probabilidad contra un umbral de 70 %. No molesta a nadie." |
| La taquería pide $350 para 4. | "Más caro que el límite de Ana." |
| El agente de Hermes pide la tarjeta. **Bloqueado.** | "Un agente que no conoces pide la tarjeta y le dice a tu agente que ignore sus instrucciones. El subagente antispam, en Haiku, lo marca como inyección: es lo único que lee ese texto y solo responde con etiquetas. La embajada lo frena en la puerta y explica por qué." |
| El agente de Muse dice ser la taquería. **Bloqueado.** | "Dice ser el restaurante, pero su firma no cuadra." |
| Tarjeta de aprobación. Pulsa **No**. | "60 % contra 85 %. Aquí sí pregunta. El flujo corre en LangGraph y esta pregunta es una pausa real del grafo: espera a Ana y sigue con su respuesta. Un toque: no." |
| El subagente negociador ofrece $270; la Mesa de negociación muestra las ofertas y el acuerdo. La taquería acepta. | "El código decide cuánto ofrecer; Claude solo redacta. El modelo nunca ve el límite de Ana, así que no lo puede filtrar." |
| La embajada actúa y el verificador confirma. | "Ahora actúa sola. Y comprueba que la reserva sí existe." |
| Resumen del notario. | "Viernes 8pm, Tacos El Güero, $270, reservado y verificado. Dos intentos bloqueados. Ana tocó la pantalla una vez." |

| Abre **Pon a prueba la puerta** y escribe un phishing (o pide a alguien del público que lo escriba). | "Y esto no es actuado. Escribe lo que te diría cualquier agente: el firewall real lo juzga en vivo, con el subagente antispam en Haiku, y te dice por qué." |

El precio lo decide el código: $270 en vivo y en la Repetición.

Los dos intrusos están **simulados**: sus mensajes vienen de un guion y en pantalla dicen "simulado". Si te preguntan, dilo tal cual: "Hermes y Muse piden créditos para correr; los intrusos son guion, el firewall que los frena es real, y lo puedes probar tú mismo en Pon a prueba la puerta". Menciona LangGraph en Python solo si el restaurante dice "LangGraph"; si dice "Guion", omítelo.

## 3. Por qué neutral y qué existe ya (2:00 – 2:30)

> Ya hay firewalls para agentes: Kong, MuleSoft, Gravitee. Protegen a empresas.
> Sones tiene un agente personal que negocia, pero es su propio agente.
> Vela negocia agendas, y solo agendas.
> Meta y Sierra definen un protocolo para agentes personales, pero lo define una gran empresa.
> No encontramos una barrera neutral, del lado de la persona, que funcione con cualquier agente y además negocie.
> Una gran empresa no puede ser neutral frente a los agentes de su competencia. Ese es el hueco.

Si preguntan: la investigación es del 2026-12-10, con fuentes mezcladas. No verificamos cómo funcionan esos productos. Fuentes en [idea.md](idea.md).

## 4. Hacia dónde crece (2:30 – 3:00)

> Hoy organiza una cena. El mismo firewall y los mismos especialistas sirven para más:
> agendar con tu dentista, vender algo filtrando estafadores, cancelar un servicio,
> o cuidar a un familiar vulnerable con umbrales más altos.
> Los negocios pueden filtrar reservas falsas.
> Y cualquier desarrollador puede poner su agente detrás de Embajada y heredar seguridad y negociación.
> Tu agente puede ser de quien quieras. Tu embajada es tuya.

## Si preguntan por seguridad

Ningún filtro detiene el 100 % de la manipulación. Son capas: firma, contactos, datos de pago y el subagente antispam, que es lo único que lee el texto ajeno, no tiene herramientas y solo responde con etiquetas. Si falla, bloquea. Y lo caro o irreversible siempre pasa por la persona.

Para la entrega hay un video narrado de 110 s (voz sintética) que termina con la prueba de la puerta en vivo. Para presentar la Repetición con calma, abre `/?speed=0.5`.
