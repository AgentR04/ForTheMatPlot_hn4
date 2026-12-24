"""HTTP routes. They check who is asking, call one function, and commit."""

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, Query, Request, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from . import analytics, auditor, checks, custody, ledger, ml, schemas, security, whatsapp
from .assistant import llm, service
from .assistant.parser import NO, YES, normalise
from .config import get_settings
from .db import get_db, utcnow
from .domain import PLANT, local
from .errors import Conflict, DomainError, Forbidden, NotFound
from .models import (
    Anomaly,
    AnomalyStatus,
    AssistantTurn,
    AuditRun,
    AuthSession,
    Batch,
    BatchStatus,
    Bin,
    EprTarget,
    LotRequest,
    Material,
    Partner,
    Passport,
    Pickup,
    PickupStatus,
    RequestStatus,
    Role,
    User,
    Vendor,
)

router = APIRouter(prefix="/api", responses=schemas.ERRORS)
Db = Annotated[Session, Depends(get_db)]
AnyUser = Annotated[User, Depends(security.current_user)]
Manager = Annotated[User, Depends(security.require(Role.MANAGER))]
Worker = Annotated[User, Depends(security.require(Role.WORKER))]
Buyer = Annotated[User, Depends(security.require(Role.PARTNER))]
Reader = Annotated[User, Depends(security.require(Role.MANAGER, Role.BRAND))]
Trader = Annotated[User, Depends(security.require(Role.MANAGER, Role.PARTNER))]
Speaker = Annotated[User, Depends(security.require(Role.MANAGER, Role.WORKER))]

DEMO_PASSWORD = "circulens-demo"  # noqa: S105  shown on the sign-in page in demo mode only


def _unlocked() -> None:
    if get_settings().locked:
        raise Forbidden("This demo is shared, so its people and places cannot be changed here. "
                        "They can in your own copy.")


Unlocked = Depends(_unlocked)


def _words(text: str | None) -> str | None:
    """A stranger's words must not be what the next visitor to a shared demo reads."""
    return "Notes are not kept in this shared demo." if text and get_settings().locked else text


def _visit(token: Annotated[str | None, Cookie(alias=security.COOKIE)] = None) -> str | None:
    """Many people share one demo account, so there a conversation belongs to one sign-in."""
    return security.digest(token)[:16] if token and get_settings().demo else None


Visit = Annotated[str | None, Depends(_visit)]


# Accounts


@router.get("/config", tags=["accounts"])
def config(db: Db) -> schemas.ConfigOut:
    s = get_settings()
    accounts = []
    if s.demo:
        accounts = [schemas.DemoAccount(email=u.email, name=u.name, role=u.role)
                    for u in db.scalars(select(User).where(User.email.like("%@demo.circulens.app"))
                                        .order_by(User.id)) if u.active]
    return schemas.ConfigOut(demo=s.demo, locked=s.locked, demo_accounts=accounts, plant=PLANT,
                             demo_password=DEMO_PASSWORD if s.demo else None,
                             public_url=s.public_url.rstrip("/"))


def _address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/login", tags=["accounts"])
def login(body: schemas.LoginIn, request: Request, response: Response, db: Db) -> schemas.UserOut:
    user, token = security.login(db, body.email, body.password, _address(request))
    s = get_settings()
    response.set_cookie(security.COOKIE, token, httponly=True, samesite="lax", path="/",
                        secure=s.secure_cookies, max_age=s.session_days * 86400)
    return user


@router.post("/logout", tags=["accounts"], status_code=204)
def logout(response: Response, db: Db,
           token: Annotated[str | None, Cookie(alias=security.COOKIE)] = None) -> None:
    security.logout(db, token)
    response.delete_cookie(security.COOKIE, path="/")


@router.get("/me", tags=["accounts"])
def me(user: AnyUser) -> schemas.UserOut:
    return user


@router.get("/users", tags=["accounts"])
def users(_: Manager, db: Db) -> list[schemas.UserOut]:
    return db.scalars(select(User).order_by(User.role, User.name)).all()


