from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt
import secrets
import httpx
import csv
import io
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Any

from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict

# --- DB ---
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="IDGraph API")
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"


def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


# --- Models ---
class UserRegister(BaseModel):
    name: str
    password: str
    username: Optional[str] = None
    email: Optional[EmailStr] = None


class UserLogin(BaseModel):
    identifier: str  # email ou username
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str


class Cliente(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    nome: str
    email: Optional[str] = ""
    telefone: Optional[str] = ""
    documento: Optional[str] = ""  # CPF/CNPJ
    endereco: Optional[str] = ""
    cidade: Optional[str] = ""
    observacoes: Optional[str] = ""
    created_at: str = Field(default_factory=now_iso)


class ClienteCreate(BaseModel):
    nome: str
    email: Optional[str] = ""
    telefone: Optional[str] = ""
    documento: Optional[str] = ""
    endereco: Optional[str] = ""
    cidade: Optional[str] = ""
    observacoes: Optional[str] = ""


class Item(BaseModel):
    descricao: str
    quantidade: float
    valor_unitario: float


class Orcamento(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    numero: str
    cliente_id: str
    cliente_nome: str
    itens: List[Item] = []
    subtotal: float = 0
    desconto: float = 0
    total: float = 0
    status: str = "pendente"  # pendente, aprovado, rejeitado
    validade: Optional[str] = ""
    observacoes: Optional[str] = ""
    created_at: str = Field(default_factory=now_iso)


class OrcamentoCreate(BaseModel):
    cliente_id: str
    itens: List[Item] = []
    desconto: float = 0
    validade: Optional[str] = ""
    observacoes: Optional[str] = ""


class Pedido(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    numero: str
    cliente_id: str
    cliente_nome: str
    itens: List[Item] = []
    subtotal: float = 0
    desconto: float = 0
    total: float = 0
    status_producao: str = "aguardando"  # aguardando, imprimindo, acabamento, finalizado
    status_pagamento: str = "pendente"  # pendente, parcial, pago
    prazo_entrega: Optional[str] = ""
    observacoes: Optional[str] = ""
    created_at: str = Field(default_factory=now_iso)


class PedidoCreate(BaseModel):
    cliente_id: str
    itens: List[Item] = []
    desconto: float = 0
    prazo_entrega: Optional[str] = ""
    observacoes: Optional[str] = ""


class PedidoStatusUpdate(BaseModel):
    status_producao: Optional[str] = None
    status_pagamento: Optional[str] = None


class Produto(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    nome: str
    categoria: str = "papel"
    unidade: str = "un"
    quantidade: float = 0
    quantidade_minima: float = 0
    custo: float = 0
    preco_venda: float = 0
    created_at: str = Field(default_factory=now_iso)


class ProdutoCreate(BaseModel):
    nome: str
    categoria: str = "papel"
    unidade: str = "un"
    quantidade: float = 0
    quantidade_minima: float = 0
    custo: float = 0
    preco_venda: float = 0


class ProdutoMovimento(BaseModel):
    tipo: str  # entrada | saida
    quantidade: float
    motivo: Optional[str] = ""


class Financeiro(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=new_id)
    descricao: str
    tipo: str  # receber | pagar
    valor: float
    vencimento: str
    pago: bool = False
    data_pagamento: Optional[str] = None
    categoria: Optional[str] = "geral"
    pedido_id: Optional[str] = None
    created_at: str = Field(default_factory=now_iso)


class FinanceiroCreate(BaseModel):
    descricao: str
    tipo: str
    valor: float
    vencimento: str
    categoria: Optional[str] = "geral"
    pedido_id: Optional[str] = None


# --- Auth Dependency ---
async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Token inválido")
        user = await db.users.find_one({"id": payload["sub"]}, {"password_hash": 0, "_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


def set_auth_cookie(response: Response, token: str):
    response.set_cookie(
        key="access_token", value=token, httponly=True, secure=True,
        samesite="none", max_age=60 * 60 * 24 * 7, path="/",
    )


def create_admin_confirmation_token(admin_id: str) -> str:
    payload = {
        "sub": admin_id,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
        "type": "admin_confirm",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


async def require_admin(current=Depends(get_current_user)) -> dict:
    if current.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso restrito ao administrador")
    return current


async def require_admin_confirmation(request: Request, current=Depends(get_current_user)) -> dict:
    if current.get("role") == "admin":
        return current
    token = request.headers.get("X-Admin-Confirmation", "")
    if not token:
        raise HTTPException(status_code=403, detail="admin_confirmation_required")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "admin_confirm":
            raise HTTPException(status_code=403, detail="admin_confirmation_required")
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=403, detail="admin_confirmation_required")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=403, detail="admin_confirmation_required")
    return current


# --- Audit log ---
async def log_audit(user: dict, action: str, details: dict | None = None):
    await db.audit_logs.insert_one({
        "id": new_id(),
        "user_id": user.get("id", ""),
        "user_email": user.get("email", ""),
        "user_role": user.get("role", ""),
        "action": action,
        "details": details or {},
        "timestamp": now_iso(),
    })


# --- Account lockout for admin confirmation attempts ---
LOCK_ATTEMPTS = 5
LOCK_WINDOW_MIN = 15
LOCK_DURATION_MIN = 30


async def is_user_locked(user: dict) -> bool:
    locked_until = user.get("locked_until")
    if not locked_until:
        return False
    try:
        exp = datetime.fromisoformat(locked_until)
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        return exp > datetime.now(timezone.utc)
    except Exception:
        return False


async def register_verify_failure(user: dict):
    now = datetime.now(timezone.utc)
    await db.verify_admin_attempts.insert_one({
        "user_id": user["id"],
        "email": user["email"],
        "timestamp": now.isoformat(),
    })
    window_start = (now - timedelta(minutes=LOCK_WINDOW_MIN)).isoformat()
    count = await db.verify_admin_attempts.count_documents({
        "user_id": user["id"],
        "timestamp": {"$gte": window_start},
    })
    if count >= LOCK_ATTEMPTS:
        locked_until = (now + timedelta(minutes=LOCK_DURATION_MIN)).isoformat()
        await db.users.update_one({"id": user["id"]}, {"$set": {"locked_until": locked_until}})
        await log_audit(user, "account_locked", {"attempts": count, "locked_until": locked_until})
        return True
    return False


async def clear_verify_failures(user_id: str):
    await db.verify_admin_attempts.delete_many({"user_id": user_id})


class VerifyAdminBody(BaseModel):
    password: str


class UserCreate(BaseModel):
    email: Optional[EmailStr] = None
    username: Optional[str] = None
    password: str
    name: str
    role: str = "user"


# --- Auth Routes ---
@api_router.post("/auth/register")
async def register(payload: UserRegister, response: Response):
    username = (payload.username or "").lower().strip()
    email = (payload.email or "").lower().strip() if payload.email else ""
    if not username and not email:
        raise HTTPException(status_code=400, detail="Informe usuário ou email")
    if username and not username.replace("_", "").replace("-", "").replace(".", "").isalnum():
        raise HTTPException(status_code=400, detail="Usuário deve conter apenas letras, números, _ . -")
    if not email:
        email = f"{username}@local.idgraph"
    if not username:
        username = email.split("@")[0].lower()
    # dedupe
    existing = await db.users.find_one({"$or": [{"email": email}, {"username": username}]})
    if existing:
        raise HTTPException(status_code=400, detail="Usuário ou email já cadastrado")
    user_id = new_id()
    doc = {
        "id": user_id,
        "email": email,
        "username": username,
        "name": payload.name,
        "password_hash": hash_password(payload.password),
        "role": "user",
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, email)
    set_auth_cookie(response, token)
    return {"id": user_id, "email": email, "username": username, "name": payload.name, "role": "user", "token": token}


@api_router.post("/auth/login")
async def login(payload: UserLogin, response: Response):
    ident = payload.identifier.lower().strip()
    user = await db.users.find_one({"$or": [{"email": ident}, {"username": ident}]})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    if await is_user_locked(user):
        raise HTTPException(status_code=423, detail="Conta bloqueada temporariamente. Contate o administrador.")
    token = create_access_token(user["id"], user["email"])
    set_auth_cookie(response, token)
    return {
        "id": user["id"],
        "email": user["email"],
        "username": user.get("username", ""),
        "name": user["name"],
        "role": user["role"],
        "token": token,
    }


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api_router.get("/auth/me")
async def me(current=Depends(get_current_user)):
    return {"id": current["id"], "email": current["email"], "name": current["name"], "role": current["role"]}


class ChangeMyPasswordBody(BaseModel):
    current_password: str
    new_password: str


class ForgotPasswordBody(BaseModel):
    email: EmailStr


class ResetPasswordBody(BaseModel):
    token: str
    new_password: str


# --- Email (Emergent Resend) ---
EMAIL_BASE_URL = "https://integrations.emergentagent.com"


async def send_email(recipient: str, subject: str, html: str):
    key = os.environ.get("EMERGENT_EMAIL_KEY")
    from_name = os.environ.get("EMAIL_FROM_NAME", "IDGraph")
    if not key:
        logging.warning("EMERGENT_EMAIL_KEY not configured — skipping email send")
        return None
    payload = {
        "to": [recipient],
        "subject": subject,
        "html": html,
        "from_name": from_name,
    }
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{EMAIL_BASE_URL}/api/v1/email/send",
                headers={"X-Email-Key": key},
                json=payload,
            )
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        logging.error(f"Email send failed: {e}")
        return None


def reset_email_html(name: str, link: str) -> str:
    return f"""
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8f9fa;padding:32px 0;font-family:Arial,Helvetica,sans-serif;">
      <tr><td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
          <tr><td style="padding:28px 32px 12px 32px;">
            <div style="font-size:22px;font-weight:800;letter-spacing:-0.5px;color:#09090b;">ID<span style="color:#E00073;">Graph</span></div>
            <div style="font-size:11px;color:#71717a;letter-spacing:3px;text-transform:uppercase;margin-top:4px;">Redefinição de senha</div>
          </td></tr>
          <tr><td style="padding:12px 32px 24px 32px;color:#3f3f46;font-size:15px;line-height:1.6;">
            <p>Olá, <strong>{name}</strong>.</p>
            <p>Recebemos uma solicitação para redefinir a senha da sua conta no IDGraph. Clique no botão abaixo para escolher uma nova senha. O link expira em 60 minutos.</p>
            <p style="text-align:center;margin:28px 0;">
              <a href="{link}" style="background:#09090b;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:9999px;font-weight:700;font-size:14px;display:inline-block;">Redefinir minha senha</a>
            </p>
            <p style="font-size:13px;color:#71717a;">Se você não solicitou isso, ignore este email — sua senha atual permanecerá inalterada.</p>
          </td></tr>
          <tr><td style="padding:16px 32px;background:#fafafa;border-top:1px solid #e4e4e7;font-size:11px;color:#a1a1aa;text-align:center;">
            © 2026 IDGraph — Sistema de Gestão para Gráficas
          </td></tr>
        </table>
      </td></tr>
    </table>
    """


@api_router.post("/auth/forgot-password")
async def forgot_password(body: ForgotPasswordBody):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    # Always respond OK to prevent email enumeration
    if user:
        token = secrets.token_urlsafe(32)
        expires_at = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
        await db.password_reset_tokens.insert_one({
            "token": token,
            "user_id": user["id"],
            "expires_at": expires_at,
            "used": False,
            "created_at": now_iso(),
        })
        frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000").rstrip("/")
        link = f"{frontend_url}/reset-password?token={token}"
        html = reset_email_html(user.get("name", "usuário"), link)
        await send_email(email, "Redefinir senha — IDGraph", html)
        logging.info(f"Password reset link generated for {email}: {link}")
    return {"ok": True, "message": "Se o email existir, um link de redefinição foi enviado."}


@api_router.post("/auth/reset-password")
async def reset_password(body: ResetPasswordBody):
    if len(body.new_password) < 4:
        raise HTTPException(400, "Nova senha muito curta")
    rec = await db.password_reset_tokens.find_one({"token": body.token, "used": False})
    if not rec:
        raise HTTPException(400, "Token inválido ou já utilizado")
    try:
        exp = datetime.fromisoformat(rec["expires_at"])
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp <= datetime.now(timezone.utc):
            raise HTTPException(400, "Token expirado")
    except Exception:
        raise HTTPException(400, "Token inválido")
    user = await db.users.find_one({"id": rec["user_id"]})
    if not user:
        raise HTTPException(404, "Usuário não encontrado")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"password_hash": hash_password(body.new_password)},
         "$unset": {"locked_until": ""}}
    )
    await db.password_reset_tokens.update_one({"token": body.token}, {"$set": {"used": True}})
    await db.verify_admin_attempts.delete_many({"user_id": user["id"]})
    await log_audit(user, "password_reset_via_email", {})
    return {"ok": True}


@api_router.put("/auth/password")
async def change_my_password(body: ChangeMyPasswordBody, current=Depends(get_current_user)):
    if len(body.new_password) < 4:
        raise HTTPException(400, "Nova senha muito curta (mínimo 4 caracteres)")
    user = await db.users.find_one({"id": current["id"]})
    if not user or not verify_password(body.current_password, user["password_hash"]):
        raise HTTPException(401, "Senha atual incorreta")
    await db.users.update_one(
        {"id": current["id"]},
        {"$set": {"password_hash": hash_password(body.new_password)}}
    )
    await log_audit(current, "change_own_password", {})
    return {"ok": True}


@api_router.post("/auth/verify-admin")
async def verify_admin(body: VerifyAdminBody, current=Depends(get_current_user)):
    """Verifies the provided password against any admin account. Returns short-lived confirmation token."""
    if await is_user_locked(current):
        raise HTTPException(status_code=423, detail="Conta bloqueada. Contate o administrador.")
    admins = db.users.find({"role": "admin"})
    async for admin in admins:
        if verify_password(body.password, admin["password_hash"]):
            token = create_admin_confirmation_token(admin["id"])
            await clear_verify_failures(current["id"])
            await log_audit(current, "admin_confirmation_granted", {"admin_id": admin["id"]})
            return {"confirmation_token": token, "expires_in": 900}
    locked = await register_verify_failure(current)
    await log_audit(current, "admin_confirmation_failed", {"locked": locked})
    if locked:
        raise HTTPException(status_code=423, detail="Conta bloqueada por excesso de tentativas.")
    raise HTTPException(status_code=401, detail="Senha de administrador inválida")


# --- Audit Logs ---
@api_router.get("/audit-logs")
async def list_audit_logs(_=Depends(require_admin), limit: int = 200):
    docs = await db.audit_logs.find({}, {"_id": 0}).sort("timestamp", -1).to_list(min(limit, 1000))
    return docs


@api_router.get("/audit-logs/export")
async def export_audit_logs(_=Depends(require_admin)):
    docs = await db.audit_logs.find({}, {"_id": 0}).sort("timestamp", -1).to_list(10000)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Data/Hora", "Usuário", "Email", "Papel", "Ação", "Detalhes"])
    import json as _json
    for l in docs:
        writer.writerow([
            l.get("timestamp", ""),
            l.get("user_id", ""),
            l.get("user_email", ""),
            l.get("user_role", ""),
            l.get("action", ""),
            _json.dumps(l.get("details", {}), ensure_ascii=False),
        ])
    output.seek(0)
    filename = f"idgraph-auditoria-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@api_router.get("/users/locked")
async def list_locked_users(_=Depends(require_admin)):
    now = now_iso()
    docs = await db.users.find(
        {"locked_until": {"$gt": now}},
        {"_id": 0, "password_hash": 0}
    ).to_list(200)
    return docs


@api_router.post("/users/{user_id}/unlock")
async def unlock_user(user_id: str, current=Depends(require_admin)):
    await db.users.update_one({"id": user_id}, {"$unset": {"locked_until": ""}})
    await db.verify_admin_attempts.delete_many({"user_id": user_id})
    await log_audit(current, "user_unlocked", {"target_user_id": user_id})
    return {"ok": True}


# --- User Management (admin only) ---
@api_router.get("/users")
async def list_users(_=Depends(require_admin)):
    docs = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(500)
    return docs


@api_router.post("/users")
async def create_user(payload: UserCreate, current=Depends(require_admin)):
    email = (payload.email or "").lower().strip() if payload.email else ""
    username = (payload.username or "").lower().strip()
    if not email and not username:
        raise HTTPException(400, "Informe usuário ou email")
    if not email:
        email = f"{username}@local.idgraph"
    if not username:
        username = email.split("@")[0].lower()
    if payload.role not in ("admin", "user"):
        raise HTTPException(400, "Papel inválido")
    if await db.users.find_one({"$or": [{"email": email}, {"username": username}]}):
        raise HTTPException(400, "Usuário ou email já cadastrado")
    doc = {
        "id": new_id(),
        "email": email,
        "username": username,
        "name": payload.name,
        "password_hash": hash_password(payload.password),
        "role": payload.role,
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    await log_audit(current, "create_user", {"target_id": doc["id"], "email": email, "username": username, "role": payload.role})
    return {"id": doc["id"], "email": email, "username": username, "name": payload.name, "role": payload.role}


@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current=Depends(require_admin)):
    if user_id == current["id"]:
        raise HTTPException(400, "Você não pode excluir sua própria conta")
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Usuário não encontrado")
    await log_audit(current, "delete_user", {"target_user_id": user_id})
    return {"ok": True}


class UserPasswordUpdate(BaseModel):
    password: str


@api_router.put("/users/{user_id}/password")
async def update_user_password(user_id: str, body: UserPasswordUpdate, current=Depends(require_admin)):
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"password_hash": hash_password(body.password)}}
    )
    if result.matched_count == 0:
        raise HTTPException(404, "Usuário não encontrado")
    await log_audit(current, "update_user_password", {"target_user_id": user_id})
    return {"ok": True}


