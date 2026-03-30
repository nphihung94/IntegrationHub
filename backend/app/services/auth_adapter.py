"""Auth adapters — inject credentials into outbound HTTP requests."""
import base64
from abc import ABC, abstractmethod


class AuthAdapter(ABC):
    @abstractmethod
    def inject(self, headers: dict, params: dict) -> tuple[dict, dict]:
        """Inject auth into headers/params. Returns (headers, params)."""
        ...


class JWTAdapter(AuthAdapter):
    def __init__(self, cred_data: dict):
        self.token = cred_data.get("token", "")

    def inject(self, headers: dict, params: dict) -> tuple[dict, dict]:
        headers["Authorization"] = f"Bearer {self.token}"
        return headers, params


class OAuth2Adapter(AuthAdapter):
    def __init__(self, cred_data: dict):
        self.access_token = cred_data.get("access_token", "")

    def inject(self, headers: dict, params: dict) -> tuple[dict, dict]:
        headers["Authorization"] = f"Bearer {self.access_token}"
        return headers, params


class APIKeyAdapter(AuthAdapter):
    def __init__(self, cred_data: dict):
        self.api_key = cred_data.get("api_key", "")
        self.header_name = cred_data.get("header_name", "X-Api-Key")
        self.in_query = cred_data.get("in_query", False)
        self.query_param = cred_data.get("query_param", "api_key")

    def inject(self, headers: dict, params: dict) -> tuple[dict, dict]:
        if self.in_query:
            params[self.query_param] = self.api_key
        else:
            headers[self.header_name] = self.api_key
        return headers, params


class BasicAdapter(AuthAdapter):
    def __init__(self, cred_data: dict):
        u = cred_data.get("username", "")
        p = cred_data.get("password", "")
        encoded = base64.b64encode(f"{u}:{p}".encode()).decode()
        self.header_value = f"Basic {encoded}"

    def inject(self, headers: dict, params: dict) -> tuple[dict, dict]:
        headers["Authorization"] = self.header_value
        return headers, params


class NoAuthAdapter(AuthAdapter):
    def inject(self, headers: dict, params: dict) -> tuple[dict, dict]:
        return headers, params


def get_auth_adapter(auth_method: str, cred_data: dict) -> AuthAdapter:
    adapters = {
        "jwt": JWTAdapter,
        "oauth2": OAuth2Adapter,
        "api_key": APIKeyAdapter,
        "basic": BasicAdapter,
    }
    cls = adapters.get(auth_method)
    if cls is None or auth_method == "none":
        return NoAuthAdapter()
    return cls(cred_data)