@router.post("/users", tags=["accounts"], status_code=201, dependencies=[Unlocked])
def create_user(body: schemas.UserIn, _: Manager, db: Db) -> schemas.UserOut:
    if (body.role == Role.PARTNER) != bool(body.partner_id):
        raise DomainError("Buyer accounts need a buyer, and only they can have one.", "partner_id")
    if body.partner_id and db.get(Partner, body.partner_id) is None:
        raise DomainError("Choose a registered buyer.", "partner_id")
    user = User(**body.model_dump(exclude={"password"}),
                password_hash=security.hash_password(body.password))
    db.add(user)
    _commit_unique(db, "That email or phone number is already in use.")
    return user


@router.patch("/users/{user_id}", tags=["accounts"], dependencies=[Unlocked])
def update_user(user_id: int, body: schemas.UserPatch, admin: Manager, db: Db) -> schemas.UserOut:
    user = db.get(User, user_id)
    if user is None:
        raise NotFound("That account was not found.")
    changes = body.model_dump(exclude_unset=True)
    if get_settings().demo and user.email.endswith("@demo.circulens.app"):
        raise Forbidden("The shared demo accounts cannot be changed.")
    if user.id == admin.id and changes.get("active") is False:
        raise Conflict("You cannot deactivate your own account.")
    if password := changes.pop("password", None):
        user.password_hash = security.hash_password(password)
    for key, value in changes.items():
        if value is not None or key == "phone":
            setattr(user, key, value)
    if password or changes.get("active") is False:
        db.query(AuthSession).filter(AuthSession.user_id == user.id).delete()
    _commit_unique(db, "That phone number is already in use.")
    return user


def _commit_unique(db: Session, message: str) -> None:
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise Conflict(message) from exc


# Network


def _save(db: Session, model, body, kind: str, create: bool):
    row = db.get(model, body.id)
    if create and row:
        raise Conflict(f"{kind} {body.id} already exists.")
    if not create and row is None:
        raise NotFound(f"{kind} {body.id} was not found.")
    if create:
        row = model(id=body.id)
        db.add(row)
    for key, value in body.model_dump(mode="json").items():
        setattr(row, key, value)
    _commit_unique(db, f"A {kind.lower()} with that name already exists.")
    return row


def _same_id(path_id: str, body_id: str) -> None:
    if path_id != body_id:
        raise DomainError("The id cannot be changed.", "id")


@router.get("/vendors", tags=["network"])
def vendors(_: Manager, db: Db) -> list[schemas.VendorScore]:
    return analytics.vendor_scores(db)


@router.post("/vendors", tags=["network"], status_code=201, dependencies=[Unlocked])
def create_vendor(body: schemas.VendorIn, _: Manager, db: Db) -> schemas.VendorOut:
    return _save(db, Vendor, body, "Vendor", create=True)


@router.put("/vendors/{vendor_id}", tags=["network"], dependencies=[Unlocked])
def update_vendor(vendor_id: str, body: schemas.VendorIn, _: Manager, db: Db) -> schemas.VendorOut:
    _same_id(vendor_id, body.id)
    return _save(db, Vendor, body, "Vendor", create=False)


@router.get("/bins", tags=["network"])
def bins(_: Speaker, db: Db) -> list[schemas.BinOut]:
    return db.scalars(select(Bin).order_by(Bin.id)).all()


@router.post("/bins", tags=["network"], status_code=201, dependencies=[Unlocked])
def create_bin(body: schemas.BinIn, _: Manager, db: Db) -> schemas.BinOut:
    if db.get(Vendor, body.vendor_id) is None:
        raise DomainError("Choose a registered vendor.", "vendor_id")
    return _save(db, Bin, body, "Bin", create=True)


@router.put("/bins/{bin_id}", tags=["network"], dependencies=[Unlocked])
def update_bin(bin_id: str, body: schemas.BinIn, _: Manager, db: Db) -> schemas.BinOut:
    _same_id(bin_id, body.id)
    if db.get(Vendor, body.vendor_id) is None:
        raise DomainError("Choose a registered vendor.", "vendor_id")
    return _save(db, Bin, body, "Bin", create=False)


@router.get("/partners", tags=["network"])
def partners(_: Manager, db: Db) -> list[schemas.PartnerOut]:
    return db.scalars(select(Partner).order_by(Partner.name)).all()


@router.post("/partners", tags=["network"], status_code=201, dependencies=[Unlocked])
def create_partner(body: schemas.PartnerIn, _: Manager, db: Db) -> schemas.PartnerOut:
    _check_range(body)
    return _save(db, Partner, body, "Buyer", create=True)


