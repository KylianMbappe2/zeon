"""Esencia Norte's own agent: a LangGraph graph with the shop's pricing policy (no model).

It only decides. The TypeScript side signs the reply and writes the order in Postgres.
"""
from typing import Literal, NotRequired, TypedDict

from langgraph.graph import END, START, StateGraph

NAME = "Esencia Norte"
LIST_PRICE = 1350
FLOOR = 1050


class State(TypedDict):
    type: str  # the incoming message type: request, counter, propose, accept...
    price: NotRequired[float]
    reply: NotRequired[dict]


def leer(s: State) -> dict:
    return {}


def by_type(s: State) -> Literal["cotizar", "evaluar"]:
    return "cotizar" if s["type"] == "request" else "evaluar"


def cotizar(s: State) -> dict:
    return {"reply": {"type": "counter", "price": LIST_PRICE}}


def acceptable(s: State) -> Literal["aceptar", "rechazar"]:
    price = s.get("price")
    return "aceptar" if price is not None and price >= FLOOR and s["type"] in ("accept", "counter", "propose") else "rechazar"


def evaluar(s: State) -> dict:
    return {}


def aceptar(s: State) -> dict:
    return {"reply": {"type": "accept", "price": s["price"]}}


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
    """One incoming message (type + body) → the shop's reply (type, and price when it has one)."""
    body = msg.get("body") or {}
    state: State = {"type": str(msg.get("type", ""))}
    if body.get("price") is not None:
        state["price"] = body["price"]
    return graph.invoke(state)["reply"]
