"""HTTP front for the taquería's graph. Local only: binds 127.0.0.1. POST /respond, GET /health."""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from graph import respond

MAX_BODY = 64 * 1024


def _no_constants(name: str):
    raise ValueError(f"{name} no es un número válido")


class Handler(BaseHTTPRequestHandler):
    timeout = 5  # seconds per socket read: a stalled client cannot hold a thread forever

    def _send(self, code: int, payload: dict) -> None:
        data = json.dumps(payload, allow_nan=False).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send(200, {"ok": True, "agent": "langgraph-python"})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self) -> None:
        if self.path != "/respond":
            return self._send(404, {"error": "not found"})
        try:
            size = int(self.headers.get("content-length") or 0)
        except ValueError:
            return self._send(400, {"error": "bad size"})
        if size <= 0 or size > MAX_BODY:
            return self._send(413 if size > MAX_BODY else 400, {"error": "bad size"})
        try:
            msg = json.loads(self.rfile.read(size), parse_constant=_no_constants)
            if not isinstance(msg, dict):
                raise ValueError("not an object")
            self._send(200, respond(msg))
        except Exception as e:  # malformed input: the embassy falls back to its scripted taquería
            self._send(400, {"error": str(e)[:200]})

    def log_message(self, fmt: str, *args) -> None:  # quiet: one line per request
        print(f"taqueria {self.command} {self.path} {args[1] if len(args) > 1 else ''}", flush=True)


if __name__ == "__main__":
    port = int(os.environ.get("ZEON_TAQUERIA_PORT", "8787"))
    print(f"Tacos El Güero (LangGraph, Python) en http://127.0.0.1:{port}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
