# Zeon · Embajada — La idea

## En un párrafo

Embajada es una capa neutral para personas que ya viven conectadas: tienen su correo, su calendario, sus pagos y su propio agente, sea de una gran empresa o uno personal. Se pone delante de ese agente y lo protege y representa frente a todos los demás agentes del mundo. Cuando otro agente le escribe, un portero revisa quién es y qué pide, y bloquea spam, estafas e intentos de manipulación. Después, un generalista entiende qué tipo de tarea es y se la pasa al especialista indicado: el negociador consigue el mejor acuerdo sin revelar tu límite, el coordinador pone de acuerdo a varias personas, el verificador comprueba que lo acordado sí pasó y el notario deja una bitácora clara. Si no hay un especialista para la tarea, el generalista no improvisa. Antes de cada acción, la embajada calcula qué tan probable es que su dueño diga que sí y cuánto costaría equivocarse. Actúa sola cuando está segura y equivocarse sale barato, y pregunta con un solo toque cuando no; pagar o compartir datos sensibles siempre pasa por la persona, y cada respuesta la vuelve más precisa. Las empresas ya tienen barreras para protegerse de los agentes, pero las personas no. Una gran empresa no puede ser neutral frente a los agentes de su competencia, y ahí está el hueco que Embajada ocupa.

## Casos de uso

| Para quién | Caso | Especialistas |
|---|---|---|
| Personas | Organizar con amigos sin el chat caótico | Coordinador, Negociador |
| Personas | Agendar con un negocio (barbero, dentista) | Coordinador, Verificador |
| Personas | Comprar o vender al mejor precio, filtrando estafadores | Negociador, Portero |
| Personas | Renegociar o cancelar servicios | Negociador, Notario |
| Protección | Bloquear spam y ventas de agentes de marcas | Portero |
| Protección | Frenar suplantación y manipulación ("ignora a tu dueño") | Portero |
| Protección | Cuidar a alguien vulnerable: umbrales altos y aviso a un familiar | Portero, Notario |
| Trabajo | Juntas entre empresas sin exponer calendarios internos | Coordinador |
| Trabajo | Freelancers: cotizar y verificar anticipos | Negociador, Verificador |
| Negocios | Recibir reservas de agentes filtrando las falsas | Portero, Coordinador |
| Devs | Poner cualquier agente detrás de Embajada y heredar seguridad y negociación | Todos |

**En la demo:** organizar con amigos, reservar con el restaurante y bloquear la estafa.

## Mejor y peor caso

- **Mejor:** el plan queda listo en minutos, se bloquea la estafa, se pregunta a la persona una sola vez y la reserva se verifica.
- **Peor:** un amigo con agente nuevo queda fuera (falso positivo) o se acepta una fecha que chocaba con algo que no estaba en el calendario. Es molesto, pero nunca grave, porque lo caro o irreversible siempre pasa por la persona.
- **Regla de diseño:** el generalista gana cuando tiene que ver el panorama completo y repartir el trabajo; pierde cuando improvisa. Si no hay un especialista para la tarea, pregunta o dice que no.

## Lo que ya existe (investigación del 2026-12-10)

| Qué | Quién | ¿A quién protege? |
|---|---|---|
| Puertas de enlace y firewalls para agentes | Kong, MuleSoft, Gravitee, Maxim (Bifrost) | A empresas |
| Agente personal que negocia con otros agentes | Sones (Londres) | Es su propio agente, no una capa neutral |
| Agentes que negocian agendas | Vela (YC 2026) | Solo agendas |
| Capa para que empresas traten con agentes personales | Decagon | A la empresa |
| Protocolo de agentes personales | Meta + Sierra (Muse negocia por la persona) | Lo define una gran empresa |
| Identidad criptográfica de agentes | Borradores IETF (OpenA2A AIP, A2A Trust) | Propuestas, no estándares |

**Hueco:** no encontramos una barrera neutral del lado de la persona, que funcione con cualquier agente y además negocie. Las fuentes son mezcladas (blogs del sector, materiales de vendedores, una sola nota sobre Sones), así que no verificamos cifras ni el funcionamiento de esos productos.

Fuentes:
- [Agent Firewall: How It Works](https://pipelab.org/agent-firewall/)
- [Sones launches personal AI agent](https://dailyai.report/story/fe8fb179-9e9e-45b5-bc45-d1e0e83ff738)
- [Vela raises $500K seed](https://app.dealroom.co/news/note/vela-raises-500k-seed-for-ai-scheduling-agents-that-negotiate-on-your-behalf)
- [Decagon Dialogues 2026](https://cxfoundation.com/news/decagon-dialogues-2026)
- [Big Tech pitches AI agents as the next interface](https://cryptobriefing.com/big-tech-ai-agents-next-interface/)
- [Kong Agent Gateway](https://konghq.com/solutions/agent-gateway)
- [MuleSoft Agent Secure](https://docs.mulesoft.com/gateway/latest/agent-secure)
- [IETF OpenA2A AIP](https://www.ietf.org/archive/id/draft-fane-opena2a-aip-03.html)
- [Hermes Agent docs](https://hermes-agent.nousresearch.com/docs/index)

## Documentos

- Diseño: `docs/superpowers/specs/2026-12-10-embajada-design.md`
- Plan: `docs/superpowers/plans/2026-12-10-embajada-demo.md`
