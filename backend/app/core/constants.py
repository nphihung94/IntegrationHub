# Status codes (shared across all entities)
STATUS_PENDING = 0    # draft / unverified
STATUS_ACTIVE = 1     # healthy, running
STATUS_PAUSED = -1    # reversible stop
STATUS_ERROR = -2     # auto-set on failure threshold
STATUS_DONE = 10      # terminal success (execution logs)
STATUS_FAILED = -10   # terminal failure / deleted / revoked / archived

# Workspace member roles
ROLE_VIEWER = 0
ROLE_MEMBER = 1
ROLE_ADMIN = 5
ROLE_OWNER = 10

# Credential types
CRED_TYPE_API_KEY = "api_key"
CRED_TYPE_OAUTH2 = "oauth2"
CRED_TYPE_JWT = "jwt"
CRED_TYPE_BASIC = "basic"
CRED_TYPE_CUSTOM = "custom"

# Integration types
INTEGRATION_TYPE_REST_API = "rest_api"
INTEGRATION_TYPE_OAUTH2_APP = "oauth2_app"
INTEGRATION_TYPE_WEBHOOK_OUTBOUND = "webhook_outbound"
INTEGRATION_TYPE_INTERNAL = "internal"

# Auth methods
AUTH_METHOD_JWT = "jwt"
AUTH_METHOD_OAUTH2 = "oauth2"
AUTH_METHOD_API_KEY = "api_key"
AUTH_METHOD_BASIC = "basic"
AUTH_METHOD_NONE = "none"

# Triggered by
TRIGGERED_BY_API = "api"
TRIGGERED_BY_WEBHOOK = "webhook"
TRIGGERED_BY_MANUAL = "manual"
TRIGGERED_BY_SCHEDULED = "scheduled"
