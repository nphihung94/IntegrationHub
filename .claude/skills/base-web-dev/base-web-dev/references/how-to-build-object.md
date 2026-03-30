# How to Build an Object — Full Stack Checklist

> Read this when asked to implement a new object from scratch.
> Prerequisite: classify the object first (§3 of SKILL.md).

---

## The 8 Layers (SOIL Pattern)

| Layer | Backend | Frontend |
|---|---|---|
| 1 | SQLAlchemy model | TypeScript interface |
| 2 | Repository (queries) | — |
| 3 | Service (business logic) | API service file |
| 4 | Pydantic schemas (in/out) | — |
| 5 | FastAPI router | React Query hooks |
| 6 | ACL service | Client ACL hook |
| 7 | Events/listener | Store sync |
| 8 | Settings page | Settings components |

Not all objects need all 8 layers. See §3 of SKILL.md for which layers each role needs.

---

## Step 1: Backend Model

```python
# models/{obj}.py
class MyObject(Base):
    __tablename__ = "{objects}"

    id = Column(Integer, primary_key=True)
    system_id = Column(Integer, nullable=False, index=True)  # REQUIRED
    user_id = Column(Integer)          # creator
    service_id = Column(Integer, index=True)  # if service-scoped

    name = Column(String(255))
    content = Column(Text)
    status = Column(Integer, default=1)

    # References — always ID + export pair:
    related_id = Column(Integer, default=0)
    related_export = Column(JSON)

    # Flexible storage:
    owners = Column(JSON, default=list)
    followers = Column(JSON, default=list)
    form = Column(JSON, default=list)    # custom field values
    data = Column(JSON, default=dict)
    config = Column(JSON, default=dict)

    since = Column(Integer)
    last_update = Column(Integer)
    token = Column(String(32))

    # Status constants on the class:
    STATUS_ACTIVE = 1
    STATUS_DONE = 10
    STATUS_FAILED = -10
```

## Step 2: Pydantic Schemas

```python
# schemas/{obj}.py
class MyObjectCreate(BaseModel):
    service_id: int
    name: str
    owners: Optional[List[int]] = []
    form: Optional[List[dict]] = []

class MyObjectUpdate(BaseModel):
    name: Optional[str] = None
    # add updatable fields

class MyObjectResponse(BaseModel):
    id: int
    name: str
    status: int
    owners: List[int]
    form: List[dict]
    related_export: Optional[dict] = None  # always include exports
    since: int
    last_update: int

    class Config:
        from_attributes = True
```

## Step 3: Repository

```python
# repositories/{obj}_repo.py
class MyObjectRepository:
    def get_by_id(self, id: int, system_id: int):
        return db.query(MyObject).filter(
            MyObject.id == id,
            MyObject.system_id == system_id  # ALWAYS
        ).first()

    def list_by_service(self, service_id: int, system_id: int):
        return db.query(MyObject).filter(
            MyObject.system_id == system_id,  # FIRST
            MyObject.service_id == service_id
        ).all()
```

## Step 4: Service Layer

```python
# services/{obj}_service.py
class MyObjectService:
    def create(self, data: MyObjectCreate, user_id: int, system_id: int):
        # 1. Validate related objects
        # 2. Build model instance
        # 3. Denormalize exports
        # 4. Save
        # 5. Fire events
        pass

    def update(self, obj: MyObject, data: MyObjectUpdate, user: User):
        # Apply updates, save, fire events
        pass
```

## Step 5: Router

```python
# api/v1/{objects}.py
router = APIRouter(prefix="/{objects}", tags=["{objects}"])

@router.post("/", response_model=MyObjectResponse, status_code=201)
def create(data: MyObjectCreate, user=Depends(get_current_user), service=Depends(...)):
    try:
        return service.create(data, user.id, user.system_id)
    except ValueError as e:
        raise HTTPException(400, str(e))
```

## Step 6: ACL Service

```python
# services/{obj}_acl.py
class MyObjectACL:
    def can_view(self, obj, user) -> bool: ...
    def can_edit(self, obj, user) -> bool: ...
    def can_remove(self, obj, user) -> bool: ...
```

## Step 7: Events (Listener Pattern)

```python
# events/{obj}_events.py
# Fire after create/edit/remove:
EventBus.emit("myobj.created", {"obj": obj, "actor": user_id})
EventBus.emit("myobj.edited", {"obj": obj, "changes": diff})

# Handlers (notifications, webhooks, FTS, counters):
@EventBus.on("myobj.created")
def on_created(data):
    send_notifications(data["obj"])
    trigger_webhooks(data["obj"])
    update_search_index(data["obj"])
```

## Step 8: Frontend Feature Folder

```
src/features/{obj}/
├── components/
│   ├── {Obj}Cover.tsx        # Header + key info + status actions
│   ├── {Obj}Overview.tsx     # Summary panel
│   ├── {Obj}Fields.tsx       # Custom field grid
│   ├── {Obj}BoardItem.tsx    # Card for list view
│   └── {Obj}Form.tsx         # Create/edit form
├── hooks/
│   ├── use{Obj}.ts           # Single object + mutations
│   └── use{Obj}s.ts          # List + filters
├── services/
│   └── {obj}Service.ts       # All API calls
└── types/
    └── {obj}.ts              # TypeScript interfaces
```

---

## Checklist

- [ ] SQLAlchemy model with system_id, since, last_update
- [ ] Pydantic Create/Update/Response schemas
- [ ] Response includes export fields (no extra queries on frontend)
- [ ] Repository always filters by system_id
- [ ] Service validates related objects before operating
- [ ] ACL service with can_view / can_edit / can_remove
- [ ] Router follows security sequence (load → exists → permission → operate)
- [ ] Events fired after create/edit/remove
- [ ] React Query hooks for data fetching
- [ ] React service file (all HTTP calls)
- [ ] TypeScript interface matches Response schema
- [ ] Component tree: Cover, Overview, Fields, Board/List, Form
- [ ] Loading + error + empty states handled
- [ ] Settings tab (if service config or app definition)
