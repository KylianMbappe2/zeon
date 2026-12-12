# Firewall con generalista y dos subagentes

Aprobado por Jonathan el 2026-12-11 (opción A). Demo: 2026-12-12 antes de las 14:00.

## Por qué

Jonathan quiere que el generalista se quede en el firewall y que haya dos subagentes propios: uno contra el spam y otro para negociar. Debe ser seguro y eficiente, y verse en pantalla.

## Qué se construye

- **Firewall (grafo de LangGraph de recepción):** `puerta` (reglas + antispam) → `generalista` → `bloquear` | `admitir`.
- **Generalista:** decide en código, sin leer texto ajeno. Bloquea si hay cualquier razón. Si admite, elige el especialista por tipo y tema del mensaje. Si eso no alcanza, usa la etiqueta de tema que dio el antispam. Si duda, elige `ninguno`. Ya no llama al modelo, y la skill `generalista` se quita.
- **Subagente antispam:**
  - Es el único que lee el texto de otros agentes. Está aislado: sin herramientas y con salida cerrada.
  - Devuelve `category` (limpio, spam, phishing, suplantacion, inyeccion), `topic` (precio, horario, verificacion, otro) y `why`. Cualquier categoría que no sea `limpio` cuenta como `manipulacion`.
  - Corre en Haiku y falla cerrado. Reemplaza a la skill `portero`.
- **Subagente negociador:** sigue el patrón OG-Narrator. El código fija la oferta: primero el 90 % del límite y después el 95 %, redondeado hacia abajo a decenas, siempre por debajo de lo pedido. Claude solo redacta el mensaje y recibe lo pedido y la oferta, nunca el límite. Si el mensaje no trae la oferta, o trae un precio mayor que no sea lo pedido, se usa una plantilla.
- **Pantalla:**
  - Los pensamientos de cada subagente llevan su nombre.
  - Cada bloqueo muestra la categoría que dio el antispam.
  - El mensaje admitido dice a qué especialista lo mandó el generalista.
  - El pilar central dice "Firewall generalista" y muestra los dos subagentes con su modelo.

## Por qué así

Las fuentes son el patrón Dual LLM y el de minimizar el contexto (arXiv 2506.08837), OG-Narrator (ACL 2024, arXiv 2402.15813) y la cascada de reglas baratas primero.

Se descartaron dos opciones:
- **El supervisor prefabricado de LangGraph:** una llamada extra por mensaje, una dependencia nueva, y no hay llamadas a herramientas propias con Claude Code por suscripción.
- **Subagentes de Claude Code:** un proceso por subagente, y empujan a darles herramientas.

## Fuera de alcance

- Una caché de remitentes en cuarentena: en la demo cada intruso manda un solo mensaje.
- Más de dos rondas de negociación.
