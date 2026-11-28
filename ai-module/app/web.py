import asyncio
import hmac
import json
import logging
import time
from collections import deque
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .config import Settings
from .models import validate_tree


def error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


class Guard:
    def __init__(self, app: ASGIApp, settings: Settings):
        self.app = app
        self.cfg = settings
        self.hits: deque[float] = deque()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        if scope["path"] != "/health":
            expected = ("Bearer " + self.cfg.ai_module_api_key.get_secret_value()).encode()
            if not hmac.compare_digest(headers.get(b"authorization", b""), expected):
                await error(401, "UNAUTHORIZED", "A service bearer token is required")(
                    scope, receive, send
                )
                return
            now = time.monotonic()
            while self.hits and self.hits[0] <= now - 60:
                self.hits.popleft()
            if len(self.hits) >= self.cfg.rate_limit_per_min:
                await error(429, "RATE_LIMIT", "Request limit reached")(scope, receive, send)
                return
            self.hits.append(now)
        data = bytearray()
        deadline = time.monotonic() + self.cfg.request_timeout_s
        while True:
            try:
                async with asyncio.timeout(deadline - time.monotonic()):
                    message = await receive()
            except TimeoutError:
                await error(504, "REQUEST_TIMEOUT", "Request body timed out")(scope, receive, send)
                return
            if message["type"] == "http.disconnect":
                return
            data.extend(message.get("body", b""))
            if len(data) > 200_000:
                await error(413, "BODY_TOO_LARGE", "Request exceeds 200 KB")(scope, receive, send)
                return
            if not message.get("more_body"):
                break
        if data and scope["method"] == "POST":
            try:
                validate_tree(json.loads(data), self.cfg.max_input_chars_per_field)
            except (json.JSONDecodeError, UnicodeDecodeError, RecursionError):
                await error(400, "INVALID_INPUT", "Malformed JSON")(scope, receive, send)
                return
            except ValueError:
                await error(422, "INVALID_INPUT", "Check text fields and privacy limits")(
                    scope, receive, send
                )
                return

        async def replay() -> Message:
            return {"type": "http.request", "body": bytes(data), "more_body": False}

        request_id = uuid4().hex
        scope.setdefault("state", {})["request_id"] = request_id

        async def respond(message: Message) -> None:
            if message["type"] == "http.response.start":
                message["headers"] = list(message.get("headers", [])) + [
                    (b"x-request-id", request_id.encode())
                ]
            await send(message)

        await self.app(scope, replay, respond)


def configure(app: FastAPI, cfg: Settings) -> None:
    logger = logging.getLogger("fledge.ai")
    logger.setLevel(cfg.log_level.upper())
    if not logger.handlers:
        logger.addHandler(logging.StreamHandler())
    for name in ("httpx", "httpcore"):
        logging.getLogger(name).setLevel(logging.WARNING)
    app.add_middleware(Guard, settings=cfg)
    if cfg.allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[x.strip() for x in cfg.allowed_origins.split(",")],
            allow_methods=["GET", "POST"],
            allow_headers=["Authorization", "Content-Type"],
        )

    @app.exception_handler(RequestValidationError)
    async def invalid(_: Request, exc: RequestValidationError) -> JSONResponse:
        malformed = any(e["type"] == "json_invalid" for e in exc.errors())
        return error(
            400 if malformed else 422,
            "INVALID_INPUT",
            "Malformed JSON" if malformed else "Check input fields, types, privacy and limits",
        )

    @app.exception_handler(Exception)
    async def unexpected(_: Request, exc: Exception) -> JSONResponse:
        return error(500, "INTERNAL_ERROR", "Unexpected service error")
