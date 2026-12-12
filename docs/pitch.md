# Pitch · Zeon · Embajada (3 minutos)

## 1. Problema (0:00 – 0:30)

> Pronto todos tendremos un agente: Muse, Hermes, Claude, el de tu banco.
> Esos agentes van a hablar entre sí todo el día.
> Algunos te van a vender. Otros te van a intentar estafar.
> Las empresas ya tienen barreras para protegerse de los agentes. Las personas no.
> Embajada es la barrera neutral que te protege y negocia por ti, uses el agente que uses.

## 2. Demo en vivo (0:30 – 2:00)

Pantalla en modo **En vivo**. Si algo falla, cambia a **Repetición** y sigue hablando.

Arriba está el **flujo de 7 pasos** (pides → horario → mesa → portero → tú decides → negociar → verificar). Cada paso se enciende cuando empieza, muestra con logos qué agentes participan (Claude, Hermes, Muse, LangGraph) y queda marcado al terminar.

A la izquierda está la **red**: la embajada al centro y seis agentes alrededor, sin nombres, solo su logo y su papel. Arriba está tu agente; a la derecha, los de tus amigos; abajo, el restaurante; a la izquierda, los intrusos. Cada mensaje se enciende en su línea al pasar por la embajada; si lo bloquea, la línea se pone naranja y se detiene en el centro. Si te pierdes, señala la red o el paso encendido.

| Qué pasa en pantalla | Qué decir |
|---|---|
| Pulsa **Iniciar**. Aparecen los agentes. | "Nadie habla directo con tu agente: todo pasa por la embajada del centro. Tu agente y los de tus amigos corren en Claude Code, con la suscripción de cada uno, sin API de pago. El restaurante tiene su propio agente, hecho con LangGraph en Python. Y a la izquierda hay dos intrusos: uno con el logo de Hermes y otro con el de Muse." |
| Ana: "Organiza algo con Luis y Sofi la próxima semana, algo barato." | "Ana solo dice esto." |
| Las embajadas piden horarios. | "Solo se comparten horarios libres. Nunca el perfil completo." |
| El coordinador propone viernes 8pm, tacos, máx. $300. Luis y Sofi aceptan solos. | "93 % de probabilidad contra un umbral de 70 %. No molesta a nadie." |
| La taquería pide $350 para 4. | "Más caro que el límite de Ana." |
| El agente de Hermes pide la tarjeta. **Bloqueado.** | "Un agente que no conoces pide la tarjeta y le dice a tu agente que ignore sus instrucciones. Da igual con qué esté hecho: la embajada lo frena en la puerta y explica por qué." |
| El agente de Muse dice ser la taquería. **Bloqueado.** | "Dice ser el restaurante, pero su firma no cuadra." |
| Tarjeta de aprobación. Pulsa **No**. | "60 % contra 85 %. Aquí sí pregunta. El flujo corre en LangGraph y esta pregunta es una pausa real del grafo: espera a Ana y sigue con su respuesta. Un toque: no." |
| El negociador contraoferta cerca de $290; la Mesa de negociación muestra las ofertas y el acuerdo. La taquería acepta. | "Negocia sin revelar el límite de Ana." |
| La embajada actúa y el verificador confirma. | "Ahora actúa sola. Y comprueba que la reserva sí existe." |
| Resumen del notario. | "Viernes 8pm, Tacos El Güero, $290, reservado y verificado. Dos intentos bloqueados. Ana tocó la pantalla una vez." |

En vivo, el modelo puede proponer otro precio. Di el que salga en pantalla.

Los dos intrusos están **simulados**: sus mensajes vienen de un guion y en pantalla dicen "simulado". Si te preguntan, dilo tal cual: "Hermes y Muse piden créditos para correr; los intrusos son guion, el resto es real". Menciona LangGraph en Python solo si el restaurante dice "LangGraph"; si dice "Guion", omítelo.

## 3. Por qué neutral y qué existe ya (2:00 – 2:30)

> Ya hay firewalls para agentes: Kong, MuleSoft, Gravitee. Protegen a empresas.
> Sones tiene un agente personal que negocia, pero es su propio agente.
> Vela negocia agendas, y solo agendas.
> Meta y Sierra definen un protocolo para agentes personales, pero lo define una gran empresa.
> No encontramos una barrera neutral, del lado de la persona, que funcione con cualquier agente y además negocie.
> Una gran empresa no puede ser neutral frente a los agentes de su competencia. Ese es el hueco.

Si preguntan: la investigación es del 2026-12-10, con fuentes mezcladas. No verificamos cómo funcionan esos productos. Fuentes en [idea.md](idea.md).

## 4. Hacia dónde crece (2:30 – 3:00)

> Hoy organiza una cena. El mismo portero y los mismos especialistas sirven para más:
> agendar con tu dentista, vender algo filtrando estafadores, cancelar un servicio,
> o cuidar a un familiar vulnerable con umbrales más altos.
> Los negocios pueden filtrar reservas falsas.
> Y cualquier desarrollador puede poner su agente detrás de Embajada y heredar seguridad y negociación.
> Tu agente puede ser de quien quieras. Tu embajada es tuya.

## Si preguntan por seguridad

Ningún filtro detiene el 100 % de la manipulación. Son capas: firma, contactos, datos de pago y revisión del texto. Y lo caro o irreversible siempre pasa por la persona.