# --- Helpers ---
async def next_number(prefix: str, collection: str) -> str:
    count = await db[collection].count_documents({})
    return f"{prefix}-{(count + 1):05d}"


def compute_totals(itens: List[Item], desconto: float) -> tuple:
    subtotal = sum(i.quantidade * i.valor_unitario for i in itens)
    total = max(0, subtotal - (desconto or 0))
    return subtotal, total


# --- Clientes ---
@api_router.get("/clientes", response_model=List[Cliente])
async def list_clientes(_=Depends(get_current_user)):
    docs = await db.clientes.find({}, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return docs


@api_router.post("/clientes", response_model=Cliente)
async def create_cliente(payload: ClienteCreate, _=Depends(get_current_user)):
    obj = Cliente(**payload.model_dump())
    await db.clientes.insert_one(obj.model_dump())
    return obj


@api_router.put("/clientes/{cliente_id}", response_model=Cliente)
async def update_cliente(cliente_id: str, payload: ClienteCreate, _=Depends(get_current_user)):
    existing = await db.clientes.find_one({"id": cliente_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Cliente não encontrado")
    updated = {**existing, **payload.model_dump()}
    await db.clientes.update_one({"id": cliente_id}, {"$set": payload.model_dump()})
    return updated


@api_router.delete("/clientes/{cliente_id}")
async def delete_cliente(cliente_id: str, current=Depends(require_admin_confirmation)):
    existing = await db.clientes.find_one({"id": cliente_id}, {"_id": 0})
    await db.clientes.delete_one({"id": cliente_id})
    await log_audit(current, "delete_cliente", {"cliente_id": cliente_id, "nome": existing.get("nome") if existing else None})
    return {"ok": True}


# --- Orçamentos ---
@api_router.get("/orcamentos", response_model=List[Orcamento])
async def list_orcamentos(_=Depends(get_current_user)):
    docs = await db.orcamentos.find({}, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return docs


@api_router.post("/orcamentos", response_model=Orcamento)
async def create_orcamento(payload: OrcamentoCreate, _=Depends(get_current_user)):
    cliente = await db.clientes.find_one({"id": payload.cliente_id}, {"_id": 0})
    if not cliente:
        raise HTTPException(404, "Cliente não encontrado")
    subtotal, total = compute_totals(payload.itens, payload.desconto)
    numero = await next_number("ORC", "orcamentos")
    obj = Orcamento(
        numero=numero,
        cliente_id=payload.cliente_id,
        cliente_nome=cliente["nome"],
        itens=payload.itens,
        subtotal=subtotal,
        desconto=payload.desconto,
        total=total,
        validade=payload.validade,
        observacoes=payload.observacoes,
    )
    await db.orcamentos.insert_one(obj.model_dump())
    return obj


@api_router.put("/orcamentos/{orc_id}/status")
async def update_orcamento_status(orc_id: str, body: dict, current=Depends(require_admin_confirmation)):
    status = body.get("status")
    if status not in ("pendente", "aprovado", "rejeitado"):
        raise HTTPException(400, "Status inválido")
    await db.orcamentos.update_one({"id": orc_id}, {"$set": {"status": status}})
    await log_audit(current, "update_orcamento_status", {"orc_id": orc_id, "status": status})
    return {"ok": True}


@api_router.delete("/orcamentos/{orc_id}")
async def delete_orcamento(orc_id: str, current=Depends(require_admin_confirmation)):
    existing = await db.orcamentos.find_one({"id": orc_id}, {"_id": 0})
    await db.orcamentos.delete_one({"id": orc_id})
    await log_audit(current, "delete_orcamento", {"orc_id": orc_id, "numero": existing.get("numero") if existing else None})
    return {"ok": True}


@api_router.post("/orcamentos/{orc_id}/converter", response_model=Pedido)
async def converter_orcamento(orc_id: str, current=Depends(require_admin_confirmation)):
    orc = await db.orcamentos.find_one({"id": orc_id}, {"_id": 0})
    if not orc:
        raise HTTPException(404, "Orçamento não encontrado")
    numero = await next_number("OS", "pedidos")
    pedido = Pedido(
        numero=numero,
        cliente_id=orc["cliente_id"],
        cliente_nome=orc["cliente_nome"],
        itens=[Item(**i) for i in orc["itens"]],
        subtotal=orc["subtotal"],
        desconto=orc["desconto"],
        total=orc["total"],
        observacoes=orc.get("observacoes", ""),
    )
    await db.pedidos.insert_one(pedido.model_dump())
    await db.orcamentos.update_one({"id": orc_id}, {"$set": {"status": "aprovado"}})
    # cria conta a receber
    fin = Financeiro(
        descricao=f"Pedido {numero} - {orc['cliente_nome']}",
        tipo="receber",
        valor=orc["total"],
        vencimento=now_iso()[:10],
        categoria="pedido",
        pedido_id=pedido.id,
    )
    await db.financeiro.insert_one(fin.model_dump())
    await log_audit(current, "converter_orcamento", {"orc_id": orc_id, "pedido_id": pedido.id, "numero": numero, "total": orc["total"]})
    return pedido


# --- Pedidos ---
@api_router.get("/pedidos", response_model=List[Pedido])
async def list_pedidos(_=Depends(get_current_user)):
    docs = await db.pedidos.find({}, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return docs


@api_router.post("/pedidos", response_model=Pedido)
async def create_pedido(payload: PedidoCreate, _=Depends(get_current_user)):
    cliente = await db.clientes.find_one({"id": payload.cliente_id}, {"_id": 0})
    if not cliente:
        raise HTTPException(404, "Cliente não encontrado")
    subtotal, total = compute_totals(payload.itens, payload.desconto)
    numero = await next_number("OS", "pedidos")
    obj = Pedido(
        numero=numero,
        cliente_id=payload.cliente_id,
        cliente_nome=cliente["nome"],
        itens=payload.itens,
        subtotal=subtotal,
        desconto=payload.desconto,
        total=total,
        prazo_entrega=payload.prazo_entrega,
        observacoes=payload.observacoes,
    )
    await db.pedidos.insert_one(obj.model_dump())
    fin = Financeiro(
        descricao=f"Pedido {numero} - {cliente['nome']}",
        tipo="receber",
        valor=total,
        vencimento=payload.prazo_entrega or now_iso()[:10],
        categoria="pedido",
        pedido_id=obj.id,
    )
    await db.financeiro.insert_one(fin.model_dump())
    return obj


@api_router.put("/pedidos/{pedido_id}/status")
async def update_pedido_status(pedido_id: str, payload: PedidoStatusUpdate, current=Depends(require_admin_confirmation)):
    update = {}
    if payload.status_producao:
        if payload.status_producao not in ("aguardando", "imprimindo", "acabamento", "finalizado"):
            raise HTTPException(400, "Status produção inválido")
        update["status_producao"] = payload.status_producao
    if payload.status_pagamento:
        if payload.status_pagamento not in ("pendente", "parcial", "pago"):
            raise HTTPException(400, "Status pagamento inválido")
        update["status_pagamento"] = payload.status_pagamento
    if not update:
        raise HTTPException(400, "Nenhuma alteração")
    await db.pedidos.update_one({"id": pedido_id}, {"$set": update})
    await log_audit(current, "update_pedido_status", {"pedido_id": pedido_id, **update})
    return {"ok": True}


@api_router.delete("/pedidos/{pedido_id}")
async def delete_pedido(pedido_id: str, current=Depends(require_admin_confirmation)):
    existing = await db.pedidos.find_one({"id": pedido_id}, {"_id": 0})
    await db.pedidos.delete_one({"id": pedido_id})
    await db.financeiro.delete_many({"pedido_id": pedido_id})
    await log_audit(current, "delete_pedido", {"pedido_id": pedido_id, "numero": existing.get("numero") if existing else None})
    return {"ok": True}


# --- Estoque ---
@api_router.get("/estoque", response_model=List[Produto])
async def list_estoque(_=Depends(get_current_user)):
    docs = await db.estoque.find({}, {"_id": 0}).sort("nome", 1).to_list(2000)
    return docs


@api_router.post("/estoque", response_model=Produto)
async def create_produto(payload: ProdutoCreate, _=Depends(get_current_user)):
    obj = Produto(**payload.model_dump())
    await db.estoque.insert_one(obj.model_dump())
    return obj


@api_router.put("/estoque/{produto_id}", response_model=Produto)
async def update_produto(produto_id: str, payload: ProdutoCreate, _=Depends(get_current_user)):
    existing = await db.estoque.find_one({"id": produto_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Produto não encontrado")
    await db.estoque.update_one({"id": produto_id}, {"$set": payload.model_dump()})
    return {**existing, **payload.model_dump()}


@api_router.post("/estoque/{produto_id}/movimento", response_model=Produto)
async def movimento_estoque(produto_id: str, mov: ProdutoMovimento, _=Depends(get_current_user)):
    existing = await db.estoque.find_one({"id": produto_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Produto não encontrado")
    delta = mov.quantidade if mov.tipo == "entrada" else -mov.quantidade
    new_qty = existing["quantidade"] + delta
    if new_qty < 0:
        raise HTTPException(400, "Estoque insuficiente")
    await db.estoque.update_one({"id": produto_id}, {"$set": {"quantidade": new_qty}})
    existing["quantidade"] = new_qty
    return existing


@api_router.delete("/estoque/{produto_id}")
async def delete_produto(produto_id: str, _=Depends(require_admin_confirmation)):
    await db.estoque.delete_one({"id": produto_id})
    return {"ok": True}


# --- Financeiro ---
@api_router.get("/financeiro", response_model=List[Financeiro])
async def list_financeiro(_=Depends(require_admin)):
    docs = await db.financeiro.find({}, {"_id": 0}).sort("vencimento", 1).to_list(2000)
    return docs


@api_router.post("/financeiro", response_model=Financeiro)
async def create_financeiro(payload: FinanceiroCreate, current=Depends(require_admin)):
    if payload.tipo not in ("receber", "pagar"):
        raise HTTPException(400, "Tipo inválido")
    obj = Financeiro(**payload.model_dump())
    await db.financeiro.insert_one(obj.model_dump())
    await log_audit(current, "create_financeiro", {"id": obj.id, "tipo": obj.tipo, "valor": obj.valor})
    return obj


@api_router.put("/financeiro/{fin_id}/pagar")
async def pagar_financeiro(fin_id: str, current=Depends(require_admin)):
    existing = await db.financeiro.find_one({"id": fin_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Lançamento não encontrado")
    await db.financeiro.update_one(
        {"id": fin_id},
        {"$set": {"pago": True, "data_pagamento": now_iso()[:10]}}
    )
    if existing.get("pedido_id"):
        await db.pedidos.update_one(
            {"id": existing["pedido_id"]},
            {"$set": {"status_pagamento": "pago"}}
        )
    await log_audit(current, "pagar_financeiro", {"id": fin_id, "valor": existing["valor"], "descricao": existing.get("descricao")})
    return {"ok": True}


@api_router.delete("/financeiro/{fin_id}")
async def delete_financeiro(fin_id: str, current=Depends(require_admin)):
    existing = await db.financeiro.find_one({"id": fin_id}, {"_id": 0})
    await db.financeiro.delete_one({"id": fin_id})
    await log_audit(current, "delete_financeiro", {"id": fin_id, "descricao": existing.get("descricao") if existing else None})
    return {"ok": True}


# --- Dashboard ---
@api_router.get("/dashboard/stats")
async def dashboard_stats(_=Depends(get_current_user)):
    total_clientes = await db.clientes.count_documents({})
    total_pedidos = await db.pedidos.count_documents({})
    pedidos_producao = await db.pedidos.count_documents({"status_producao": {"$in": ["aguardando", "imprimindo", "acabamento"]}})
    orcamentos_pendentes = await db.orcamentos.count_documents({"status": "pendente"})

    # financeiro
    a_receber_docs = await db.financeiro.find({"tipo": "receber", "pago": False}).to_list(5000)
    a_pagar_docs = await db.financeiro.find({"tipo": "pagar", "pago": False}).to_list(5000)
    recebido_docs = await db.financeiro.find({"tipo": "receber", "pago": True}).to_list(5000)

    total_receber = sum(d["valor"] for d in a_receber_docs)
    total_pagar = sum(d["valor"] for d in a_pagar_docs)
    total_recebido = sum(d["valor"] for d in recebido_docs)

    # série mensal últimos 6 meses (receitas pagas)
    now = datetime.now(timezone.utc)
    receitas_mes = []
    for i in range(5, -1, -1):
        month_dt = now.replace(day=1) - timedelta(days=i * 30)
        ym = month_dt.strftime("%Y-%m")
        total = 0.0
        for d in recebido_docs:
            dp = d.get("data_pagamento") or ""
            if dp.startswith(ym):
                total += d["valor"]
        receitas_mes.append({"mes": month_dt.strftime("%b/%y"), "valor": round(total, 2)})

    # produção por status
    prod_counts = {"aguardando": 0, "imprimindo": 0, "acabamento": 0, "finalizado": 0}
    async for p in db.pedidos.find({}, {"status_producao": 1, "_id": 0}):
        s = p.get("status_producao", "aguardando")
        if s in prod_counts:
            prod_counts[s] += 1

    # estoque baixo
    estoque_baixo = []
    async for p in db.estoque.find({}, {"_id": 0}):
        if p["quantidade"] <= p["quantidade_minima"]:
            estoque_baixo.append(p)

    return {
        "total_clientes": total_clientes,
        "total_pedidos": total_pedidos,
        "pedidos_producao": pedidos_producao,
        "orcamentos_pendentes": orcamentos_pendentes,
        "total_receber": round(total_receber, 2),
        "total_pagar": round(total_pagar, 2),
        "total_recebido": round(total_recebido, 2),
        "receitas_mes": receitas_mes,
        "producao_por_status": [
            {"status": k, "total": v} for k, v in prod_counts.items()
        ],
        "estoque_baixo": estoque_baixo,
    }


# --- Startup ---
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("username", unique=True, sparse=True)
    await db.clientes.create_index("id", unique=True)
    await db.orcamentos.create_index("id", unique=True)
    await db.pedidos.create_index("id", unique=True)
    await db.estoque.create_index("id", unique=True)
    await db.financeiro.create_index("id", unique=True)

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@idgraph.com").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": new_id(),
            "email": admin_email,
            "username": admin_email.split("@")[0].lower(),
            "name": "Administrador",
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "created_at": now_iso(),
        })
    else:
        updates = {}
        if not verify_password(admin_password, existing["password_hash"]):
            updates["password_hash"] = hash_password(admin_password)
        if not existing.get("username"):
            updates["username"] = admin_email.split("@")[0].lower()
        if updates:
            await db.users.update_one({"email": admin_email}, {"$set": updates})

    # Also seed a generic default admin for convenience
    default_email = "admin@idgraph.com"
    if default_email != admin_email:
        default_existing = await db.users.find_one({"email": default_email})
        if not default_existing:
            await db.users.insert_one({
                "id": new_id(),
                "email": default_email,
                "username": "admin",
                "name": "Admin Padrão",
                "password_hash": hash_password("admin123"),
                "role": "admin",
                "created_at": now_iso(),
            })
        elif not default_existing.get("username"):
            await db.users.update_one({"email": default_email}, {"$set": {"username": "admin"}})


@app.on_event("shutdown")
async def shutdown():
    client.close()


from payments import payments_router, register_payments
register_payments(db)
app.include_router(payments_router)
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
