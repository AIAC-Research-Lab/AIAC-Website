"""
In-memory Supabase / PostgREST / Storage test double for unit and API testing.
Never touches any external or production Supabase database.
"""

from copy import deepcopy
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Any, Callable, Dict, List, Optional
from uuid import uuid4

from postgrest.exceptions import APIError


class _FakeResult:
    def __init__(self, data: Any, count: Optional[int] = None) -> None:
        self.data = data
        self.count = count


class _FakeStorageBucket:
    def __init__(self, storage: "_FakeStorage", bucket_name: str) -> None:
        self.storage = storage
        self.bucket_name = bucket_name

    def upload(self, path: str, file: bytes, file_options: Optional[dict] = None):
        if self.storage.fail_on_upload:
            raise RuntimeError("Simulated storage upload failure")
        bucket_store = self.storage.files.setdefault(self.bucket_name, {})
        bucket_store[path] = {
            "content": file,
            "file_options": file_options or {},
        }
        return {"path": path}

    def get_public_url(self, path: str) -> str:
        return f"{self.storage.base_url}/storage/v1/object/public/{self.bucket_name}/{path}"

    def create_signed_url(self, path: str, expires_in: int) -> Dict[str, Any]:
        if self.storage.fail_on_sign:
            raise RuntimeError("Simulated storage sign failure")
        signed = (
            f"{self.storage.base_url}/storage/v1/object/sign/"
            f"{self.bucket_name}/{path}?token=signed-{expires_in}-{uuid4().hex[:8]}"
        )
        return {"signedURL": signed, "signedUrl": signed}

    def remove(self, paths: List[str]) -> List[Dict[str, Any]]:
        bucket_store = self.storage.files.setdefault(self.bucket_name, {})
        removed = []
        for path in paths:
            if path in bucket_store:
                del bucket_store[path]
                removed.append({"name": path})
        return removed


class _FakeStorage:
    def __init__(self, base_url: str = "https://mock-project.supabase.co") -> None:
        self.base_url = base_url
        self.files: Dict[str, Dict[str, Dict[str, Any]]] = {}
        self.fail_on_upload: bool = False
        self.fail_on_sign: bool = False

    def from_(self, bucket_name: str) -> _FakeStorageBucket:
        return _FakeStorageBucket(self, bucket_name)


class _FakeAuth:
    def __init__(self, tokens: Optional[Dict[str, Dict[str, Any]]] = None) -> None:
        self.tokens = tokens or {
            "admin-token": {
                "id": "11111111-1111-1111-1111-111111111111",
                "email": "admin@aiac.edu",
                "app_metadata": {"role": "admin"},
                "user_metadata": {},
            },
            "faculty-token": {
                "id": "22222222-2222-2222-2222-222222222222",
                "email": "faculty@aiac.edu",
                "app_metadata": {"role": "faculty"},
                "user_metadata": {},
            },
            "student-token": {
                "id": "33333333-3333-3333-3333-333333333333",
                "email": "student@aiac.edu",
                "app_metadata": {"role": "student"},
                "user_metadata": {},
            },
            "spoofed-token": {
                "id": "44444444-4444-4444-4444-444444444444",
                "email": "attacker@aiac.edu",
                "app_metadata": {},
                "user_metadata": {"role": "admin"},
            },
        }

    def get_user(self, jwt: Optional[str] = None):
        if not jwt or jwt not in self.tokens:
            raise ValueError("Invalid JWT")
        info = self.tokens[jwt]
        user = SimpleNamespace(
            id=info["id"],
            email=info["email"],
            app_metadata=info.get("app_metadata", {}),
            user_metadata=info.get("user_metadata", {}),
        )
        return SimpleNamespace(user=user)