@router.put("/partners/{partner_id}", tags=["network"], dependencies=[Unlocked])
def update_partner(partner_id: str, body: schemas.PartnerIn, _: Manager,
                   db: Db) -> schemas.PartnerOut:
    _same_id(partner_id, body.id)
    _check_range(body)
    return _save(db, Partner, body, "Buyer", create=False)


def _check_range(body: schemas.PartnerIn) -> None:
    if body.max_kg <= body.min_kg:
        raise DomainError("The largest order must be above the smallest.", "max_kg")


# Pickups


def _pickup(p: Pickup) -> schemas.PickupOut:
    fields = {k: getattr(p, k) for k in schemas.PickupOut.model_fields if k != "worker_name"}
    return schemas.PickupOut.model_validate({**fields, "worker_name": p.worker.name})


@router.get("/pickups", tags=["pickups"])
def pickups(user: Speaker, db: Db, status: PickupStatus | None = None,
            limit: Annotated[int, Query(ge=1, le=500)] = 200) -> list[schemas.PickupOut]:
    """A manager sees every pickup; a worker sees their own from the last week and ahead."""
    q = select(Pickup).options(selectinload(Pickup.bin), selectinload(Pickup.worker))
    if user.role == Role.WORKER:
        week_ago = f"{local(utcnow()) - timedelta(days=7):%Y-%m-%d}"
        q = q.where(Pickup.worker_id == user.id, Pickup.due_on >= week_ago)
    if status:
        q = q.where(Pickup.status == status)
    q = q.order_by(Pickup.due_on.desc(), Pickup.id).limit(limit)
    return [_pickup(p) for p in db.scalars(q)]


@router.post("/pickups", tags=["pickups"], status_code=201)
def assign(body: schemas.AssignIn, _: Manager, db: Db) -> schemas.PickupOut:
    if body.due_on < f"{local(utcnow()):%Y-%m-%d}":
        raise DomainError("Choose today or a later day.", "due_on")
    pickup = custody.assign_pickup(db, body.bin_id, body.worker_id, body.due_on)
    db.commit()
    return _pickup(pickup)


@router.post("/pickups/collect", tags=["pickups"])
def collect(body: schemas.CollectIn, user: Worker, db: Db) -> schemas.PickupOut:
    """Safe to repeat: the same client_ref is recorded once."""
    args = body.model_dump() | {"note": _words(body.note)}
    # A shared phone may hold one worker's unsent scans while another is signed in.
    # 401 keeps them there.
    if args.pop("worker_id") not in (None, user.id):
        raise security.Unauthenticated("Someone else is signed in on this phone now.")
    at = args.pop("collected_at")
    if at is not None:
        if at.tzinfo is None:
            raise DomainError("collected_at needs a time zone.", "collected_at")
        now = utcnow()
        # A phone clock can be wrong. Trust it only inside the time a queue could wait.
        if not now - timedelta(days=7) <= at <= now + timedelta(minutes=5):
            at = None
        else:
            at = min(at, now)
    pickup = custody.collect(db, user, **args, at=at)
    _commit_unique(db, "That scan is already being recorded.")
    return _pickup(pickup)


@router.post("/pickups/{pickup_id}/cancel", tags=["pickups"])
def cancel_pickup(pickup_id: str, _: Manager, db: Db) -> schemas.PickupOut:
    p = db.get(Pickup, pickup_id)
    if p is None:
        raise NotFound("That pickup was not found.")
    if p.status != PickupStatus.ASSIGNED:
        raise Conflict("Only a pickup that has not started can be cancelled.")
    p.status = PickupStatus.CANCELLED
    db.commit()
    return _pickup(p)


# Batches


def _anomaly(a: Anomaly, names: dict[int, str]) -> schemas.AnomalyOut:
    return schemas.AnomalyOut(
        id=a.id, batch_id=a.batch_id, material=a.batch.material, rule=a.rule,
        label=checks.RULE_LABELS[a.rule], severity=a.severity, explanation=a.explanation,
        evidence=a.evidence, status=a.status, note=a.note, reviewed_at=a.reviewed_at,
        reviewed_by=names.get(a.reviewed_by), created_at=a.created_at)


def _names(db: Session) -> dict[int, str]:
    return dict(db.execute(select(User.id, User.name)).all())


