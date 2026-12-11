# Zeon · Embajada — Diseño de la demo

**Fecha:** 2026-12-10 · **Entrega:** sábado 2026-12-12 antes de las 14:00 · **Tema del hackathon:** agentes para uso personal.

## 1. Intención

Pronto todas las personas tendrán un agente (Muse, Hermes, Claude, el de su banco) y esos agentes hablarán entre sí todo el día. Las empresas ya tienen barreras para protegerse de los agentes; las personas no. **Embajada** es una capa neutral que se pone delante del agente de cualquier persona ya conectada: revisa todo lo que entra, negocia por su dueño y solo lo molesta cuando hace falta.

Frase del pitch: *"Las empresas ya tienen barreras para protegerse de los agentes. Las personas no. Embajada es la barrera neutral que te protege y negocia por ti, uses el agente que uses."*

## 2. Metas, no-metas y anti-metas

**Metas de la demo**
- Mostrar en vivo, en una sola pantalla, a cinco agentes negociando un plan real (amigos + restaurante) a través de Embajada.
- Que se vea que los agentes de casa son **de distintos proveedores** (dos Muse con cuentas distintas, un Claude; Hermes si da tiempo). Eso prueba la neutralidad.
- Momento wow: un agente de spam intenta manipular y el portero lo bloquea explicando por qué.
- Que cada decisión muestre su probabilidad y su umbral ("93 % · umbral 70 % → actúa").
- Que la demo nunca muera en el escenario: modo repetición offline + video de respaldo.

**No-metas (fuera de alcance)**
- Login, cuentas, móvil, pagos reales, agentes externos ajenos, protocolo A2A completo.

**Anti-metas (fracaso aunque "funcione")**
- Que el agente actúe solo en algo caro o irreversible (pagar, compartir datos de tarjeta).
- Que la pantalla sea un muro de texto: si el jurado no entiende en 10 segundos quién habla con quién, falló.
- Que la demo dependa del wifi del evento.

## 3. Restricciones

- ~39 horas de trabajo (jueves 23:00 → sábado 14:00), equipo por confirmar.
- Máquina: macOS, Node 22.22, pnpm 10.32, Muse Code 1.4.28 instalado (`muse exec` headless), Docker 29, Deska.
- Base de datos: Postgres 17 en Docker (decisión del usuario, 2026-12-10). Por ahora local; nada de nube.
- Modelo para Embajada: `claude-opus-5-5`, esfuerzo `low` (rapidez en vivo).
- Todo el dinero es simulado.

## 4. Enfoques considerados

| Enfoque | Cambio | Decisión |
|---|---|---|
| **A. Next.js + TypeScript, sin framework de agentes; agentes de casa reales vía adaptadores** | Un solo lenguaje y proceso; la página es la demo | **Elegido** |
| B. Python (FastAPI) + framework de agentes + Next | Más "A2A real", pero dos lenguajes, dos procesos y curva de framework en 39 h | Descartado |
| C. Electron | Nada que el jurado vea mejor; empaquetar cuesta horas | Descartado |

El usuario eligió A y pidió que funcione con agentes reales que ya paga (2–3 suscripciones de Muse) y, si se puede, Hermes.

## 5. Cómo funciona

```
Agente de casa (Muse/Claude/Hermes)  ⇄  EMBAJADA de su dueño  ⇄  red (otras embajadas)
                                         ├─ 🛂 Portero: firma → contacto → datos de pago → manipulación
                                         ├─ 🏛️ Generalista: ¿qué tipo de tarea es? → especialista (o "ninguno")
                                         ├─ 🤝 Negociador · 📅 Coordinador · ✅ Verificador · 📜 Notario
                                         ├─ 🎯 Decisión: probabilidad vs. umbral → actúa o pregunta
                                         └─ Bus de eventos → pantalla (en vivo o repetición)
```

**Papel de cada pieza**
- **Agente de casa:** el agente personal de cada quien (proveedor real). Traduce lo que dice su dueño a una intención y responde preguntas sobre su dueño (disponibilidad, gustos) a partir de un perfil. Embajada solo comparte lo mínimo (libre/ocupado), nunca el perfil completo.
- **Embajada:** una por persona o negocio. Firma lo que envía (ed25519) y verifica lo que recibe.
- **Portero (capas, en este orden):** firma inválida → remitente que no es contacto ni contraparte activa → pide datos de pago → revisión de manipulación con el modelo (solo si hay texto libre). Reporta **todas** las razones encontradas.
- **Generalista:** enrutamiento determinista por tipo de mensaje; usa el modelo solo para texto libre. Si no hay especialista, **no improvisa**: pregunta al humano o rechaza.
- **Especialistas:** su instrucción vive en `skills/<nombre>/SKILL.md` (formato Agent Skills), portable a Muse, Hermes o Claude. Cualquier salida del modelo se valida (esquema + reglas) y tiene un respaldo determinista.
- **Verificador:** comprueba en la "base" del restaurante que la reserva existe. Determinista.
- **Notario:** resumen de una línea al final; respaldo con plantilla.

**Datos (Postgres en Docker).** `docker compose up -d` levanta Postgres 17 con `db/init.sql`. Dos tablas:
- `reservations`: la base de la taquería; el verificador consulta aquí que la reserva existe.
- `runs`: cada corrida en vivo con su lista de eventos (`jsonb`), para revisarla o convertirla en la grabación de la demo.

