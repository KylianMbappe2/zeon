import http.client
import json
import threading
from http.server import ThreadingHTTPServer

import pytest

from server import Handler


@pytest.fixture(scope="module")
def port():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield srv.server_address[1]
    srv.shutdown()


def post(port: int, body: bytes, headers: dict) -> tuple[int, dict]:
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    c.request("POST", "/respond", body=body, headers=headers)
    r = c.getresponse()
    return r.status, json.loads(r.read() or b"{}")


def test_a_bad_content_length_is_a_400_not_a_dropped_connection(port):
    assert post(port, b"{}", {"content-length": "abc"})[0] == 400


def test_infinity_or_nan_in_the_input_is_refused(port):
    body = b'{"type": "counter", "body": {"slot": "s", "partySize": 4, "pricePerPerson": Infinity}}'
    assert post(port, body, {"content-length": str(len(body))})[0] == 400


def test_a_normal_request_gets_the_quote(port):
    body = json.dumps({"type": "request", "body": {"slot": "s", "partySize": 4}}).encode()
    assert post(port, body, {"content-length": str(len(body))}) == (200, {"type": "counter", "pricePerPerson": 350, "place": "Tacos El Güero"})