def _row(b: Batch) -> dict:
    fields = {k: getattr(b, k) for k in schemas.BatchRow.model_fields
              if k not in ("vendor_name", "open_flags")}
    return fields | {"vendor_name": b.vendor.name,
                     "open_flags": sum(a.status == AnomalyStatus.OPEN for a in b.anomalies)}


NEXT_STEP = {BatchStatus.SEGREGATED: "process", BatchStatus.PROCESSED: "grade",
             BatchStatus.READY: "dispatch"}


def _detail(db: Session, b: Batch) -> schemas.BatchDetail:
    names = _names(db)
    family = db.scalars(select(Batch).where(Batch.root_id == b.root_id).order_by(Batch.created_at))
    step = NEXT_STEP.get(b.status)
    if b.status == BatchStatus.RECEIVED:
        step = "segregate" if b.material == Material.MIXED else "process"
    return schemas.BatchDetail(
        **_row(b), contamination_pct=b.contamination_pct, ask_price_per_kg=b.ask_price_per_kg,
        co2e_kg=b.co2e_kg, partner_name=b.partner.name if b.partner else None,
        trust_factors=b.trust_factors,
        events=[schemas.EventOut(
            seq=e.seq, type=e.type, at=e.at, actor_name=names[e.actor_id], channel=e.channel,
            input_kg=e.input_kg, output_kg=e.output_kg, duration_min=e.duration_min, data=e.data,
            hash=e.hash) for e in b.events],
        anomalies=[_anomaly(a, names) for a in b.anomalies],
        prediction=b.predictions[-1] if b.predictions else None,
        family=[schemas.FamilyMember(id=f.id, parent_id=f.parent_id, material=f.material,
                                     status=f.status, kg=f.current_kg or f.intake_kg)
                for f in family],
        chain_problem=ledger.verify_chain(b), next_step=step)


@router.get("/batches", tags=["batches"])
def batches(
    _: Manager, db: Db, status: BatchStatus | None = None, material: Material | None = None,
    vendor_id: str | None = None, flagged: bool = False,
    q: Annotated[str, Query(max_length=60)] = "",
    limit: Annotated[int, Query(ge=1, le=100)] = 25, offset: Annotated[int, Query(ge=0)] = 0,
) -> schemas.BatchPage:
    query = select(Batch).join(Vendor)
    if status:
        query = query.where(Batch.status == status)
    if material:
        query = query.where(Batch.material == material)
    if vendor_id:
        query = query.where(Batch.vendor_id == vendor_id)
    if flagged:
        query = query.where(Batch.anomalies.any(Anomaly.status == AnomalyStatus.OPEN))
    if q.strip():
        term = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.where(Batch.id.ilike(f"%{term}%", escape="\\")
                            | Vendor.name.ilike(f"%{term}%", escape="\\"))
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(
        query.options(selectinload(Batch.vendor), selectinload(Batch.anomalies))
        .order_by(Batch.created_at.desc(), Batch.id).limit(limit).offset(offset))
    counts = dict(db.execute(select(Batch.status, func.count()).group_by(Batch.status)).all())
    return schemas.BatchPage(items=[_row(b) for b in items], total=total, counts=counts)


@router.post("/batches", tags=["batches"], status_code=201)
def receive(body: schemas.ReceiveIn, user: Manager, db: Db) -> schemas.BatchDetail:
    batch = custody.receive(db, user, **body.model_dump())
    db.commit()
    return _detail(db, batch)


@router.get("/batches/{batch_id}", tags=["batches"])
def batch(batch_id: str, _: Manager, db: Db) -> schemas.BatchDetail:
    return _detail(db, custody.get_batch(db, batch_id))


@router.post("/batches/{batch_id}/segregate", tags=["batches"])
def segregate(batch_id: str, body: schemas.SegregateIn, user: Manager,
              db: Db) -> schemas.BatchDetail:
    b = custody.get_batch(db, batch_id)
    custody.segregate(db, user, b, outputs=[(o.material, o.kg) for o in body.outputs],
                      reject_kg=body.reject_kg, duration_min=body.duration_min)
    db.commit()
    return _detail(db, b)


@router.post("/batches/{batch_id}/process", tags=["batches"])
def process(batch_id: str, body: schemas.ProcessIn, user: Manager, db: Db) -> schemas.BatchDetail:
    b = custody.process(db, user, custody.get_batch(db, batch_id), **body.model_dump())
    db.commit()
    return _detail(db, b)


