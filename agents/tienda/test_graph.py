from graph import FLOOR, LIST_PRICE, graph, respond


def test_request_gets_the_list_price():
    assert respond({"type": "request", "body": {}}) == {"type": "counter", "price": LIST_PRICE}


def test_a_price_at_or_above_the_floor_is_accepted():
    assert respond({"type": "counter", "body": {"price": 1080}}) == {"type": "accept", "price": 1080}
    assert respond({"type": "counter", "body": {"price": FLOOR}})["type"] == "accept"
    assert respond({"type": "accept", "body": {"price": LIST_PRICE}})["type"] == "accept"


def test_below_the_floor_no_price_or_another_type_is_rejected():
    assert respond({"type": "counter", "body": {"price": FLOOR - 1}}) == {"type": "reject"}
    assert respond({"type": "counter", "body": {}}) == {"type": "reject"}
    assert respond({"type": "info", "body": {"price": LIST_PRICE}}) == {"type": "reject"}


def test_the_graph_has_the_spanish_nodes():
    assert {"leer", "cotizar", "evaluar", "aceptar", "rechazar"} <= set(graph.get_graph().nodes)
