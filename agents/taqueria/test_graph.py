from graph import GROUP_FLOOR, LIST_PRICE, NAME, graph, respond

SLOT = "2026-12-18T20:00"


def test_request_gets_the_list_price():
    assert respond({"type": "request", "body": {"slot": SLOT, "partySize": 4}}) == {"type": "counter", "pricePerPerson": LIST_PRICE, "place": NAME}


def test_group_counter_at_or_above_the_floor_is_accepted():
    assert respond({"type": "counter", "body": {"slot": SLOT, "partySize": 4, "pricePerPerson": 270}}) == {"type": "accept", "pricePerPerson": 270, "place": NAME}
    assert respond({"type": "counter", "body": {"slot": SLOT, "partySize": 4, "pricePerPerson": GROUP_FLOOR}})["type"] == "accept"


def test_below_the_floor_or_small_group_is_rejected():
    assert respond({"type": "counter", "body": {"slot": SLOT, "partySize": 4, "pricePerPerson": GROUP_FLOOR - 1}}) == {"type": "reject"}
    assert respond({"type": "counter", "body": {"slot": SLOT, "partySize": 3, "pricePerPerson": 300}}) == {"type": "reject"}


def test_list_price_is_accepted_for_any_group():
    assert respond({"type": "accept", "body": {"slot": SLOT, "partySize": 2, "pricePerPerson": LIST_PRICE}})["type"] == "accept"


def test_no_slot_or_no_price_is_rejected():
    assert respond({"type": "counter", "body": {"partySize": 4, "pricePerPerson": 300}}) == {"type": "reject"}
    assert respond({"type": "counter", "body": {"slot": SLOT, "partySize": 4}}) == {"type": "reject"}
    assert respond({"type": "info", "body": {"slot": SLOT, "partySize": 4, "pricePerPerson": 300}}) == {"type": "reject"}


def test_the_graph_has_the_spanish_nodes():
    assert {"leer", "cotizar", "evaluar", "aceptar", "rechazar"} <= set(graph.get_graph().nodes)