@router.post("/batches/{batch_id}/grade", tags=["batches"])
def grade(batch_id: str, body: schemas.GradeIn, user: Manager, db: Db) -> schemas.BatchDetail:
    b = custody.grade(db, user, custody.get_batch(db, batch_id), **body.model_dump())
    db.commit()
    return _detail(db, b)


@router.get("/batches/{batch_id}/matches", tags=["batches"])
def matches(batch_id: str, _: Manager, db: Db) -> list[schemas.Match]:
    return custody.match_partners(db, custody.get_batch(db, batch_id))


@router.post("/batches/{batch_id}/dispatch", tags=["batches"])
def dispatch(batch_id: str, body: schemas.DispatchIn, user: Manager,
             db: Db) -> schemas.BatchDetail:
    b = custody.get_batch(db, batch_id)
    custody.dispatch(db, user, b, partner_id=body.partner_id, vehicle=body.vehicle)
    db.commit()
    return _detail(db, b)


# Flags


@router.get("/anomalies", tags=["flags"])
def anomalies(_: Manager, db: Db, status: AnomalyStatus | None = None,
              limit: Annotated[int, Query(ge=1, le=500)] = 200) -> list[schemas.AnomalyOut]:
    q = select(Anomaly).options(selectinload(Anomaly.batch))
    if status:
        q = q.where(Anomaly.status == status)
    names = _names(db)
    return [_anomaly(a, names)
            for a in db.scalars(q.order_by(Anomaly.created_at.desc()).limit(limit))]


@router.post("/anomalies/{anomaly_id}/review", tags=["flags"])
def review(anomaly_id: int, body: schemas.ReviewIn, user: Manager, db: Db) -> schemas.AnomalyOut:
    a = db.get(Anomaly, anomaly_id)
    if a is None:
        raise NotFound("That flag was not found.")
    if a.batch.status == BatchStatus.DISPATCHED:
        raise Conflict("This batch is sealed, so its flags are part of the passport.")
    a.status, a.note = body.status, _words(body.note)
    a.reviewed_by, a.reviewed_at = user.id, utcnow()
    db.flush()
    checks.rescore_open_batches(db, a.batch.root_id)
    db.commit()
    return _anomaly(a, _names(db))


# Passports


@router.get("/passports", tags=["passports"])
def passports(user: AnyUser, db: Db) -> list[schemas.PassportRow]:
    if user.role == Role.WORKER:
        raise Forbidden("Your account does not have access to this.")
    rows = analytics.passport_rows(db)
    if user.role == Role.PARTNER:
        own = set(db.scalars(select(Batch.id).where(Batch.partner_id == user.partner_id)))
        rows = [r for r in rows if r["batch_id"] in own]
    return rows


@router.get("/passports/{batch_id}", tags=["passports"])
def passport(batch_id: str, db: Db) -> schemas.PassportOut:
    """Public. Everything needed to check the passport without trusting this server's answer."""
    p = db.get(Passport, batch_id.strip().upper())
    if p is None:
        raise NotFound(f"There is no passport for {batch_id}. It is issued when a batch is sold.")
    b = db.get(Batch, p.batch_id)
    problem = ledger.seal_problem(p)
    walk = b
    while walk and not problem:
        problem = ledger.verify_chain(walk)
        walk = db.get(Batch, walk.parent_id) if walk.parent_id else None
    if not problem and b.events[-1].hash not in p.payload:
        problem = "Steps were added after the passport was sealed."
    return schemas.PassportOut(
        batch_id=p.batch_id, payload=p.payload, sha256=p.sha256, signature=p.signature,
        key_id=p.key_id, public_key=ledger.trusted_key(p.key_id) or "", sealed_at=p.sealed_at,
        ledger_matches=problem is None, ledger_problem=problem)


# Buying


@router.get("/lots", tags=["buying"])
def lots(user: Trader, db: Db) -> list[schemas.LotOut]:
    out = []
    ready = db.scalars(select(Batch).where(Batch.status == BatchStatus.READY)
                       .order_by(Batch.updated_at.desc()))
    for b in ready:
        fit = mine = None
        if user.role == Role.PARTNER:
            fit = next((m for m in custody.match_partners(db, b)
                        if m["partner_id"] == user.partner_id), None)
            mine = db.scalar(
                select(LotRequest.status).where(LotRequest.batch_id == b.id,
                                                LotRequest.partner_id == user.partner_id)
                .order_by(LotRequest.id.desc()).limit(1))
        out.append(schemas.LotOut(
            batch_id=b.id, material=b.material, grade=b.grade, kg=b.current_kg,
            ask_price_per_kg=b.ask_price_per_kg, trust_score=b.trust_score,
            ready_since=b.updated_at, fit=fit, my_request=mine))
    return out