class _FakeTableQuery:
    def __init__(self, db: "FakeSupabaseClient", table_name: str) -> None:
        self.db = db
        self.table_name = table_name
        self._op = "select"
        self._select_expr = "*"
        self._count_mode: Optional[str] = None
        self._filters: List[Callable[[Dict[str, Any]], bool]] = []
        self._orders: List[tuple[str, bool, bool]] = []
        self._range: Optional[tuple[int, int]] = None
        self._payload: Any = None

    def select(self, columns: str = "*", count: Optional[str] = None):
        self._op = "select"
        self._select_expr = columns
        self._count_mode = count
        return self

    def insert(self, payload: Any):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload: Dict[str, Any]):
        self._op = "update"
        self._payload = payload
        return self

    def delete(self):
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any):
        self._filters.append(lambda row: str(row.get(col)) == str(val) if row.get(col) is not None and val is not None else row.get(col) == val)
        return self

    def neq(self, col: str, val: Any):
        self._filters.append(lambda row: str(row.get(col)) != str(val))
        return self

    def in_(self, col: str, vals: List[Any]):
        val_strs = {str(v) for v in vals}
        self._filters.append(lambda row: row.get(col) is not None and str(row.get(col)) in val_strs)
        return self

    def ilike(self, col: str, pattern: str):
        needle = pattern.strip("%").lower()
        self._filters.append(lambda row: needle in str(row.get(col) or "").lower())
        return self

    def like(self, col: str, pattern: str):
        if pattern.endswith("%"):
            prefix = pattern[:-1]
            self._filters.append(lambda row: str(row.get(col) or "").startswith(prefix))
        else:
            self._filters.append(lambda row: str(row.get(col) or "") == pattern)
        return self

    def gte(self, col: str, val: Any):
        self._filters.append(lambda row: row.get(col) is not None and str(row.get(col)) >= str(val))
        return self

    def lte(self, col: str, val: Any):
        self._filters.append(lambda row: row.get(col) is not None and str(row.get(col)) <= str(val))
        return self

    def order(self, col: str, desc: bool = False, nullsfirst: bool = True):
        self._orders.append((col, desc, nullsfirst))
        return self

    def range(self, start: int, end: int):
        self._range = (start, end)
        return self

    def _matches(self, row: Dict[str, Any]) -> bool:
        return all(fn(row) for fn in self._filters)

    def _attach_joins(self, rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        result = [deepcopy(r) for r in rows]
        if self.table_name == "projects" and "pods(" in self._select_expr:
            pods_by_id = {str(p["id"]): deepcopy(p) for p in self.db.tables["pods"]}
            for r in result:
                pod = pods_by_id.get(str(r.get("pod_id")))
                if pod:
                    r["pods"] = {
                        "id": pod["id"],
                        "slug": pod["slug"],
                        "number": pod["number"],
                        "badge": pod["badge"],
                        "name": pod["name"],
                    }
        elif self.table_name == "updates" and "pods(" in self._select_expr:
            pods_by_id = {str(p["id"]): deepcopy(p) for p in self.db.tables["pods"]}
            for r in result:
                pod = pods_by_id.get(str(r.get("pod_id")))
                r["pods"] = (
                    {
                        "id": pod["id"],
                        "slug": pod["slug"],
                        "number": pod["number"],
                        "badge": pod["badge"],
                        "name": pod["name"],
                    }
                    if pod
                    else None
                )
        return result

    def execute(self) -> _FakeResult:
        if self.db.forced_errors.get((self.table_name, self._op)):
            raise self.db.forced_errors.pop((self.table_name, self._op))

        rows = self.db.tables[self.table_name]

        if self._op == "select":
            matched = [r for r in rows if self._matches(r)]
            for col, desc, nullsfirst in reversed(self._orders):
                non_null = [r for r in matched if r.get(col) is not None]
                nulls = [r for r in matched if r.get(col) is None]
                non_null.sort(key=lambda r: str(r.get(col)), reverse=desc)
                matched = (nulls + non_null) if nullsfirst else (non_null + nulls)

            total_count = len(matched) if self._count_mode == "exact" else None
            if self._range is not None:
                start, end = self._range
                matched = matched[start : end + 1]
            return _FakeResult(self._attach_joins(matched), count=total_count)

        if self._op == "insert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            inserted = []
            now_iso = datetime.now(timezone.utc).isoformat()
            for item in items:
                record = deepcopy(item)
                if self.table_name in ("projects", "outputs"):
                    record.setdefault("id", str(uuid4()))
                    record.setdefault("created_at", now_iso)
                    record.setdefault("updated_at", now_iso)
                if self.table_name == "student_applications":
                    record.setdefault("id", str(uuid4()))
                    record.setdefault("intake_cycle", "Cycle 2026.1")
                    record.setdefault("submitted_at", now_iso)
                    if any(
                        existing.get("intake_cycle") == record["intake_cycle"]
                        and (
                            existing.get("usn") == record.get("usn")
                            or existing.get("college_email") == record.get("college_email")
                        )
                        for existing in rows
                    ):
                        raise APIError(
                            {
                                "code": "23505",
                                "message": "duplicate student application",
                            }
                        )
                elif self.table_name == "projects":
                    record.setdefault("tech_stack", [])
                    if any(r["slug"] == record["slug"] for r in rows):
                        raise APIError({"code": "23505", "message": "duplicate key value violates unique constraint uq_projects_slug"})
                    if not any(str(p["id"]) == str(record["pod_id"]) for p in self.db.tables["pods"]):
                        raise APIError({"code": "23503", "message": "foreign key violation projects_pod_id_fkey"})
                elif self.table_name == "outputs":
                    if any(r["slug"] == record["slug"] for r in rows):
                        raise APIError({"code": "23505", "message": "duplicate key value violates unique constraint uq_outputs_slug"})
                    if record.get("project_id") is not None and not any(
                        str(p["id"]) == str(record["project_id"]) for p in self.db.tables["projects"]
                    ):
                        raise APIError({"code": "23503", "message": "foreign key violation outputs_project_id_fkey"})
                elif self.table_name == "output_authors":
                    if not any(str(o["id"]) == str(record["output_id"]) for o in self.db.tables["outputs"]):
                        raise APIError({"code": "23503", "message": "foreign key violation output_authors_output_id_fkey"})
                    if not any(str(p["id"]) == str(record["person_id"]) for p in self.db.tables["people"]):
                        raise APIError({"code": "23503", "message": "foreign key violation output_authors_person_id_fkey"})
                    if any(
                        str(r["output_id"]) == str(record["output_id"]) and str(r["person_id"]) == str(record["person_id"])
                        for r in rows
                    ):
                        raise APIError({"code": "23505", "message": "duplicate key value violates unique constraint output_authors_pkey"})
                    if any(
                        str(r["output_id"]) == str(record["output_id"]) and int(r["author_order"]) == int(record["author_order"])
                        for r in rows
                    ):
                        raise APIError({"code": "23505", "message": "duplicate key value violates unique constraint uq_output_authors_order"})
                rows.append(record)
                inserted.append(deepcopy(record))
            return _FakeResult(inserted)

        if self._op == "update":
            updated = []
            now_iso = datetime.now(timezone.utc).isoformat()
            for r in rows:
                if self._matches(r):
                    candidate = deepcopy(r)
                    candidate.update(deepcopy(self._payload))
                    if self.table_name in ("projects", "outputs"):
                        candidate["updated_at"] = now_iso
                    if self.table_name == "projects":
                        if any(other is not r and other["slug"] == candidate["slug"] for other in rows):
                            raise APIError({"code": "23505", "message": "duplicate slug"})
                        if not any(str(p["id"]) == str(candidate["pod_id"]) for p in self.db.tables["pods"]):
                            raise APIError({"code": "23503", "message": "invalid pod_id"})
                    elif self.table_name == "outputs":
                        if any(other is not r and other["slug"] == candidate["slug"] for other in rows):
                            raise APIError({"code": "23505", "message": "duplicate slug"})
                        if candidate.get("project_id") is not None and not any(
                            str(p["id"]) == str(candidate["project_id"]) for p in self.db.tables["projects"]
                        ):
                            raise APIError({"code": "23503", "message": "invalid project_id"})
                    r.clear()
                    r.update(candidate)
                    updated.append(deepcopy(r))
            return _FakeResult(updated)

        if self._op == "delete":
            kept = []
            deleted = []
            for r in rows:
                if self._matches(r):
                    deleted.append(deepcopy(r))
                else:
                    kept.append(r)
            self.db.tables[self.table_name] = kept

            # Apply schema foreign key cascades / set nulls
            if self.table_name == "projects" and deleted:
                deleted_ids = {str(d["id"]) for d in deleted}
                for out in self.db.tables["outputs"]:
                    if out.get("project_id") is not None and str(out["project_id"]) in deleted_ids:
                        out["project_id"] = None
            elif self.table_name == "outputs" and deleted:
                deleted_ids = {str(d["id"]) for d in deleted}
                self.db.tables["output_authors"] = [
                    oa for oa in self.db.tables["output_authors"] if str(oa["output_id"]) not in deleted_ids
                ]
            return _FakeResult(deleted)

        raise AssertionError(f"Unsupported op {self._op}")


class FakeSupabaseClient:
    """In-memory test double mimicking Supabase client `.table()`, `.auth`, and `.storage`."""

    def __init__(self) -> None:
        self.pod_1_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1"
        self.pod_2_id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2"
        self.person_1_id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1"
        self.person_2_id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2"
        self.person_3_id = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb3"

        self.tables: Dict[str, List[Dict[str, Any]]] = {
            "pods": [
                {
                    "id": self.pod_1_id,
                    "slug": "pod-01",
                    "number": "01",
                    "badge": "POD 01",
                    "name": "Regional NLP & Indic LLMs",
                },
                {
                    "id": self.pod_2_id,
                    "slug": "pod-02",
                    "number": "02",
                    "badge": "POD 02",
                    "name": "Edge AI & Vision Systems",
                },
            ],
            "people": [
                {
                    "id": self.person_1_id,
                    "slug": "darshan-k",
                    "name": "Darshan K.",
                    "category": "Pod Anchor",
                    "affiliation": "AIAC CSE",
                    "assigned_pod_label": "Pod 01",
                    "github_url": "https://github.com/darshan",
                },
                {
                    "id": self.person_2_id,
                    "slug": "aditi-s",
                    "name": "Aditi S.",
                    "category": "Student Researcher",
                    "affiliation": "AIAC CSE",
                    "assigned_pod_label": "Pod 01",
                    "github_url": "https://github.com/aditi",
                },
                {
                    "id": self.person_3_id,
                    "slug": "bhavana-v",
                    "name": "Bhavana V.",
                    "category": "Student Researcher",
                    "affiliation": "AIAC CSE",
                    "assigned_pod_label": "Pod 01",
                    "github_url": None,
                },
            ],
            "projects": [],
            "outputs": [],
            "output_authors": [],
            "updates": [
                {
                    "id": "cccccccc-cccc-cccc-cccc-ccccccccccc1",
                    "slug": "aiac-research-workshop",
                    "display_date": "April 2026",
                    "published_date": "2026-04-15",
                    "category": "Workshop",
                    "title": "AIAC Research Workshop",
                    "description": "A public workshop update.",
                    "pod_id": self.pod_1_id,
                    "tag": "Workshop",
                    "created_at": "2026-04-15T10:00:00+00:00",
                    "is_published": True,
                },
                {
                    "id": "cccccccc-cccc-cccc-cccc-ccccccccccc2",
                    "slug": "draft-announcement",
                    "display_date": "May 2026",
                    "published_date": "2026-05-01",
                    "category": "Announcement",
                    "title": "Draft announcement",
                    "description": "This update is not public.",
                    "pod_id": None,
                    "tag": "Announcement",
                    "created_at": "2026-05-01T10:00:00+00:00",
                    "is_published": False,
                },
            ],
            "contact_messages": [],
            "student_applications": [],
        }
        self.auth = _FakeAuth()
        self.storage = _FakeStorage()
        self.forced_errors: Dict[tuple[str, str], Exception] = {}

    def table(self, table_name: str) -> _FakeTableQuery:
        if table_name not in self.tables:
            raise KeyError(f"Unknown test table '{table_name}'")
        return _FakeTableQuery(self, table_name)
