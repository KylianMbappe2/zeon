# Neo: la idea

## En un párrafo

Tu agente ya puede buscar y comprar por ti, pero en internet hay otros agentes esperando a que alguien busque para mandarle spam. Neo se pone en medio. Revisa quién escribe y qué pide, frena el spam, comprueba que cada resultado sea lo que pediste, negocia con el agente de la tienda y te entrega el link limpio. Te pregunta antes de cerrar un trato o cuando todo pasa de tu tope. Pagar siempre te toca a ti.

La mayoría de la gente usará un agente fácil, como Muse. Hermes es para gente más técnica. Neo trabaja entre los dos.

## Situaciones de compra

| Situación | Qué hace Neo |
|---|---|
| Buscar un producto con un tope | Revisa los resultados y entrega el link limpio |
| Un agente te escribe porque buscaste algo | Lo frena: no lo conoces y es spam |
| El agente de una tienda quiere venderte | Negocia con el precio real de internet, sin decir tu tope |
| Un aviso de paquete detenido que pide $39 | Lo frena: pide datos de pago |
| Una oferta demasiado barata | La descarta: precio fuera de rango |
| Vender tu bici | Filtra a los compradores que estafan |
| Las compras de un familiar mayor | Pregunta más veces |

**Ya funcionan:** las cinco primeras. Las demás son hacia dónde puede crecer.

## Mejor y peor caso

- **Mejor:** tienes el link en menos de un minuto, sin spam, a mejor precio y con una pregunta como máximo.
- **Peor:** Neo descarta una tienda buena que no conoce. Es molesto, pero no cuesta dinero.

## Lo que ya existe (investigación del 2026-12-10)

| Qué | Quién | ¿A quién protege? |
|---|---|---|
| Puertas de enlace y firewalls para agentes | Kong, MuleSoft, Gravitee, Maxim (Bifrost) | A empresas |
| Agente personal que negocia con otros agentes | Sones (Londres) | Es su propio agente, no un filtro para el que ya tienes |
| Agentes que negocian agendas | Vela (YC 2026) | Solo agendas |
| Capa para que empresas traten con agentes personales | Decagon | A la empresa |
| Protocolo de agentes personales | Meta + Sierra (Muse negocia por la persona) | Lo define una gran empresa |
| Identidad criptográfica de agentes | Borradores IETF (OpenA2A AIP, A2A Trust) | Propuestas, no estándares |

**Hueco:** no encontramos un filtro del lado de la persona que funcione con cualquier agente. Las fuentes son mezcladas (blogs del sector, materiales de vendedores, una sola nota sobre Sones), así que no verificamos cifras ni el funcionamiento de esos productos.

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
