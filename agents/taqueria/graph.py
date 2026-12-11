"""Tacos El Güero's own agent: a LangGraph graph with the restaurant's pricing policy (no model).

It only decides. The Embassy (TypeScript) signs the reply and books the table in Postgres.
"""
from typing import Literal, NotRequired, TypedDict

from langgraph.graph import END, START, StateGraph

NAME = "Tacos El Güero"
LIST_PRICE = 350
GROUP_FLOOR = 260  # per person, for groups of GROUP_MIN or more
GROUP_MIN = 4


class State(TypedDict):
    type: str  # the incoming message type: request, counter, propose, accept...
    slot: NotRequired[str]
    partySize: NotRequired[int]
    pricePerPerson: NotRequired[float]
    reply: NotRequired[dict]


def leer(s: State) -> dict:
    return {}


def by_type(s: State) -> Literal["cotizar", "evaluar"]:
    return "cotizar" if s["type"] == "request" else "evaluar"


def cotizar(s: State) -> dict:
    return {"reply": {"type": "counter", "pricePerPerson": LIST_PRICE, "place": NAME}}


def acceptable(s: State) -> Literal["aceptar", "rechazar"]:
    price, party = s.get("pricePerPerson"), s.get("partySize", 0)
    ok = price is not None and (price >= LIST_PRICE or (party >= GROUP_MIN and price >= GROUP_FLOOR))
    return "aceptar" if ok and s.get("slot") and s["type"] in ("accept", "counter", "propose") else "rechazar"


def evaluar(s: State) -> dict:
    return {}


def aceptar(s: State) -> dict:
    return {"reply": {"type": "accept", "pricePerPerson": s["pricePerPerson"], "place": NAME}}


def rechazar(s: State) -> dict:
    return {"reply": {"type": "reject"}}


def build():
    g = StateGraph(State)
    for name, fn in [("leer", leer), ("cotizar", cotizar), ("evaluar", evaluar), ("aceptar", aceptar), ("rechazar", rechazar)]:
        g.add_node(name, fn)
    g.add_edge(START, "leer")
    g.add_conditional_edges("leer", by_type, ["cotizar", "evaluar"])
    g.add_conditional_edges("evaluar", acceptable, ["aceptar", "rechazar"])
    for end in ("cotizar", "aceptar", "rechazar"):
        g.add_edge(end, END)
    return g.compile()


graph = build()


def respond(msg: dict) -> dict:
    """One incoming message (type + body) → the restaurant's reply (type, and price/place when it has them)."""
    body = msg.get("body") or {}
    state: State = {"type": str(msg.get("type", ""))}
    for k in ("slot", "partySize", "pricePerPerson"):
        if body.get(k) is not None:
            state[k] = body[k]
    return graph.invoke(state)["reply"]
