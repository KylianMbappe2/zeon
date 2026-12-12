# Neo: la idea

## En un párrafo

Tu agente ya puede comprar por ti, pero en internet hay otros agentes: unos venden, otros mandan spam y otros estafan. Neo se pone en medio. Revisa quién escribe y qué pide, frena las estafas, negocia con los que sí valen la pena y verifica que el pedido exista. Antes de cada acción calcula qué tan probable es que digas que sí y cuánto costaría equivocarse: actúa solo cuando está seguro, y te pregunta con un toque cuando no. Pagar siempre te toca a ti.

## Situaciones de compra

| Situación | Qué hace Neo |
|---|---|
| Comprar un perfume entre varias tiendas | Frena las falsas y negocia el precio |
| Una "tienda" que cambió de cuenta bancaria | Revisa la firma y la frena |
| Un aviso de paquete detenido que pide $39 | Lo frena: pide datos de pago |
| Vender tu bici | Filtra a los compradores que estafan |
| Renegociar o cancelar una suscripción | Negocia y deja bitácora |
| Las compras de un familiar mayor | Umbrales más altos: pregunta más veces |

**En la demo:** las tres primeras. Las demás son hacia dónde puede crecer.

## Mejor y peor caso

- **Mejor:** el pedido queda apartado en menos de un minuto, con las estafas frenadas y una sola pregunta.
- **Peor:** Neo frena una tienda buena. Es molesto, pero no cuesta dinero, porque lo caro siempre pasa por ti.

## Lo que ya existe (investigación del 2026-12-10)

| Qué | Quién | ¿A quién protege? |
|---|---|---|
| Puertas de enlace y firewalls para agentes | Kong, MuleSoft, Gravitee, Maxim (Bifrost) | A empresas |
| Agente personal que negocia con otros agentes | Sones (Londres) | Es su propio agente, no un filtro para el que ya tienes |
| Agentes que negocian agendas | Vela (YC 2026) | Solo agendas |
| Capa para que empresas traten con agentes personales | Decagon | A la empresa |
| Protocolo de agentes personales | Meta + Sierra (Muse negocia por la persona) | Lo define una gran empresa |
| Identidad criptográfica de agentes | Borradores IETF (OpenA2A AIP, A2A Trust) | Propuestas, no estándares |

**Hueco:** no encontramos un filtro del lado de la persona que funcione con cualquier agente y además negocie. Las fuentes son mezcladas (blogs del sector, materiales de vendedores, una sola nota sobre Sones), así que no verificamos cifras ni el funcionamiento de esos productos.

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

El proyecto empezó con otro nombre (Embajada) y otro caso. El diseño y el plan originales siguen en `docs/superpowers/` como historia.
