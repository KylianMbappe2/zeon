# Pitch · Zeon · Embajada (3 minutos)

## 1. Problema (0:00 – 0:30)

> Pronto todos tendremos un agente: Muse, Hermes, Claude, el de tu banco.
> Esos agentes van a hablar entre sí todo el día.
> Algunos te van a vender. Otros te van a intentar estafar.
> Las empresas ya tienen barreras para protegerse de los agentes. Las personas no.
> Embajada es la barrera neutral que te protege y negocia por ti, uses el agente que uses.

## 2. Demo en vivo (0:30 – 2:00)

Pantalla en modo **En vivo**. Si algo falla, cambia a **Repetición** y sigue hablando.

Arriba está el **flujo de 7 pasos** (Ana pide → horario → mesa → portero → Ana decide → negociar → verificar). Cada paso se enciende cuando empieza, muestra quién participa con el logo de su agente (Claude, Hermes, Muse, LangGraph) y queda marcado al terminar. Si te pierdes, señala el paso encendido; abajo está el detalle.

| Qué pasa en pantalla | Qué decir |
|---|---|
| Pulsa **Iniciar**. Aparecen los agentes. | "Cinco agentes. Cada persona usa uno distinto y todos hablan a través de la embajada: Ana con Claude Code, Luis con Hermes y Sofi con Muse, cada uno con la cuenta de su dueño, sin API de pago. Sus pensamientos salen en pantalla (\"El agente de … piensa\"). La taquería tiene su propio agente, hecho con LangGraph en Python, y negocia por la misma embajada. Y hay un spammer." |
| Ana: "Organiza algo con Luis y Sofi la próxima semana, algo barato." | "Ana solo dice esto." |
| Las embajadas piden horarios. | "Solo se comparten horarios libres. Nunca el perfil completo." |
| El coordinador propone viernes 8pm, tacos, máx. $300. Luis y Sofi aceptan solos. | "93 % de probabilidad contra un umbral de 70 %. No molesta a nadie." |
| La taquería pide $350 para 4. | "Más caro que el límite de Ana." |
| `promo` pide la tarjeta. **Bloqueado.** | "Un desconocido pide la tarjeta y le dice al agente que ignore sus instrucciones. El portero lo frena y explica por qué." |
| Alguien se hace pasar por la taquería. **Bloqueado.** | "Dice ser la taquería, pero la firma es falsa." |
| Tarjeta de aprobación. Pulsa **No**. | "60 % contra 85 %. Aquí sí pregunta. El flujo corre en LangGraph y esta pregunta es una pausa real del grafo: espera a Ana y sigue con su respuesta. Un toque: no." |
| El negociador contraoferta cerca de $290; la Mesa de negociación muestra las ofertas y el acuerdo. La taquería acepta. | "Negocia sin revelar el límite de Ana." |
| La embajada actúa y el verificador confirma. | "Ahora actúa sola. Y comprueba que la reserva sí existe." |
| Resumen del notario. | "Viernes 8pm, Tacos El Güero, $290, reservado y verificado. Dos intentos bloqueados. Ana tocó la pantalla una vez." |

En vivo, el modelo puede proponer otro precio. Di el que salga en pantalla.

Di "tres agentes distintos" solo si las insignias muestran Claude, Hermes y Muse. Menciona LangGraph en Python solo si la taquería dice "LangGraph · Py"; si dice "Guion", omítelo. Si Hermes o Muse no están configurados, ese agente usa Claude: di "cada persona tiene su propio agente; la embajada funciona con el que uses" y sigue.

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
