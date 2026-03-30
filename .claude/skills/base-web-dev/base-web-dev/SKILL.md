---
name: base-web-dev
description: >
  Master guide for building full-stack web applications using React (frontend) and Python FastAPI
  (backend), aimed at intermediate developers. Use this skill whenever the user asks about:
  building a web app, designing objects/models/services, creating React components or services,
  designing FastAPI endpoints or Pydantic schemas, structuring a full-stack project, UI/UX design
  patterns, connecting frontend to REST API, designing database schemas, object lifecycle and
  security patterns, service architecture, settings pages, or any architecture/design decisions
  in a React + FastAPI stack. Trigger even if the user only mentions one side (e.g., "how do I
  structure my FastAPI models" or "how do I build a service layer in React"). Also trigger when
  the user asks about object classification, ACL design, data release patterns, store management,
  or page construction patterns.
---

# Base Web App Development Guide (React + FastAPI)

This skill captures the full architecture for building scalable, maintainable web applications.
It adapts a battle-tested platform architecture (originally PHP+JS) into React + FastAPI idioms —
preserving all design principles, object lifecycles, and service patterns.

**Target:** Intermediate developers who know basics but want solid, production-grade patterns.

---

## Quick Navigation

| Topic | Section |
|---|---|
| Project structure | §1 |
| Service architecture & modeling | §2 |
| Object design & classification | §3 |
| Database schema design | §4 |
| Backend: FastAPI layers | §5 |
| Security & ACL | §6 |
| Data release & stores | §7 |
| React: components & services | §8 |
| Page construction & SPA routing | §9 |
| UI/UX design patterns | §10 |
| Settings pages | §11 |

For deep-dives, see `references/` files listed at the end.

---

## §1 — Project Structure

```
my-app/
├── frontend/                    # React SPA
│   ├── src/
│   │   ├── assets/              # Static files
│   │   ├── components/          # Reusable UI components (atomic)
│   │   ├── pages/               # Route-level page components
│   │   ├── services/            # API call layer — ALL HTTP calls live here
│   │   ├── hooks/               # Custom React hooks (data + logic)
│   │   ├── store/               # Global state (Zustand)
│   │   ├── types/               # TypeScript interfaces matching backend schemas
│   │   └── utils/               # Pure helpers
│   └── package.json
│
├── backend/                     # FastAPI app
│   ├── app/
│   │   ├── api/v1/              # Route handlers (thin — call services only)
│   │   ├── core/                # Config, security, DB session, dependencies
│   │   ├── models/              # SQLAlchemy ORM models
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── services/            # Business logic layer
│   │   ├── repositories/        # DB query layer (no business logic)
│   │   └── main.py
│   └── requirements.txt
│
└── docker-compose.yml
```

**Separation of concerns is non-negotiable:**
- API routes → call services only, never touch DB directly
- Services → business logic, no HTTP concerns
- Repositories → DB queries only, no business logic
- Components → UI only, data from hooks/services
- Hooks → data fetching + state, call services only

---

## §2 — Service Architecture & Modeling

### The Core Mental Model

Every app is organized around **Services**. A Service is the operational blueprint — it defines how a type of work is done. Service Instances are the actual running operations configured by users.

| Layer | What It Is | Analogy |
|---|---|---|
| **App** | Namespace + UI shell | A building (Sales, HR) |
| **Service Model** | Blueprint with rules | A floor plan |
| **Service Instance** | Configured operation | An actual office |
| **Standard Record** | Work product created | A document produced there |

### Identifying Service Models: The MECE Rule

Service models MUST be:
- **Mutually Exclusive** — no two models serve the same use case
- **Broadly Covering** — cover 90% of real-world cases (not every edge case)

Ask: **"What are the fundamentally different operational modes for this app?"**
A mode is different when it requires different input fields, execution logic, operator profiles, or integrations.

**Use ONE model** when differences are purely configuration (stages, fields).
**Use MANY models** when the platform must enforce structural differences.

### Common Model Patterns

| Pattern | When | Example |
|---|---|---|
| Process + Reference | App has workflow items AND master data | Sales: Pipeline + Account + Contact |
| Structured + Ad-hoc | Formal and informal processes | Requests: Approval + Direct |
| Audience Split | Same process, different audiences | Meetings: Internal + External |
| Universal Single | Maximum user flexibility | Workflows: one model, user-defined |

### Service Model → FastAPI Implementation

```python
# models/service.py — Service (the blueprint/instance)
class Service(Base):
    __tablename__ = "services"
    id = Column(Integer, primary_key=True)
    system_id = Column(Integer, nullable=False, index=True)  # tenant
    metatype = Column(String(32))       # app namespace, e.g. "sales"
    model_key = Column(String(64))      # e.g. "sales.pipeline"
    name = Column(String(255))
    input_model = Column(JSON)          # custom field definitions
    execution_model = Column(JSON)      # stages, SLA, approval config
    access_model = Column(JSON)         # privacy, teams
    counter_model = Column(JSON)        # auto-numbering
    sla_model = Column(JSON)
    owners = Column(JSON, default=list) # list of user IDs
    since = Column(Integer)
    last_update = Column(Integer)
```

---

## §3 — Object Design & Classification

Before writing code, classify every entity using these questions in order:

### Classification Questions

**Q1: "Is this the thing users create and process within a service?"**
→ YES = **Standard Record** (Deal, Request, Job, Product)
- Has `service_id` link field
- Has lifecycle (`status` field with states)
- Has `form` for custom field values
- Has `owners`, `followers`

**Q2: "Does this belong TO a specific standard record?"**
→ YES = **Child Object** (Todo, Note, Attachment)
- Has `parent_id` link
- Usually no independent lifecycle
- Inherits service scope from parent

**Q3: "Does this define HOW a service operates?"**
→ YES = **Service Config** (Stage, Access Gate)
- Has `service_id` link, created during setup
- Not created during daily operations

**Q4: "Is this shared reference data across services?"**
→ YES = **App-Scoped Definition** (Product Type, Category)
- Has `system_id` but NO service link
- Managed in app settings

**Q5: "Does this store external credentials?"**
→ YES = **Integration Object** (OAuth tokens, service accounts)
- Sensitive `config` field NEVER released to client

### Object Schemas by Type

**Standard Record:**
```python
# All standard records follow this base pattern
class RecordBase(Base):
    id: int (PK)
    system_id: int (indexed — tenant isolation)
    user_id: int           # creator
    service_id: int        # link to service
    name: str
    content: str           # description/body
    status: int            # lifecycle state
    owners: JSON           # list of user IDs
    followers: JSON        # list of user IDs
    form: JSON             # custom field values: [{"id": "cf_1", "value": ...}]
    data: JSON             # flexible runtime data
    config: JSON           # configuration
    token: str             # secure access token
    since: int             # unix timestamp
    last_update: int       # unix timestamp
```

**Lifecycle status convention:**
```python
STATUS_ACTIVE = 0      # or 1 — initial/in-progress
STATUS_DONE = 10       # success/completed (always 10)
STATUS_FAILED = -10    # terminal negative (always -10)
STATUS_RETURNED = -1   # reversible negative (returned for revision)
```

**Child Object:**
```python
# Lightweight, always has parent link
class ChildObject(Base):
    id: int (PK)
    system_id: int
    parent_id: int    # link to standard record
    name: str
    status: int       # if child has own lifecycle (e.g. todo: done/undone)
    real_order: int   # if orderable
    data: JSON
    since: int
    last_update: int
```

### What Goes in `data{}` vs Separate Table

```
Has own identity (ID, name) AND >5 fields AND own CRUD API?
  → YES: Separate table
  → NO: Embed in parent data{}

Examples embedded (NOT separate tables):
  - Agenda items in Meeting → meeting.data["agenda"]
  - RSVP states → meeting.data["attendees"]
  - Approval blocks → service.execution_model["approval"]["blocks"]

Examples as separate tables:
  - Todos in Workflows (have assignee, deadline, files)
  - Stages in Pipelines (have probability, owners, webhooks)
  - Notes in Meetings (have content, files, reactions)
```

---

## §4 — Database Schema Design

### Core Principles (No JOINs, No Foreign Keys)

```python
# PRINCIPLE: Denormalized, document-oriented on top of relational DB
# - NO SQL JOINs — fetch related data separately or pre-cache
# - NO foreign key constraints — use *_id int with *_export JSON alongside
# - Store arrays as JSON columns
# - All timestamps are Unix integers, never DATETIME
```

### Every Table Must Have

```python
class AnyModel(Base):
    id = Column(Integer, primary_key=True, autoincrement=True)
    system_id = Column(Integer, nullable=False, index=True)  # ALWAYS indexed
    since = Column(Integer)       # Unix timestamp: created_at
    last_update = Column(Integer) # Unix timestamp: updated_at
```

### The ID + Export Pattern (No JOINs)

Instead of foreign keys + JOINs, store an ID plus a cached JSON snapshot:

```python
# On a Deal that references a Contact:
contact_id = Column(Integer, default=0)
contact_export = Column(JSON)    # cached: {"id": 5, "name": "Jane", "email": "..."}

account_id = Column(Integer, default=0)
account_export = Column(JSON)    # cached: {"id": 3, "name": "Acme Corp"}

pipeline_id = Column(Integer)
stage_id = Column(Integer, default=0)
```

The `*_export` caches key fields so the record can be displayed without querying related tables.
**Update export fields whenever the related object changes.**

### Many-to-Many as JSON Arrays

```python
owners = Column(JSON, default=list)       # [123, 456, 789]
followers = Column(JSON, default=list)    # [user_ids]
labels = Column(JSON, default=list)       # ["label1", "label2"]
collaborators = Column(JSON, default=list)
```

### Naming Conventions

```
Table names: PascalCase plural
  Deals, Pipelines, PipelineStages, ContactContacts, WorkflowJobs

SQLAlchemy model → table:
  class Deal(Base): __tablename__ = "deals"
  class PipelineStage(Base): __tablename__ = "pipeline_stages"
```

### Following Pattern (Materialized Per-User View)

For objects where users need "My items" queries without JOINs:

```python
class DealFollowing(Base):
    __tablename__ = "deal_followings"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, index=True)     # which user's view
    object_id = Column(Integer, index=True)   # the deal
    object_export = Column(JSON)              # denormalized deal data

    # Denormalized for fast filtering:
    name = Column(String(255))
    status = Column(Integer)

    # Relationship flags:
    creating = Column(Integer, default=0)  # user created this
    owning = Column(Integer, default=0)    # user owns this
    following = Column(Integer, default=0)  # user follows

    system_id = Column(Integer, index=True)
    since = Column(Integer)
    last_update = Column(Integer)
```

### SQLAlchemy Full Example

```python
# models/deal.py
from sqlalchemy import Column, Integer, String, JSON, Text
from app.core.database import Base

class Deal(Base):
    __tablename__ = "deals"

    id = Column(Integer, primary_key=True, autoincrement=True)
    system_id = Column(Integer, nullable=False, index=True)
    user_id = Column(Integer)               # creator

    # Service link
    pipeline_id = Column(Integer, index=True)
    stage_id = Column(Integer, default=0)

    # Core fields
    name = Column(String(255))
    content = Column(Text)
    status = Column(Integer, default=1)     # ACTIVE=1, DONE=10, FAILED=-10

    # References (no JOINs — use export alongside)
    account_id = Column(Integer, default=0)
    account_export = Column(JSON)
    contact_id = Column(Integer, default=0)
    contact_export = Column(JSON)

    # Many-to-many as JSON
    owners = Column(JSON, default=list)
    followers = Column(JSON, default=list)
    labels = Column(JSON, default=list)

    # Flexible storage
    form = Column(JSON, default=list)       # custom field values
    data = Column(JSON, default=dict)
    config = Column(JSON, default=dict)

    # Monetary
    value = Column(Integer, default=0)
    currency_id = Column(Integer, default=0)

    # Timestamps (Unix int)
    since = Column(Integer)
    last_update = Column(Integer)
    token = Column(String(32))
```

---

## §5 — Backend: FastAPI Layers

### The Five Layers

```
Router (api/v1/)     → thin: validate HTTP, call service, return response
Service (services/)  → business logic: rules, validation, orchestration
Repository (repos/)  → DB queries only: no business logic
Schema (schemas/)    → Pydantic: request/response shape + validation
Model (models/)      → SQLAlchemy: table definition
```

### Schema Design (Pydantic)

```python
# schemas/deal.py
from pydantic import BaseModel
from typing import Optional, List, Any

class DealCreate(BaseModel):
    pipeline_id: int
    name: str
    value: Optional[int] = 0
    contact_id: Optional[int] = 0
    account_id: Optional[int] = 0
    owners: Optional[List[int]] = []
    form: Optional[List[dict]] = []

class DealUpdate(BaseModel):
    name: Optional[str] = None
    value: Optional[int] = None
    stage_id: Optional[int] = None

class DealResponse(BaseModel):
    id: int
    name: str
    status: int
    value: int
    pipeline_id: int
    stage_id: int
    owners: List[int]
    form: List[dict]
    # Export fields — always include cached related data:
    account_export: Optional[dict] = None
    contact_export: Optional[dict] = None
    since: int
    last_update: int

    class Config:
        from_attributes = True
```

### Repository Layer

```python
# repositories/deal_repo.py — DB queries ONLY
from sqlalchemy.orm import Session
from app.models.deal import Deal

class DealRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, id: int, system_id: int) -> Deal | None:
        # ALWAYS filter by system_id — tenant isolation
        return self.db.query(Deal).filter(
            Deal.id == id,
            Deal.system_id == system_id
        ).first()

    def get_by_pipeline(self, pipeline_id: int, system_id: int):
        return self.db.query(Deal).filter(
            Deal.pipeline_id == pipeline_id,
            Deal.system_id == system_id
        ).all()

    def create(self, obj: Deal) -> Deal:
        self.db.add(obj)
        self.db.commit()
        self.db.refresh(obj)
        return obj

    def save(self, obj: Deal) -> Deal:
        self.db.commit()
        self.db.refresh(obj)
        return obj
```

### Service Layer

```python
# services/deal_service.py — business logic
import time
from app.repositories.deal_repo import DealRepository
from app.schemas.deal import DealCreate
from app.models.deal import Deal
from app.core.events import EventBus  # for listener/event pattern

class DealService:
    def __init__(self, repo: DealRepository):
        self.repo = repo

    def create_deal(self, data: DealCreate, creator_id: int, system_id: int) -> Deal:
        # Validate pipeline exists and user has access
        pipeline = self.repo.get_pipeline(data.pipeline_id, system_id)
        if not pipeline:
            raise ValueError("Pipeline not found")

        now = int(time.time())
        deal = Deal(
            system_id=system_id,
            user_id=creator_id,
            pipeline_id=data.pipeline_id,
            name=data.name,
            value=data.value or 0,
            owners=data.owners or [creator_id],
            form=data.form or [],
            status=1,
            since=now,
            last_update=now,
        )

        # Denormalize related data (no JOINs later)
        if data.contact_id:
            contact = self.repo.get_contact(data.contact_id, system_id)
            if contact:
                deal.contact_id = contact.id
                deal.contact_export = {"id": contact.id, "name": contact.name}

        saved = self.repo.create(deal)

        # Fire events (listener pattern)
        EventBus.emit("deal.created", {"deal": saved, "actor_id": creator_id})

        return saved
```

### Router Layer

```python
# api/v1/deals.py — thin routing only
from fastapi import APIRouter, Depends, HTTPException, status
from app.schemas.deal import DealCreate, DealResponse
from app.services.deal_service import DealService
from app.core.deps import get_current_user, get_deal_service

router = APIRouter(prefix="/deals", tags=["deals"])

@router.post("/", response_model=DealResponse, status_code=201)
def create_deal(
    data: DealCreate,
    current_user = Depends(get_current_user),
    service: DealService = Depends(get_deal_service),
):
    try:
        return service.create_deal(data, current_user.id, current_user.system_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/{deal_id}", response_model=DealResponse)
def update_deal(
    deal_id: int,
    data: DealUpdate,
    current_user = Depends(get_current_user),
    service: DealService = Depends(get_deal_service),
):
    deal = service.get_deal(deal_id, current_user.system_id)
    if not deal:
        raise HTTPException(404, "Not found")
    if not service.can_edit(deal, current_user):
        raise HTTPException(403, "Permission denied")
    return service.update_deal(deal, data)
```

### REST API Conventions

| Action | Method | URL |
|---|---|---|
| List | GET | `/deals` |
| Get one | GET | `/deals/{id}` |
| Create | POST | `/deals` |
| Update | PUT | `/deals/{id}` |
| Partial update | PATCH | `/deals/{id}` |
| Delete | DELETE | `/deals/{id}` |
| State change | POST | `/deals/{id}/move`, `/deals/{id}/close` |
| Bulk | POST | `/deals/bulk/archive` |
| Child resource | POST | `/deals/{id}/todos` |

Paginated responses:
```python
{ "items": [...], "total": 50, "page": 1, "size": 20 }
```

---

## §6 — Security & ACL

### The Mandatory Security Sequence

**Every endpoint that operates on an object MUST follow this exact sequence:**

```python
# 1. LOAD
deal = repo.get_by_id(deal_id, current_user.system_id)

# 2. EXISTS — object must be found
if not deal:
    raise HTTPException(404, "Not found")

# 3. ISOLATION — system_id must match (tenant isolation)
# (Already enforced by always querying with system_id filter)

# 4. RELATIONS — if parent/service needed, validate it too
pipeline = repo.get_pipeline(deal.pipeline_id, current_user.system_id)
if not pipeline:
    raise HTTPException(400, "Invalid pipeline")

# 5. PERMISSION — check operation-specific permission
if not acl_service.can_edit(deal, current_user):
    raise HTTPException(403, "Permission denied")

# 6. OPERATE
service.update_deal(deal, data)

# 7. SAVE (inside service layer)

# 8. FIRE EVENTS (inside service layer)

# 9. RESPOND
return deal
```

**Steps 2 and 3 are NON-NEGOTIABLE.** Always query with `system_id` — never trust a bare ID.

### Permission Levels by Operation

```python
# CREATE — usually check service-level create permission
if not acl.can_create(pipeline, user): raise 403

# VIEW — lightest check: owner, follower, collaborator, admin
if not acl.can_view(deal, user): raise 403

# EDIT — stricter: owner, admin, collaborator with edit grant
if not acl.can_edit(deal, user): raise 403

# REMOVE — strictest: owner (if allowed), admin only
if not acl.can_remove(deal, user): raise 403

# STATE CHANGE — operation-specific
if not acl.can_move_stage(deal, user): raise 403
```

### ACL Service Pattern

```python
# services/acl_service.py
class DealACL:
    def can_view(self, deal: Deal, user: User) -> bool:
        if self._is_system_owner(user): return True
        if self._is_app_admin(user): return True
        if user.id in (deal.owners or []): return True
        if user.id in (deal.followers or []): return True
        return False

    def can_edit(self, deal: Deal, user: User) -> bool:
        if deal.status == Deal.STATUS_DONE: return False  # state check first
        if self._is_system_owner(user): return True
        if self._is_app_admin(user): return True
        if user.id in (deal.owners or []): return True
        return False

    def can_remove(self, deal: Deal, user: User) -> bool:
        if self._is_system_owner(user): return True
        if self._is_app_admin(user): return True
        return False
```

### Loader Security — List Queries

```python
# ALWAYS filter by system_id FIRST — every query
def get_deals(self, system_id: int, pipeline_id: int = None):
    query = self.db.query(Deal).filter(
        Deal.system_id == system_id  # ALWAYS FIRST
    )
    if pipeline_id:
        query = query.filter(Deal.pipeline_id == pipeline_id)
    return query.all()

# Validate filter inputs before using them
def get_filtered_deals(self, system_id: int, pipeline_id: int):
    pipeline = self.get_pipeline(pipeline_id, system_id)
    if not pipeline:
        return []  # don't use untrusted pipeline_id
    return self.get_deals(system_id, pipeline_id=pipeline.id)
```

---

## §7 — Data Release & Stores

### The Release Pattern (`to_response()`)

Every model has a single serialization point — controls what the client sees.
Strip sensitive fields. Include computed values and cached exports.

```python
# schemas/deal.py
def release(deal: Deal) -> dict:
    """Single serialization point — equivalent to PHP release()"""
    return {
        "id": deal.id,
        "name": deal.name,
        "status": deal.status,
        "value": deal.value,
        "pipeline_id": deal.pipeline_id,
        "stage_id": deal.stage_id,
        "owners": deal.owners or [],
        "followers": deal.followers or [],
        "form": deal.form or [],
        # Cached related data (no extra queries needed):
        "account_export": deal.account_export,
        "contact_export": deal.contact_export,
        # Computed:
        "is_overdue": deal.deadline and deal.deadline < int(time.time()),
        "since": deal.since,
        "last_update": deal.last_update,
        # NEVER include: token, internal config, passwords
    }
```

### Three Data Tiers (Backend → Frontend)

| Tier | What | When Sent | React Equivalent |
|---|---|---|---|
| **System data** | Users, currencies, roles, app config | Once on login | Zustand `systemStore` |
| **Page data** | Current object + relations | Every page navigation | React Query + page state |
| **Cache** | User preferences, view mode | Persists if accepted | localStorage + Zustand |

### React Store Architecture (Zustand)

```typescript
// store/systemStore.ts — persists across page navigations
interface SystemStore {
  viewer: User | null;
  people: User[];
  currencies: Currency[];
  systemConfig: SystemConfig | null;
}

// store/pageStore.ts — cleared on page navigation
interface PageStore {
  deal: Deal | null;
  pipeline: Pipeline | null;
  stages: Stage[];
  setDeal: (deal: Deal) => void;
  clearPage: () => void;
}
```

### React Query for Server State

```typescript
// hooks/useDeals.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dealService } from '../services/dealService';

export const useDeal = (id: number) =>
  useQuery({
    queryKey: ['deal', id],
    queryFn: () => dealService.getById(id),
  });

export const useUpdateDeal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: DealUpdate }) =>
      dealService.update(id, data),
    onSuccess: (updated) => {
      qc.setQueryData(['deal', updated.id], updated);  // sync all components
    },
  });
};
```

**Store update rule:** After any mutation, always invalidate/update the relevant query keys — equivalent to `{Obj}.sync.all(data)` in the original platform.

---

## §8 — React: Components & Services

### Component Architecture

Follow the **Container / Presentational** split:

```tsx
// Presentational — components/DealCard.tsx
interface DealCardProps {
  deal: Deal;
  onEdit: () => void;
  onMove: (stageId: number) => void;
}
export const DealCard = ({ deal, onEdit, onMove }: DealCardProps) => (
  <div className="card">
    <DealCover deal={deal} />
    <DealFields deal={deal} />
    <button onClick={onEdit}>Edit</button>
  </div>
);

// Container — pages/DealsPage.tsx
export const DealsPage = () => {
  const { pipeline_id } = useParams();
  const { data: deals, isLoading } = useDeals(pipeline_id);
  const updateDeal = useUpdateDeal();

  if (isLoading) return <Skeleton />;
  return deals.map(d => (
    <DealCard
      key={d.id}
      deal={d}
      onEdit={() => updateDeal.mutate({ id: d.id, data: editData })}
      onMove={(stageId) => updateDeal.mutate({ id: d.id, data: { stage_id: stageId } })}
    />
  ));
};
```

### Service Layer (API calls)

ALL HTTP calls live in `services/`. Never call fetch/axios directly from a component.

```typescript
// services/api.ts — shared axios instance
import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});
export default api;

// services/dealService.ts
export const dealService = {
  getAll: (pipelineId: number) => api.get<Deal[]>(`/deals?pipeline_id=${pipelineId}`),
  getById: (id: number) => api.get<Deal>(`/deals/${id}`).then(r => r.data),
  create: (data: DealCreate) => api.post<Deal>('/deals', data).then(r => r.data),
  update: (id: number, data: Partial<Deal>) => api.put<Deal>(`/deals/${id}`, data).then(r => r.data),
  move: (id: number, stageId: number) => api.post(`/deals/${id}/move`, { stage_id: stageId }),
  remove: (id: number) => api.delete(`/deals/${id}`),
};
```

### SOIL-Equivalent Component Structure

For a Standard Record (e.g., Deal), the React component tree mirrors the SOIL architecture:

```
src/features/deal/
├── components/
│   ├── DealCover.tsx          # Header banner with key info + status actions
│   ├── DealOverview.tsx       # Summary panel
│   ├── DealFields.tsx         # Custom field grid
│   ├── DealBoard.tsx          # Kanban/list container
│   ├── DealBoardItem.tsx      # Individual card
│   └── DealForm.tsx           # Create/edit form
├── hooks/
│   ├── useDeal.ts             # Single deal data + mutations
│   ├── useDeals.ts            # List data + filters
│   └── useDealACL.ts          # Client-side permission helpers
├── services/
│   └── dealService.ts         # API calls
├── store/
│   └── dealStore.ts           # Zustand slice
└── types/
    └── deal.ts                # TypeScript interfaces
```

---

## §9 — Page Construction & SPA Routing

### Two Rendering Modes

| Mode | When | What Loads |
|---|---|---|
| **Full load** | First visit / hard refresh | Full React app shell + page content |
| **SPA navigation** | Client-side link click | ONLY the page content component swaps |

The app shell (header, sidebar, navigation) loads **once**. React Router swaps only the content area — equivalent to the `#page` replacement in the original platform.

### React Router Setup

```tsx
// App.tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom';

export const App = () => (
  <BrowserRouter>
    <AppShell>  {/* Header + Sidebar — rendered ONCE, persists */}
      <Routes>
        <Route path="/deal/:id" element={<DealPage />} />
        <Route path="/deals" element={<DealsListPage />} />
        <Route path="/_/settings/*" element={<SettingsSPA />} />
        <Route path="/_/service/:id/*" element={<ServiceSettingsSPA />} />
      </Routes>
    </AppShell>
  </BrowserRouter>
);
```

### Page Action Pattern

Each page component mirrors the PHP action file:

```tsx
// pages/DealPage.tsx
export const DealPage = () => {
  const { id } = useParams();
  const { data: deal, isLoading, error } = useDeal(Number(id));
  const acl = useDealACL(deal);

  if (isLoading) return <PageSkeleton />;
  if (error || !deal) return <Page404 />;
  if (!acl.canView) return <Page403 />;

  return (
    <PageLayout>
      <DealCover deal={deal} />
      <DealMain>
        <DealOverview deal={deal} />
        <DealFields deal={deal} />
        <DealFeed dealId={deal.id} />
      </DealMain>
      <DealSidebar deal={deal} />
    </PageLayout>
  );
};
```

### Nested Route Routing

URL segments map to page variants:

```tsx
// /deal/:id/automations → DealAutomationsTab
// /deal/:id/contacts   → DealContactsTab

const DealPage = () => {
  const { id, tab } = useParams();
  return (
    <DealLayout dealId={id}>
      {tab === 'automations' && <DealAutomations />}
      {tab === 'contacts' && <DealContacts />}
      {!tab && <DealOverview />}
    </DealLayout>
  );
};
```

---

## §10 — UI/UX Design Patterns

### Design Philosophy

This is a **dense, data-rich business application**. Prioritize:
- **Information density** — show more data with less whitespace
- **Clarity** — clean hierarchy, subtle separators (not heavy borders)
- **Functional color** — color conveys meaning (status, priority), not decoration
- **Consistency** — every list, detail, and form page follows the same structural patterns

---

### Spacing & Alignment Rules (Non-Negotiable)

#### 1. Consistent Margin & Padding
All spacing must use the 4px scale — never arbitrary values.

```css
/* ✓ CORRECT — values from the scale */
padding: 8px 16px;
gap: 12px;
margin-bottom: 16px;

/* ✗ WRONG — arbitrary values */
padding: 7px 14px;
gap: 11px;
margin-bottom: 18px;
```

Every container at the same level of the hierarchy uses **identical** padding. Page body padding is always `20px`. Card/section inner padding is always `16px` horizontal. Section headers are always `12px 20px`. Never mix values across siblings.

```css
/* Page level — always 20px */
.page-body { padding: 20px; }

/* Card header — always 12px top/bottom, 20px left/right */
.section-card-head { padding: 12px 20px; }

/* Card body — always 16px 20px */
.section-card-body { padding: 16px 20px; }

/* Table cells — always 10px top/bottom, 16px left/right */
.data-table td, .data-table th { padding: 10px 16px; }

/* List items — always 8px top/bottom, 20px left/right */
.menu-item { padding: 8px 20px; }
```

#### 2. Vertical Alignment — All Elements on the Same Line

Every row, flex container, or inline group **must** vertically center its children. No exceptions.

```css
/* ✓ CORRECT — every flex row has align-items: center */
.header-left   { display: flex; align-items: center; gap: 4px; }
.menu-item     { display: flex; align-items: center; gap: 8px; }
.td-user       { display: flex; align-items: center; gap: 6px; }
.badge-row     { display: flex; align-items: center; gap: 8px; }
.page-header   { display: flex; align-items: center; gap: 16px; }

/* ✗ WRONG — missing align-items */
.header-left   { display: flex; gap: 4px; }  /* children misalign */
```

Icons, labels, badges, and avatars on the same line must share the **same vertical midpoint**. Achieve this by:
- Setting explicit `height` on the container (e.g., `height: 42px` for header)
- Using `align-items: center` on every flex parent
- Never relying on line-height alone for vertical centering
- SVG icons: always `display: block` to eliminate inline descender gaps

```css
/* Icon inside button — always block, consistent size */
.hbtn svg  { width: 15px; height: 15px; display: block; }
.menu-item svg { width: 14px; height: 14px; display: block; flex-shrink: 0; }
```

#### 3. Spacing Between Sibling Groups

Use a consistent gap within groups, and `hdiv` separators between groups:

| Context | Gap value | Rule |
|---|---|---|
| Header icon buttons | `gap: 2px` | Tight — same group |
| Header zones (left/center/right) | `hdiv` separator | Always divide zones |
| Sidebar menu items | `gap: 8px` (icon + label) | Inside each item |
| Card grid (stats) | `gap: 12px` | Between stat cards |
| Action buttons row | `gap: 8px` | Between buttons |
| Form field rows | `gap: 12px` | Between form fields |

#### 4. Anti-Patterns

```
✗ Mixed padding values on sibling cards
✗ align-items missing on any flex row
✗ Different gap values for the same component across pages
✗ Inline elements using top/bottom margin instead of gap on parent
✗ Icons floating above or below their sibling text
✗ Pixel-nudging with position: relative / top: 1px — fix the flex layout instead
```

---

### Sidebar Navigation Modes

The sidebar has **exactly two modes** — it is **never hidden or collapsed to zero width**:

| Mode | Width | Shows | Toggle lives in… |
|---|---|---|---|
| **Full menu** | `220px` | Icon + text label | Toggle button at the **bottom of the sidebar** |
| **Icon panel** | `52px` | Icon only, tooltip on hover | Toggle button at the **bottom of the sidebar** |

```
FULL MENU (220px)              ICON PANEL (52px)
┌──────────────────────┐       ┌────┐
│ ⊞  Overview          │       │ ⊞  │ ← tooltip: "Overview"
│ ≡  All Items         │       │ ≡  │
│ ◉  My Tasks          │       │ ◉  │
│ ──────────────────── │       │ ── │
│ ▦  Analytics         │       │ ▦  │
│ ⏰  Activity Log      │       │ ⏰  │
│                      │       │    │
│ ══ Help Center ═════ │       │ ── │
│ [💬] [🔔] [📄]       │       │[💬]│
│  Chat News  Docs      │       │[🔔]│
└──────────────────────┘       │[📄]│
                                └────┘
```

**Rules:**
- The sidebar footer is a **Help Center section**, always at the bottom — not a collapse toggle
- The Help Center section contains exactly **3 icon buttons**: Chat, What's New, Release Docs
- In full-menu mode: buttons sit in a row with labels below each icon, separated from nav by a top border
- In icon-panel mode: buttons stack vertically, icon only, tooltip on hover
- Never set `width: 0` or `display: none` on the sidebar — it always occupies space
- In icon-panel mode, nav item labels are hidden but icons remain visible and clickable
- Active state (left border + background tint) applies in both nav modes
- Tooltips required in icon-panel mode (`title` attribute at minimum)

**Header hamburger (≡) is a different control** — it opens a *separate overlay panel* that slides in over the layout. It does **not** affect the sidebar.

```
Header ≡ button  → opens/closes an OVERLAY PANEL (slides in from left, covers content)
Sidebar footer   → Help Center: Chat, What's New, Release Docs (always visible)
```

```css
/* Sidebar shell — two modes only */
#menu {
  width: var(--sidebar-full);    /* 220px */
  flex-shrink: 0;
  display: flex; flex-direction: column;
  background: var(--bg-white);
  border-right: 1px solid var(--border-subtle);
  overflow: hidden;
  transition: width 0.2s ease;
}
#menu.icon-panel { width: var(--sidebar-compact); } /* 52px */

/* Scrollable nav items */
.menu-scroll { flex: 1; overflow-y: auto; padding: 12px 0; }

/* Menu item — flex row, always aligned */
.menu-item {
  display: flex; align-items: center;
  gap: 8px; padding: 8px 20px;
  color: var(--text-secondary); font-size: 13px;
  cursor: pointer; border-left: 2px solid transparent;
  white-space: nowrap; transition: background 0.15s, color 0.15s;
}
.menu-item:hover  { background: var(--bg-hover); color: var(--text-primary); }
.menu-item.active { background: #ddeaff; color: var(--color-active); border-left-color: var(--color-active); font-weight: 600; }
.menu-item svg    { width: 15px; height: 15px; display: block; flex-shrink: 0; }

/* Icon-panel: center icons, hide labels */
#menu.icon-panel .menu-item { padding: 8px 0; justify-content: center; gap: 0; }
#menu.icon-panel .menu-item .label { display: none; }
#menu.icon-panel .menu-section-label { opacity: 0; height: 0; padding: 0; overflow: hidden; }
#menu.icon-panel .menu-divider { margin: 6px 8px; }

/* ── Help Center footer — fixed 40px, always at the bottom of sidebar ── */
.menu-footer {
  height: 40px;           /* FIXED — never taller */
  flex-shrink: 0;
  border-top: 1px solid var(--border-subtle);
  display: flex; align-items: center; justify-content: space-around;
  padding: 0 8px;
}
.menu-footer-btn {
  flex: 1; height: 100%;
  display: flex; align-items: center; justify-content: center;
  gap: 6px;
  border: none; background: transparent;
  border-radius: 4px; cursor: pointer;
  color: var(--text-muted); font-size: 11px;
  transition: background 0.15s, color 0.15s;
  white-space: nowrap; padding: 0 4px;
}
.menu-footer-btn:hover { background: var(--bg-hover); color: var(--color-active); }
.menu-footer-btn svg { width: 15px; height: 15px; display: block; flex-shrink: 0; }

/* Icon-panel: same 40px height, icons only centered, labels hidden */
#menu.icon-panel .menu-footer { padding: 0; }
#menu.icon-panel .menu-footer-btn { flex-direction: column; gap: 0; }
#menu.icon-panel .menu-footer-btn span { display: none; }
```

```tsx
// Sidebar with Help Center footer
<nav id="menu" className={mode === 'icon-panel' ? 'icon-panel' : ''}>
  <div className="menu-scroll">
    {/* nav items */}
  </div>

  {/* Help Center — always 3 buttons, always visible */}
  <div className="menu-footer">
    <button className="menu-footer-btn" title="Chat with us">
      <IconChat />
      <span>Chat</span>
    </button>
    <button className="menu-footer-btn" title="What's new">
      <IconBell />
      <span>What's New</span>
    </button>
    <button className="menu-footer-btn" title="Release docs">
      <IconDoc />
      <span>Docs</span>
    </button>
  </div>
</nav>

// Header hamburger — opens a SEPARATE overlay panel
<button className="hbtn" onClick={toggleOverlay} title="Menu">
  <IconHamburger />
</button>
```

---

### Button Consistency Rules

All interactive controls must be **consistent in size, position, and visual weight** across the entire UI.

#### Fixed button sizes — never deviate

| Size class | Height | H-padding | Font | Use for |
|---|---|---|---|---|
| `.btn-xs` | `26px` | `8px` | `12px` | Dense table row actions |
| `.btn-sm` | `28px` | `10px` | `12px` | Page header actions, toolbar |
| `.btn` (default) | `32px` | `12px` | `13px` | Forms, dialogs, modals |
| `.btn-lg` | `36px` | `16px` | `14px` | Hero CTAs, empty states |
| `.hbtn` (icon only) | `30px` | — | — | Header, toolbars |

#### Button order — primary action always rightmost

```
[Secondary]  [Stroked]  [Primary]   ← always right-to-left by weight
[Cancel]     [Save]                 ← Cancel left, Save right
[Delete]     [Cancel]  [Confirm]    ← Destructive left, Confirm right
```

```html
<!-- ✓ CORRECT — primary on the right -->
<div class="action-row">
  <button class="btn btn-stroked btn-sm">Export</button>
  <button class="btn btn-primary btn-sm">+ New Item</button>
</div>

<!-- ✗ WRONG — primary on the left -->
<div class="action-row">
  <button class="btn btn-primary btn-sm">+ New Item</button>
  <button class="btn btn-stroked btn-sm">Export</button>
</div>
```

#### Buttons on the same line must share the same size class

```html
<!-- ✓ CORRECT — all btn-sm in the same row -->
<button class="btn btn-stroked btn-sm">Cancel</button>
<button class="btn btn-primary btn-sm">Save</button>

<!-- ✗ WRONG — mixing sizes in the same row -->
<button class="btn btn-stroked">Cancel</button>
<button class="btn btn-primary btn-sm">Save</button>
```

#### Consistent gap between buttons

Always `gap: 8px` between buttons in any row — never margin, always gap on the parent container.

```css
.action-row, .ph-right, .form-actions {
  display: flex; align-items: center; gap: 8px;
}
```

### Color Usage Rules

```css
/* Status colors — use semantic tokens, not raw hex */
--color-active: #1974d8;    /* primary/CTA */
--color-success: #22a35a;   /* done/won */
--color-danger: #e03e3e;    /* failed/lost/delete */
--color-warning: #d97706;   /* pending/warning */
--color-neutral: #888888;   /* inactive/disabled */

/* Never use heavy borders — keep subtle */
border: 1px solid rgba(0,0,0,0.1);  /* ✓ subtle */
border: 2px solid #cccccc;          /* ✗ too heavy */
```

### Spacing Scale

```css
/* 4px-based increments only */
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
```

### Layout Dimensions

```css
--header-height: 42px;          /* ALWAYS 42px — never 55px */
--sidebar-width: 220px;
--border-radius-default: 4px;   /* inputs, cards, buttons */
--border-radius-pill: 13px;     /* tags, badges, status chips */
--border-radius-circle: 50%;    /* avatars */
```

### Header Anatomy (42px, strict layout)

The header has **three fixed zones**:

```
┌──────────────────────────────────────────────────────────────────┐
│  [≡] [R Rework]  [nav icons]  │  [Search]  │  [+] | [🔔][⏰][👤] │
│  ← LEFT ZONE ─────────────── │ ─ CENTER ─ │ ── RIGHT ZONE ─────→ │
└──────────────────────────────────────────────────────────────────┘
```

| Zone | Contents | Notes |
|---|---|---|
| **Left** | Hamburger (overlay toggle), Logo + App name, separator, nav icon buttons | Nav = icon-only |
| **Center** | Search bar (stretches to fill middle) | Global search |
| **Right** | Create `+`, separator, Bell, Clock, Avatar | Fixed order, all same .hbtn size |

**Rules:**
- Height is **42px** — never taller
- **Hamburger (≡) in header** opens/closes a **separate overlay panel** over the layout — it does NOT touch the sidebar
- **Sidebar toggle** lives at the **bottom of the sidebar** — never in the header
- Navigation items are **icon-only** — no text labels, `title` tooltip on hover
- **Create `+`** = icon only, opens a dropdown of creatable object types
- **Right cluster order** (fixed): `[+]` → separator → `[bell]` → `[clock]` → `[avatar]`
- No text buttons anywhere in header except app name
- All icon buttons use `.hbtn`: identical `30×30px`, same radius, same hover
- **Line separators** divide groups: `[hamburger+logo+nav]` | `[search]` | `[create]` | `[bell+clock+avatar]`

---

### SVG Icon Rules

**Always use edge (stroke/path, no fill) SVG icons for navigation and UI controls.**

| Context | Style | Rule |
|---|---|---|
| **Navigation icons** (header nav, sidebar) | Edge — `stroke`, no `fill` | Always outline style |
| **Action icons** (buttons, toolbars) | Edge — `stroke`, no `fill` | Always outline style |
| **Status / semantic icons** (badges, indicators) | Filled — `fill` allowed | Only for meaning-carrying symbols |
| **Logo mark** | Filled allowed | Brand identity only |

**Edge icon pattern:**
```html
<!-- ✓ CORRECT — stroke only, no fill on paths -->
<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"
     stroke-linecap="round" stroke-linejoin="round">
  <path d="M2 4h12M2 8h12M2 12h8"/>
</svg>

<!-- ✗ WRONG — filled paths in nav/action icons -->
<svg viewBox="0 0 16 16" fill="currentColor">
  <path d="M2 3h12v1.5H2zm0 4h12v1.5H2z"/>
</svg>
```

**Stroke width scale:**
```
stroke-width="1.5"   — default (16×16 viewBox)
stroke-width="1.25"  — fine/subtle, small sizes
stroke-width="2"     — bold/emphasis
```

**Always declare on the `<svg>` root, not per-path:**
```html
<svg viewBox="0 0 16 16" fill="none" stroke="currentColor"
     stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <!-- all child paths inherit -->
</svg>
```

### Header Section Separators

Logical icon groups are separated by thin vertical line dividers (`hdiv`):

```
[☰] [R Rework] | [⊞] [≡] [◇] [★] | ─── search ─── | [+] | [🔔][⏰][JD]
               ↑                   ↑                  ↑    ↑
            separator           separator          sep   sep
```

```html
<div class="header-left">
  <button class="hbtn" title="Menu"><IconMenu /></button>
  <div class="app-logo">...</div>
  <div class="hdiv"></div>                    <!-- after logo, before nav -->
  <nav class="header-nav">...</nav>
</div>
<div class="hdiv"></div>                      <!-- between nav and search -->
<div class="header-search">...</div>
<div class="hdiv"></div>                      <!-- between search and right -->
<div class="header-right">
  <button class="hbtn" title="Create"><IconPlus /></button>
  <div class="hdiv"></div>                    <!-- between create and notifications -->
  <button class="hbtn" title="Notifications"><IconBell /></button>
  <button class="hbtn" title="Reminders"><IconClock /></button>
  <button class="hbtn-avatar">...</button>
</div>
```

```css
.hdiv {
  width: 1px; height: 18px;
  background: var(--border-subtle);
  margin: 0 4px; flex-shrink: 0;
}
```

```tsx
// Header structure
<header id="header">                          // height: 42px
  {/* LEFT ZONE */}
  <div class="header-left">
    <button class="header-icon-btn" title="Menu">
      <IconEdgeMenu />                        // hamburger / edge icon
    </button>
    <div class="logo-mark">⬡</div>
    <span class="app-name">Rework</span>
    <nav class="header-nav">
      <button class="header-icon-btn active" title="Dashboard"><IconGrid /></button>
      <button class="header-icon-btn" title="Requests"><IconList /></button>
      <button class="header-icon-btn" title="Workflows"><IconFlow /></button>
      <button class="header-icon-btn" title="Sales"><IconStar /></button>
    </nav>
  </div>

  {/* CENTER ZONE */}
  <div class="header-search">
    <IconSearch />
    <input type="text" placeholder="Search..." />
  </div>

  {/* RIGHT ZONE */}
  <div class="header-right">
    <button class="header-icon-btn" title="Create new" onClick={openCreateDropdown}>
      <IconPlus />                            // dropdown opens below
    </button>
    <button class="header-icon-btn" title="Notifications"><IconBell /></button>
    <button class="header-icon-btn" title="Reminders"><IconClock /></button>
    <button class="header-avatar" title="Account">
      <Avatar user={viewer} size="sm" />    // opens user menu
    </button>
  </div>
</header>
```

```css
#header {
  height: 42px;                              /* FIXED — never override */
  display: flex;
  align-items: center;
  padding: 0 8px;
  gap: 4px;
  background: var(--bg-header);
  border-bottom: 1px solid var(--border-subtle);
}
.header-left  { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.header-search {
  flex: 1;                                   /* stretches to fill center */
  max-width: 480px;
  margin: 0 auto;
  display: flex; align-items: center; gap: 6px;
  background: var(--bg-form);
  border-radius: var(--radius-default);
  padding: 0 10px; height: 28px;
}
.header-right { display: flex; align-items: center; gap: 2px; margin-left: auto; flex-shrink: 0; }

/* Icon buttons in header */
.header-icon-btn {
  width: 30px; height: 30px;
  border: none; background: transparent;
  border-radius: var(--radius-default);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; color: var(--text-secondary);
  transition: all 0.2s;
}
.header-icon-btn:hover  { background: var(--bg-hover); color: var(--text-primary); }
.header-icon-btn.active { background: #e8f0fb; color: var(--color-active); }

.app-name { font-size: 14px; font-weight: 700; color: var(--text-primary); margin: 0 6px; }
```

### Component Size System

```css
/* Buttons */
.btn-xs   { height: 26px; padding: 0 8px;  font-size: 12px; }
.btn-sm   { height: 28px; padding: 0 10px; font-size: 13px; }
.btn      { height: 32px; padding: 0 12px; font-size: 13px; }
.btn-lg   { height: 37px; padding: 0 16px; }

/* Avatars */
.avatar-sm  { width: 20px;  height: 20px; }
.avatar     { width: 28px;  height: 28px; }  /* default in header */
.avatar-md  { width: 32px;  height: 32px; }
.avatar-lg  { width: 40px;  height: 40px; }
.avatar-xl  { width: 64px;  height: 64px; }
```

### Status Badges

```tsx
// Always pill-shaped, colored bg, white text
const StatusBadge = ({ status }: { status: number }) => {
  const map = {
    1: { label: 'Active', color: 'blue' },
    10: { label: 'Done', color: 'green' },
    '-10': { label: 'Failed', color: 'red' },
    '-1': { label: 'Returned', color: 'yellow' },
  };
  const s = map[status] ?? { label: 'Unknown', color: 'gray' };
  return <span className={`badge badge-${s.color}`}>{s.label}</span>;
};
```

### Data Tables

```css
/* No outer border on table */
/* 1px bottom border on each row */
.table-row { border-bottom: 1px solid rgba(0,0,0,0.1); }
.table-row:hover { background: #f6f6f6; }
/* Compact rows: 12–16px vertical padding */
/* Status columns use colored badges */
```

### Loading & Error States

Always handle three states for any async data:

```tsx
const DataView = () => {
  const { data, isLoading, error } = useDeals();
  if (isLoading) return <Skeleton />;           // skeleton, not spinner
  if (error) return <ErrorBanner message={error.message} />;
  if (!data?.length) return <EmptyState />;     // empty state with CTA
  return <DataTable rows={data} />;
};
```

### Anti-Patterns (Do NOT)

- Don't add excessive whitespace — keep it information-dense
- Don't use border-radius > 13px (except circles for avatars)
- Don't use color for decoration — only for meaning
- Don't use heavy borders — keep separators subtle
- Don't add animations beyond simple hover transitions (`transition: all 0.2s`)
- Don't center-align body text
- Don't use card-heavy layouts where a table would show more data

---

## §11 — Settings Pages

### Two Settings Scopes

| Scope | URL | Who | What |
|---|---|---|---|
| **App Settings** | `/_/settings/{tab}` | App admins | Cross-service config: service list, shared definitions, roles, logs |
| **Service Settings** | `/_/service/{id}/{tab}` | Service owners | Per-service config: fields, stages, permissions, webhooks |

### Settings SPA Pattern

Settings render as overlay panels on top of the main app:

```tsx
// pages/settings/AppSettings.tsx
const AppSettings = () => {
  const { tab } = useParams();
  return (
    <SettingsLayout>
      <SettingsSidebar>
        <MenuSection label="Services">
          <MenuItem to="/_/settings/services" label="All Services" />
        </MenuSection>
        <MenuSection label="Operations">
          <MenuItem to="/_/settings/roles" label="Roles" />
          <MenuItem to="/_/settings/teams" label="Teams" />
        </MenuSection>
        <MenuSection label="Admin">
          <MenuItem to="/_/settings/logs" label="Activity Logs" />
        </MenuSection>
      </SettingsSidebar>
      <SettingsBody>
        {tab === 'services' && <ServicesTab />}
        {tab === 'roles' && <RolesTab />}
        {tab === 'logs' && <LogsTab />}
      </SettingsBody>
    </SettingsLayout>
  );
};
```

### Service Settings

```tsx
// pages/settings/ServiceSettings.tsx
const ServiceSettings = () => {
  const { id, tab } = useParams();
  const { data: service } = useService(id);

  if (!service) return <NotFound />;

  return (
    <SettingsLayout title={service.name} subtitle="Service Settings">
      <SettingsSidebar>
        <MenuItem to={`/_/service/${id}/general`} label="General" />
        <MenuItem to={`/_/service/${id}/fields`} label="Custom Fields" />
        <MenuItem to={`/_/service/${id}/stages`} label="Stages" />
        <MenuItem to={`/_/service/${id}/permissions`} label="Permissions" />
        <MenuItem to={`/_/service/${id}/webhooks`} label="Webhooks" />
      </SettingsSidebar>
      <SettingsBody>
        {tab === 'general' && <ServiceGeneralTab service={service} />}
        {tab === 'fields' && <ServiceFieldsTab service={service} />}
        {tab === 'stages' && <ServiceStagesTab service={service} />}
      </SettingsBody>
    </SettingsLayout>
  );
};
```

### Tab Ordering (Always)

```
1. General (always first)
2. Core operational: stages, approval, fields
3. Access & permissions
4. Integrations: webhooks, automation
5. Advanced: counter, SLA, e-sign
6. Logs (always last)
```

---

## §12 — Reference Files

For deeper detail, read the relevant reference:

| Topic | File |
|---|---|
| Full object build checklist (all 8 layers) | `references/how-to-build-object.md` |
| Service modeling deep-dive | `references/service-modeling.md` |
| Auth, JWT, session patterns | `references/auth.md` |
| React state management patterns | `references/react-state.md` |
| Database schema patterns | `references/database.md` |

Read a reference only when the user's question specifically requires that depth.
