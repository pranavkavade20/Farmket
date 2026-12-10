import logging
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.tokens import AccessToken

logger = logging.getLogger(__name__)
User = get_user_model()


@database_sync_to_async
def get_user(user_id):
    try:
        return User.objects.get(id=user_id)
    except User.DoesNotExist:
        return AnonymousUser()


class JWTAuthMiddleware:
    """
    Custom ASGI middleware that authenticates WebSocket connections via JWT
    (query string `?token=...` or `Authorization: Bearer ...`) and enforces
    `user.is_active` and `token_version` parity with `VersionedJWTAuthentication`.
    """
    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        query_string = scope.get("query_string", b"").decode()
        query_params = parse_qs(query_string)
        token = query_params.get("token", [None])[0]

        if not token:
            headers = dict(scope.get("headers", []))
            if b"authorization" in headers:
                auth_header = headers[b"authorization"].decode()
                if auth_header.startswith("Bearer "):
                    token = auth_header.split(" ", 1)[1]

        scope["token_version"] = None

        if token:
            try:
                access_token = AccessToken(token)
                user_id = access_token.payload.get("user_id")
                token_version = access_token.payload.get("token_version")
                user = await get_user(user_id)

                if not user.is_authenticated or not user.is_active:
                    logger.warning("WS Auth rejected: inactive or missing user_id=%s", user_id)
                    scope["user"] = AnonymousUser()
                elif token_version is not None and token_version != user.token_version:
                    logger.warning("WS Auth rejected: invalidated token_version for user_id=%s", user_id)
                    scope["user"] = AnonymousUser()
                else:
                    scope["user"] = user
                    scope["token_version"] = token_version
            except Exception as exc:
                logger.warning("WS Auth rejected: invalid token (%s)", exc)
                scope["user"] = AnonymousUser()
        else:
            if "user" not in scope or not scope["user"].is_authenticated:
                scope["user"] = AnonymousUser()

        return await self.inner(scope, receive, send)


def JWTAuthMiddlewareStack(inner):
    return JWTAuthMiddleware(inner)