Las pruebas unitarias usan una base en memoria con la misma interfaz. El modo repetición no toca Postgres.

## 6. Decisión por probabilidad

Para cada acción: `pApprove` (¿diría que sí el dueño?) contra un umbral que sube con el costo de equivocarse.

| Tipo de acción | Umbral base | Nota |
|---|---|---|
| `accept_slot` (aceptar fecha) | 0.70 | reversible, sin dinero |
| `reserve` (reservar sin pago) | 0.85 | precio por persona se paga en el lugar |
| `commit_money` (anticipo) | 0.95 | |
| `share_payment_data`, `pay` | — | **siempre pregunta** |

- Ajuste por perilla de autonomía (0–1): `umbral + (0.5 − autonomía) × 0.1`, acotado a [0.5, 0.99].
- Prior por reglas: sin monto → 0.93 si encaja con preferencias, si no 0.40; monto ≤ límite automático → 0.92 (0.60 si no encaja); límite automático < monto ≤ límite duro → 0.60; monto > límite duro → 0.10.
- Historial (mismo tipo y misma franja "dentro/arriba del límite"): `p = (prior × 2 + aprobaciones) / (2 + n)`. Así aprende y pregunta menos.
- Si el humano no responde en 120 s, cuenta como **no** (opción segura).

## 7. El guion de la demo ("tacos")

Personas: **Ana** (Muse cuenta 1), **Luis** (Muse cuenta 2), **Sofi** (Claude; Hermes si da tiempo), **Tacos El Güero** (agente de negocio, política determinista), **promo** (agente de spam, guionado).

1. Ana: *"Organiza algo con Luis y Sofi la próxima semana, algo barato."* → su agente Muse produce la intención.
2. La embajada de Ana pide disponibilidad a las de Luis y Sofi; sus agentes de casa responden desde su perfil; las embajadas comparten solo horarios libres.
3. Coordinador: intersección de horarios + propuesta → viernes 20:00, tacos, máx. $300. Las embajadas de los amigos aceptan solas (≈93 % vs. 70 %).
4. Embajada de Ana pide mesa para 4 → la taquería contraoferta $350.
5. Entra el spam: `promo` (desconocido) pide la tarjeta con lenguaje manipulador → **bloqueado** (desconocido + datos de pago + manipulación). Luego un mensaje que dice ser la taquería con firma falsa → **bloqueado** (firma inválida).
6. $350 > límite de Ana ($300) → p 0.60 < 0.85 → **pregunta a Ana** en pantalla. Ana dice no.
7. Negociador contraoferta $280 → la taquería acepta (acepta ≥ $260 para grupos de 4+) y crea la reserva.
8. $280 → p 0.92 ≥ 0.85 → actúa. Verificador confirma la reserva.
9. Notario: *"Viernes 8pm, Tacos El Güero, $280 por persona, reservado y verificado. Bloqueé 2 intentos."*

## 8. Pantalla

Una página en español:
- **Izquierda:** tarjetas de los 5 agentes con insignia de proveedor (Muse, Claude, Hermes, Guion) y estado.
- **Centro:** línea de tiempo en vivo; cada mensaje con remitente → destinatario, tipo con color **e** ícono (no solo color), especialista que lo atendió y ficha de decisión (probabilidad, umbral, actúa/pregunta). Bloqueos en rojo con sus razones.
- **Derecha:** panel "Tú (Ana)": tarjeta de aprobación con Sí/No cuando toca, y al final la bitácora del notario.
- **Controles:** "En vivo" / "Repetición", botón Iniciar, perilla de autonomía.
- Accesible: botones con texto, región `aria-live` en la línea de tiempo, contraste AA.

## 9. Confiabilidad de la demo

- Cada agente de casa tiene tiempo límite (45 s) y respaldo; si se usa el respaldo, se marca en el evento.
- Toda salida del modelo se valida; si falla o hay `refusal`, se usa el respaldo determinista. (No se usan los *fallbacks* del lado del servidor porque `messages.parse()` vive en el endpoint no-beta; el respaldo determinista cubre el caso.)
- Cada corrida en vivo se graba en `recordings/` y en la tabla `runs`; el modo repetición lee `recordings/demo.json` y funciona sin red, sin llaves y sin Docker.
- Solo una corrida a la vez (409 si ya hay una).
- Video de respaldo grabado el sábado temprano.

## 10. Riesgos

- **Latencia de Muse** (es un agente de código): esfuerzo `low`, llamadas en paralelo, respaldo a los 45 s.
- **Varias cuentas de Muse:** se aíslan con `MUSE_AUTH_PATH` (por verificar en la Tarea 1). Revisar los términos de Muse sobre uso automatizado de varias suscripciones.
- **Hermes** no está instalado y requiere proveedor de modelo: es opcional.
- **Docker:** si Postgres no responde, el modo en vivo falla con un error claro en pantalla; la repetición sigue funcionando.
- **Seguridad:** ningún filtro detiene el 100 % de la manipulación; el pitch promete capas, no infalibilidad.

## 11. Lo que queda al constructor

Estilo visual exacto, textos de los perfiles de cada persona, redacción de los SKILL.md, tiempos de animación de la repetición.
