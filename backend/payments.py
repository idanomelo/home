"""Stripe payments module for IDGraph — Flow A (claimable sandbox)."""
import os
import stripe
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Request, Depends
from pydantic import BaseModel

stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")

# Brazil is not SMP-supported and print shop = physical/services. Use DIY tax mode.
TAX_MODE = "diy"

payments_router = APIRouter(prefix="/api")


class CheckoutRequest(BaseModel):
    pedido_id: str
    origin_url: str


def _now():
    return datetime.now(timezone.utc)


def register_payments(app_db):
    """Attach db to router."""
    payments_router.state_db = app_db  # type: ignore


@payments_router.post("/payments/checkout")
async def create_checkout(req: CheckoutRequest, request: Request):
    db = payments_router.state_db  # type: ignore
    pedido = await db.pedidos.find_one({"id": req.pedido_id}, {"_id": 0})
    if not pedido:
        raise HTTPException(404, "Pedido não encontrado")
    if pedido.get("status_pagamento") == "pago":
        raise HTTPException(400, "Pedido já foi pago")

    amount_cents = int(round(float(pedido["total"]) * 100))
    if amount_cents <= 0:
        raise HTTPException(400, "Valor inválido")

    kwargs = dict(
        line_items=[{
            "price_data": {
                "currency": "brl",
                "product_data": {
                    "name": f"Pedido {pedido['numero']} — {pedido['cliente_nome']}",
                    "description": f"IDGraph OS {pedido['numero']}",
                },
                "unit_amount": amount_cents,
            },
            "quantity": 1,
        }],
        mode="payment",
        success_url=f"{req.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{req.origin_url}/payment/cancel",
        metadata={"pedido_id": req.pedido_id, "numero": pedido["numero"]},
    )
    # tax_mode = diy → no automatic_tax / no managed_payments
    session = stripe.checkout.Session.create(**kwargs)

    await db.payment_transactions.insert_one({
        "session_id": session.id,
        "pedido_id": req.pedido_id,
        "amount": float(pedido["total"]),
        "currency": "brl",
        "status": "initiated",
        "payment_status": "pending",
        "created_at": _now().isoformat(),
        "updated_at": _now().isoformat(),
    })
    return {"checkout_url": session.url, "session_id": session.id}


@payments_router.get("/payments/status/{session_id}")
async def get_status(session_id: str):
    db = payments_router.state_db  # type: ignore
    record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not record:
        raise HTTPException(404, "Transação não encontrada")
    if record.get("payment_status") != "paid":
        try:
            s = stripe.checkout.Session.retrieve(session_id)
            if s.payment_status == "paid" or s.status == "complete":
                await db.payment_transactions.update_one(
                    {"session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {
                        "status": "completed",
                        "payment_status": "paid",
                        "stripe_payment_intent_id": s.payment_intent,
                        "updated_at": _now().isoformat(),
                    }},
                )
                # mark pedido paid + financeiro
                if record.get("pedido_id"):
                    await db.pedidos.update_one(
                        {"id": record["pedido_id"]},
                        {"$set": {"status_pagamento": "pago"}}
                    )
                    await db.financeiro.update_many(
                        {"pedido_id": record["pedido_id"], "tipo": "receber", "pago": False},
                        {"$set": {"pago": True, "data_pagamento": _now().isoformat()[:10]}}
                    )
                record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
        except stripe.error.StripeError:
            pass
    return {
        "session_id": record["session_id"],
        "status": record["status"],
        "payment_status": record["payment_status"],
    }


@payments_router.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    db = payments_router.state_db  # type: ignore
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except stripe.error.SignatureVerificationError:
        raise HTTPException(400, "Invalid signature")
    obj, t = event["data"]["object"], event["type"]
    if t == "checkout.session.completed":
        result = await db.payment_transactions.update_one(
            {"session_id": obj["id"], "payment_status": {"$ne": "paid"}},
            {"$set": {
                "status": "completed",
                "payment_status": obj.get("payment_status", "paid"),
                "stripe_payment_intent_id": obj.get("payment_intent"),
                "updated_at": _now().isoformat(),
            }},
        )
        if result.modified_count:
            tx = await db.payment_transactions.find_one({"session_id": obj["id"]}, {"_id": 0})
            if tx and tx.get("pedido_id"):
                await db.pedidos.update_one(
                    {"id": tx["pedido_id"]},
                    {"$set": {"status_pagamento": "pago"}}
                )
                await db.financeiro.update_many(
                    {"pedido_id": tx["pedido_id"], "tipo": "receber", "pago": False},
                    {"$set": {"pago": True, "data_pagamento": _now().isoformat()[:10]}}
                )
    elif t == "checkout.session.async_payment_failed":
        await db.payment_transactions.update_one(
            {"session_id": obj["id"]},
            {"$set": {"status": "failed", "payment_status": "failed", "updated_at": _now().isoformat()}}
        )
    elif t == "checkout.session.expired":
        await db.payment_transactions.update_one(
            {"session_id": obj["id"]},
            {"$set": {"status": "expired", "payment_status": "expired", "updated_at": _now().isoformat()}}
        )
    return {"status": "ok"}
