# Authentication & Security Patterns

---

## Auth Pipeline (FastAPI + JWT)

### Login Flow

```python
# services/auth_service.py
class AuthService:
    def login(self, email: str, password: str, system_id: int):
        user = user_repo.get_by_email(email, system_id)
        if not user or not verify_password(password, user.hashed_password):
            raise ValueError("Invalid credentials")
        if user.locked:
            raise ValueError("Account locked")
        return self._create_tokens(user)

    def _create_tokens(self, user):
        access_token = create_access_token({"sub": str(user.id), "sid": user.system_id})
        refresh_token = create_refresh_token({"sub": str(user.id)})
        return {"access_token": access_token, "refresh_token": refresh_token}
```

### JWT Token Structure

```python
# core/security.py
from jose import jwt
from datetime import datetime, timedelta

SECRET_KEY = settings.SECRET_KEY
ALGORITHM = "HS256"

def create_access_token(data: dict, expires_minutes: int = 30):
    expire = datetime.utcnow() + timedelta(minutes=expires_minutes)
    return jwt.encode({**data, "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)

def verify_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(401, "Invalid token")
```

### Dependency Injection

```python
# core/deps.py
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer

security = HTTPBearer()

async def get_current_user(credentials = Depends(security), db = Depends(get_db)):
    payload = verify_token(credentials.credentials)
    user_id = int(payload.get("sub"))
    system_id = int(payload.get("sid"))
    user = user_repo.get_by_id(user_id, system_id, db)
    if not user:
        raise HTTPException(401, "User not found")
    return user
```

## Brute Force Protection

```python
# Track failed attempts per IP/user, progressive lockout
class LoginShield:
    MAX_ATTEMPTS = 5
    LOCKOUT_SECONDS = [30, 60, 300, 900, 3600]  # progressive

    def check(self, key: str):
        attempts = cache.get(f"login_attempts:{key}", 0)
        if attempts >= self.MAX_ATTEMPTS:
            raise ValueError("Too many failed attempts")

    def record_failure(self, key: str):
        attempts = cache.incr(f"login_attempts:{key}")
        delay = self.LOCKOUT_SECONDS[min(attempts - 1, len(self.LOCKOUT_SECONDS) - 1)]
        cache.expire(f"login_attempts:{key}", delay)

    def clear(self, key: str):
        cache.delete(f"login_attempts:{key}")
```

## CSRF Protection

```python
# For form submissions, use CSRF tokens
# With SPA + JWT (Bearer header), CSRF is less critical but good practice:
def generate_csrf_token(session_id: str) -> str:
    return hmac.new(SECRET_KEY.encode(), session_id.encode(), "sha256").hexdigest()
```

## Session Management

```python
# Multi-tenant session: always scope by system_id
# Session cookie naming:
#   single-tenant:  "session"
#   multi-tenant:   "session_{system_id}"

# React: store token in memory (preferred) or httpOnly cookie
# Never store token in localStorage for high-security apps
```

## Input Security

```python
# Always sanitize inputs:
from fastapi import Query
from pydantic import validator

class SearchParams(BaseModel):
    query: str
    page: int = Query(default=1, ge=1)
    size: int = Query(default=20, ge=1, le=100)

    @validator('query')
    def sanitize_query(cls, v):
        return v.strip()[:200]  # limit length

# For rich text, use bleach:
import bleach
ALLOWED_TAGS = ['b', 'i', 'u', 'p', 'br', 'ul', 'li', 'a']
def purify_html(text: str) -> str:
    return bleach.clean(text, tags=ALLOWED_TAGS, strip=True)
```

## CORS Setup

```python
# main.py
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,  # ["http://localhost:5173"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

## Service Account Security

```python
# Never release credentials to client
class ServiceAccount(Base):
    config = Column(JSON)   # credentials — NEVER in response
    meta = Column(JSON)     # sensitive — NEVER in response
    data = Column(JSON)     # safe to release

def release(account: ServiceAccount) -> dict:
    return {
        "id": account.id,
        "name": account.name,
        "data": account.data,
        # config and meta are NEVER included
    }
```

## React: Auth State

```typescript
// store/authStore.ts
interface AuthStore {
  token: string | null;
  viewer: User | null;
  setToken: (token: string) => void;
  logout: () => void;
}

// Axios interceptor: auto-attach token
api.interceptors.request.use(cfg => {
  const token = useAuthStore.getState().token;
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// Axios interceptor: handle 401
api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);
```