def _request(r: LotRequest) -> schemas.RequestOut:
    return schemas.RequestOut(
        id=r.id, batch_id=r.batch_id, material=r.batch.material, kg=r.batch.current_kg,
        grade=r.batch.grade, partner_id=r.partner_id, partner_name=r.partner.name,
        offer_per_kg=r.offer_per_kg, note=r.note, status=r.status, created_at=r.created_at,
        passport_ready=r.status == RequestStatus.ACCEPTED)


@router.get("/requests", tags=["buying"])
def requests(user: Trader, db: Db, batch_id: str | None = None) -> list[schemas.RequestOut]:
    q = select(LotRequest).order_by(LotRequest.id.desc()).limit(200)
    if user.role == Role.PARTNER:
        q = q.where(LotRequest.partner_id == user.partner_id)
    if batch_id:
        q = q.where(LotRequest.batch_id == batch_id)
    return [_request(r) for r in db.scalars(q)]


@router.post("/requests", tags=["buying"], status_code=201)
def create_request(body: schemas.RequestIn, user: Buyer, db: Db) -> schemas.RequestOut:
    b = custody.get_batch(db, body.batch_id)
    if b.status != BatchStatus.READY:
        raise Conflict("That lot is no longer available.")
    fit = next((m for m in custody.match_partners(db, b)
                if m["partner_id"] == user.partner_id), None)
    if fit is None or fit["blocked_reason"]:
        raise DomainError(f"This lot is outside your profile. "
                          f"{fit['blocked_reason'] if fit else ''}".strip())
    open_already = db.scalar(select(LotRequest.id).where(
        LotRequest.batch_id == b.id, LotRequest.partner_id == user.partner_id,
        LotRequest.status == RequestStatus.OPEN))
    if open_already:
        raise Conflict("You already have an open request for this lot.")
    r = LotRequest(batch_id=b.id, partner_id=user.partner_id, offer_per_kg=body.offer_per_kg,
                   note=_words(body.note))
    db.add(r)
    db.commit()
    return _request(r)


def _close_request(db: Session, request_id: int, user: User, status: RequestStatus):
    r = db.get(LotRequest, request_id)
    if r is None or (user.role == Role.PARTNER and r.partner_id != user.partner_id):
        raise NotFound("That request was not found.")
    if r.status != RequestStatus.OPEN:
        raise Conflict(f"That request is already {r.status.lower()}.")
    r.status = status
    db.commit()
    return _request(r)


@router.post("/requests/{request_id}/withdraw", tags=["buying"])
def withdraw(request_id: int, user: Buyer, db: Db) -> schemas.RequestOut:
    return _close_request(db, request_id, user, RequestStatus.WITHDRAWN)


@router.post("/requests/{request_id}/decline", tags=["buying"])
def decline(request_id: int, user: Manager, db: Db) -> schemas.RequestOut:
    return _close_request(db, request_id, user, RequestStatus.DECLINED)


# Reports


@router.get("/overview", tags=["reports"])
def overview(_: Manager, db: Db,
             days: Annotated[int, Query(ge=1, le=365)] = 30) -> schemas.Overview:
    return analytics.overview(db, days)


@router.get("/carbon", tags=["reports"])
def carbon(_: Reader, db: Db) -> schemas.CarbonOut:
    return analytics.carbon(db)


@router.get("/epr", tags=["reports"])
def epr(_: Reader, db: Db, from_month: schemas.Month, to_month: schemas.Month) -> schemas.EprOut:
    if from_month > to_month:
        raise DomainError("The first month must not be after the last.", "from_month")
    return analytics.epr(db, from_month, to_month)


@router.put("/epr/targets", tags=["reports"], status_code=204)
def set_target(body: schemas.TargetIn, _: Manager, db: Db) -> None:
    row = db.scalar(select(EprTarget).where(EprTarget.year == body.year,
                                            EprTarget.material == body.material))
    if row:
        row.target_kg = body.target_kg
    else:
        db.add(EprTarget(**body.model_dump()))
    db.commit()


def _audit(run: AuditRun | None) -> dict | None:
    return run and {"started_at": run.started_at.isoformat(), "trigger": run.trigger,
                    "batches_checked": run.batches_checked, "findings": run.findings}


@router.get("/models", tags=["reports"])
def models(_: Manager, db: Db) -> schemas.ModelStatus:
    last = db.scalar(select(AuditRun).order_by(AuditRun.id.desc()).limit(1))
    return schemas.ModelStatus(info=ml.info(), last_audit=_audit(last), **analytics.drift(db))


@router.post("/audit", tags=["reports"])
def audit(_: Manager, db: Db) -> dict:
    return _audit(auditor.run(db, "manual"))


@router.get("/system", tags=["reports"])
def system(_: Manager) -> schemas.SystemStatus:
    s = get_settings()
    up = llm.reachable()
    return schemas.SystemStatus(
        assistant="model" if up else "rules_only", assistant_model=s.llm_model if up else None,
        whatsapp=s.whatsapp_configured, yield_model=ml.info() is not None, demo=s.demo)


# Assistant


def _turn(t: AssistantTurn) -> schemas.TurnOut:
    return schemas.TurnOut.model_validate(t, from_attributes=True)


@router.get("/assistant", tags=["assistant"])
def history(user: Speaker, visit: Visit, db: Db) -> list[schemas.TurnOut]:
    rows = db.scalars(select(AssistantTurn).where(*service.own_turns(user, visit))
                      .order_by(AssistantTurn.id.desc()).limit(30)).all()
    return [_turn(t) for t in reversed(rows)]


@router.post("/assistant", tags=["assistant"])
def message(body: schemas.MessageIn, request: Request, user: Speaker, visit: Visit,
            db: Db) -> schemas.TurnOut:
    limits = {f"user:{user.id}": 30}
    if visit:
        # Signing in again starts a new visit, so the address and the shared account count too. The
        # account's limit is high: one visitor must not be able to use it up for everyone.
        limits = {f"visit:{visit}": 30, f"ip:{_address(request)}": 120, f"user:{user.id}": 600}
    for key, limit in limits.items():
        security.assistant_use.check(key, limit)
    for key in limits:
        security.assistant_use.hit(key)
    word = normalise(body.text).strip(" .!")
    if word in YES | NO and (draft := service.pending(db, user, body.channel, visit)):
        return _turn(service.settle(db, user, draft.id, accept=word in YES, visit=visit))
    return _turn(service.handle(db, user, body.text.strip(), body.channel, visit=visit))


@router.post("/assistant/{turn_id}/confirm", tags=["assistant"])
def confirm(turn_id: int, user: Speaker, visit: Visit, db: Db) -> schemas.TurnOut:
    return _turn(service.settle(db, user, turn_id, accept=True, visit=visit))


@router.post("/assistant/{turn_id}/cancel", tags=["assistant"])
def cancel(turn_id: int, user: Speaker, visit: Visit, db: Db) -> schemas.TurnOut:
    return _turn(service.settle(db, user, turn_id, accept=False, visit=visit))


# WhatsApp


@router.get("/whatsapp", tags=["channels"], include_in_schema=False)
def whatsapp_verify(request: Request) -> PlainTextResponse:
    s, q = get_settings(), request.query_params
    if not s.whatsapp_configured:
        raise NotFound("WhatsApp is not configured.")
    if q.get("hub.mode") != "subscribe" or q.get("hub.verify_token") != s.whatsapp_verify_token:
        raise Forbidden("The verify token does not match.")
    return PlainTextResponse(q.get("hub.challenge", ""))


@router.post("/whatsapp", tags=["channels"], include_in_schema=False)
async def whatsapp_receive(request: Request, tasks: BackgroundTasks) -> dict:
    if not get_settings().whatsapp_configured:
        raise NotFound("WhatsApp is not configured.")
    body = await request.body()
    if not whatsapp.signature_valid(body, request.headers.get("x-hub-signature-256")):
        raise Forbidden("The signature does not match.")
    # Meta resends unless it hears back quickly, so answer first and work after.
    tasks.add_task(whatsapp.handle_payload, await request.json())
    return {"ok": True}
