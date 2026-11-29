import json
from pathlib import Path
from typing import Any
from fastapi import APIRouter, File, HTTPException, UploadFile

from app.agents.orchestrator import orchestrator
from app.config import settings
from app.core.database import db, new_id, utc_now
from app.schemas.models import (
    ActionDecisionRequest,
    ChatRequest,
    ImportConfirmRequest,
    ImportPreviewRequest,
    ProviderSettingsUpdate,
    ReconciliationDecisionRequest,
    ResearchRequest,
)
from app.services.import_service import UPLOAD_DIR, confirm_import, preview_import
from app.services.provider_manager import provider_manager
from app.services.research_service import research_service
from app.tools.business_tools import (
    analyze_financial_reconciliation,
    analyze_inventory_shortages,
    get_business_intelligence,
    get_dashboard_overview,
)

api_router = APIRouter(prefix="/api")


# ---------------------------------------------------------------------------
# HEALTH & SETTINGS
# ---------------------------------------------------------------------------
@api_router.get("/health")
async def health_check() -> dict[str, Any]:
    return {
        "status": "healthy",
        "service": "RAOSYNC Backend",
        "database_mode": db.mode,
        "supabase_configured": settings.is_supabase_configured,
        "providers": provider_manager.get_status(),
        "timestamp": utc_now(),
    }


@api_router.get("/settings")
async def get_settings() -> dict[str, Any]:
    return {
        "database_mode": db.mode,
        "supabase_configured": settings.is_supabase_configured,
        "search_api_configured": bool(settings.SEARCH_API_KEY.strip()),
        "access_mode": "no_login_hackathon_demo",
        "providers": provider_manager.get_status(),
    }


@api_router.put("/settings/providers")
async def update_provider_settings(body: ProviderSettingsUpdate) -> dict[str, Any]:
    updated = provider_manager.update_config(
        primary_provider=body.primary_provider,
        fallback_provider=body.fallback_provider,
        enable_fallback=body.enable_fallback,
        groq_model=body.groq_model,
        openrouter_model=body.openrouter_model,
    )
    return {"success": True, "providers": updated}


# ---------------------------------------------------------------------------
# DASHBOARD & BUSINESS INTELLIGENCE
# ---------------------------------------------------------------------------
@api_router.get("/dashboard/overview")
async def dashboard_overview() -> dict[str, Any]:
    return get_dashboard_overview()


@api_router.get("/dashboard/insights")
async def dashboard_insights() -> dict[str, Any]:
    return get_business_intelligence()


# ---------------------------------------------------------------------------
# AI WORKSPACE (CHAT + MULTI-AGENT ORCHESTRATION)
# ---------------------------------------------------------------------------
@api_router.post("/chat")
async def chat_endpoint(req: ChatRequest) -> dict[str, Any]:
    try:
        return await orchestrator.handle_request(req.message, req.conversation_id)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Orchestration error: {exc}")


@api_router.get("/chat/history")
async def chat_history() -> dict[str, Any]:
    conversations = db.fetch_all("SELECT * FROM conversations ORDER BY updated_at DESC LIMIT 20")
    result = []
    for c in conversations:
        msgs = db.fetch_all(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
            (c["id"],),
        )
        parsed_msgs = [
            {**m, "metadata": json.loads(m["metadata"]) if isinstance(m["metadata"], str) else m["metadata"]}
            for m in msgs
        ]
        result.append({**c, "messages": parsed_msgs})
    return {"conversations": result}


# ---------------------------------------------------------------------------
# WEB RESEARCH ENGINE
# ---------------------------------------------------------------------------
@api_router.post("/research")
async def create_research(req: ResearchRequest) -> dict[str, Any]:
    return await research_service.run_research(req.query, req.max_sources)


@api_router.get("/research")
async def list_research() -> dict[str, Any]:
    reports = db.fetch_all("SELECT * FROM research_reports ORDER BY created_at DESC LIMIT 25")
    out = []
    for r in reports:
        sources = db.fetch_all("SELECT * FROM research_sources WHERE report_id = ?", (r["id"],))
        out.append({
            **r,
            "findings": json.loads(r["findings"]) if isinstance(r["findings"], str) else r["findings"],
            "comparison_table": json.loads(r["comparison_table"]) if isinstance(r["comparison_table"], str) else r["comparison_table"],
            "conflicts": json.loads(r["conflicts"]) if isinstance(r["conflicts"], str) else r["conflicts"],
            "sources": sources,
        })
    return {"reports": out}


@api_router.get("/research/{report_id}")
async def get_research(report_id: str) -> dict[str, Any]:
    r = db.fetch_one("SELECT * FROM research_reports WHERE id = ?", (report_id,))
    if not r:
        raise HTTPException(status_code=404, detail="Research report not found")
    sources = db.fetch_all("SELECT * FROM research_sources WHERE report_id = ?", (report_id,))
    return {
        **r,
        "findings": json.loads(r["findings"]) if isinstance(r["findings"], str) else r["findings"],
        "comparison_table": json.loads(r["comparison_table"]) if isinstance(r["comparison_table"], str) else r["comparison_table"],
        "conflicts": json.loads(r["conflicts"]) if isinstance(r["conflicts"], str) else r["conflicts"],
        "sources": sources,
    }


# ---------------------------------------------------------------------------
# UPLOADS & DATA IMPORT PIPELINE
# ---------------------------------------------------------------------------
@api_router.post("/uploads")
async def upload_file(file: UploadFile = File(...)) -> dict[str, Any]:
    allowed_exts = {".csv", ".xlsx", ".xls", ".pdf"}
    ext = Path(file.filename or "").suffix.lower()
    if ext not in allowed_exts:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: CSV, XLSX, PDF.")

    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File exceeds {settings.MAX_UPLOAD_SIZE_MB} MB limit.")

    file_id = new_id()
    safe_name = f"{file_id}_{Path(file.filename or 'upload').name}"
    dest = UPLOAD_DIR / safe_name
    dest.write_bytes(content)

    now = utc_now()
    db.execute(
        """INSERT INTO uploaded_files (id, filename, file_type, file_size_bytes, storage_path, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'uploaded', ?)""",
        (file_id, file.filename, ext.lstrip("."), len(content), str(dest), now),
    )
    return {
        "file_id": file_id,
        "filename": file.filename,
        "file_type": ext.lstrip("."),
        "file_size_bytes": len(content),
        "status": "uploaded",
    }


@api_router.post("/imports/preview")
async def imports_preview(req: ImportPreviewRequest) -> dict[str, Any]:
    try:
        return preview_import(req.file_id, req.target_table, req.column_mapping)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@api_router.post("/imports/confirm")
async def imports_confirm(req: ImportConfirmRequest) -> dict[str, Any]:
    try:
        return confirm_import(req.file_id, req.target_table, req.column_mapping)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


# ---------------------------------------------------------------------------
# ORDERS, INVENTORY, FINANCE
# ---------------------------------------------------------------------------
@api_router.get("/orders")
async def list_orders() -> dict[str, Any]:
    orders = db.fetch_all(
        """
        SELECT o.*, c.name as customer_name, c.customer_code, c.city,
               p.sku, p.name as product_name, oi.quantity, oi.unit_price, oi.fulfillment_status
        FROM orders o
        JOIN customers c ON o.customer_id = c.id
        LEFT JOIN order_items oi ON oi.order_id = o.id
        LEFT JOIN products p ON oi.product_id = p.id
        ORDER BY o.order_date DESC
        """
    )
    return {"orders": orders}


@api_router.get("/inventory")
async def list_inventory() -> dict[str, Any]:
    items = db.fetch_all(
        """
        SELECT i.*, p.sku, p.name as product_name, p.category, p.unit, p.unit_cost, p.unit_price, p.reorder_point
        FROM inventory i
        JOIN products p ON i.product_id = p.id
        ORDER BY CASE i.status WHEN 'shortage' THEN 1 WHEN 'low_stock' THEN 2 ELSE 3 END, p.sku
        """
    )
    shortages = analyze_inventory_shortages()
    return {"inventory": items, "shortage_analysis": shortages}


@api_router.get("/finance")
async def get_finance() -> dict[str, Any]:
    return analyze_financial_reconciliation()


@api_router.post("/finance/reconciliation/{case_id}/confirm")
async def confirm_reconciliation(case_id: str, req: ReconciliationDecisionRequest) -> dict[str, Any]:
    case = db.fetch_one("SELECT * FROM reconciliation_cases WHERE id = ?", (case_id,))
    if not case:
        raise HTTPException(status_code=404, detail="Reconciliation case not found")
    if case["status"] != "pending_review":
        raise HTTPException(status_code=400, detail="Reconciliation case already resolved")

    inv = db.fetch_one("SELECT * FROM invoices WHERE id = ?", (req.invoice_id,))
    if not inv:
        raise HTTPException(status_code=404, detail="Target invoice not found")

    now = utc_now()
    pay_amt = float(case["payment_amount"])
    new_paid = round(float(inv["paid_amount"]) + pay_amt, 2)
    new_outstanding = max(0.0, round(float(inv["total_amount"]) - new_paid, 2))
    new_status = "paid" if new_outstanding == 0 else "partial"

    db.execute(
        "UPDATE invoices SET paid_amount = ?, outstanding_amount = ?, status = ?, updated_at = ? WHERE id = ?",
        (new_paid, new_outstanding, new_status, now, inv["id"]),
    )
    db.execute(
        "UPDATE payments SET invoice_id = ?, reconciliation_status = 'matched' WHERE id = ?",
        (inv["id"], case["payment_id"]),
    )
    db.execute(
        "UPDATE reconciliation_cases SET status = 'confirmed', resolved_at = ? WHERE id = ?",
        (now, case_id),
    )
    db.execute(
        "UPDATE operational_exceptions SET status = 'resolved', resolved_at = ? WHERE related_entity_id = ?",
        (now, case["payment_id"]),
    )
    db.log_activity(
        "reconciliation_confirmed",
        f"{req.confirmed_by} confirmed allocation of PKR {pay_amt:,.0f} to {inv['invoice_number']} (new status: {new_status}).",
        actor=req.confirmed_by,
        metadata={"case_id": case_id, "invoice_number": inv["invoice_number"]},
    )
    return {"success": True, "invoice_number": inv["invoice_number"], "new_status": new_status, "outstanding_amount": new_outstanding}


# ---------------------------------------------------------------------------
# EXCEPTIONS & RECOMMENDED ACTIONS (HUMAN-IN-THE-LOOP APPROVALS)
# ---------------------------------------------------------------------------
@api_router.get("/exceptions")
async def list_exceptions() -> dict[str, Any]:
    rows = db.fetch_all("SELECT * FROM operational_exceptions ORDER BY created_at DESC")
    return {
        "exceptions": [
            {**r, "evidence": json.loads(r["evidence"]) if isinstance(r["evidence"], str) else r["evidence"]}
            for r in rows
        ]
    }


@api_router.get("/actions")
async def list_actions() -> dict[str, Any]:
    rows = db.fetch_all("SELECT * FROM recommended_actions ORDER BY created_at DESC")
    return {
        "actions": [
            {
                **r,
                "evidence": json.loads(r["evidence"]) if isinstance(r["evidence"], str) else r["evidence"],
                "risks": json.loads(r["risks"]) if isinstance(r["risks"], str) else r["risks"],
            }
            for r in rows
        ]
    }


@api_router.post("/actions/{action_id}/approve")
async def approve_action(action_id: str, req: ActionDecisionRequest) -> dict[str, Any]:
    act = db.fetch_one("SELECT * FROM recommended_actions WHERE id = ?", (action_id,))
    if not act:
        raise HTTPException(status_code=404, detail="Action not found")
    now = utc_now()
    db.execute(
        "UPDATE recommended_actions SET approval_status = 'approved', approved_by = ?, decision_notes = ?, decided_at = ? WHERE id = ?",
        (req.approved_by, req.decision_notes or "Approved via RAOSYNC Operations Console", now, action_id),
    )
    if act.get("related_exception_id"):
        db.execute(
            "UPDATE operational_exceptions SET status = 'mitigated', resolved_at = ? WHERE id = ?",
            (now, act["related_exception_id"]),
        )
    db.log_activity(
        "action_approved",
        f"{req.approved_by} approved action {act['action_code']}: {act['title']}",
        actor=req.approved_by,
        metadata={"action_id": action_id},
    )
    return {"success": True, "action_id": action_id, "approval_status": "approved"}


@api_router.post("/actions/{action_id}/reject")
async def reject_action(action_id: str, req: ActionDecisionRequest) -> dict[str, Any]:
    act = db.fetch_one("SELECT * FROM recommended_actions WHERE id = ?", (action_id,))
    if not act:
        raise HTTPException(status_code=404, detail="Action not found")
    now = utc_now()
    db.execute(
        "UPDATE recommended_actions SET approval_status = 'rejected', approved_by = ?, decision_notes = ?, decided_at = ? WHERE id = ?",
        (req.approved_by, req.decision_notes or "Rejected via RAOSYNC Operations Console", now, action_id),
    )
    db.log_activity(
        "action_rejected",
        f"{req.approved_by} rejected action {act['action_code']}: {act['title']}",
        actor=req.approved_by,
        metadata={"action_id": action_id},
    )
    return {"success": True, "action_id": action_id, "approval_status": "rejected"}


# ---------------------------------------------------------------------------
# AGENT ACTIVITY & TELEMETRY
# ---------------------------------------------------------------------------
@api_router.get("/agents/status")
async def agents_status() -> dict[str, Any]:
    return {
        "orchestrator": "RAOSYNC Core Orchestrator (Google ADK-aligned)",
        "agents": [
            {"name": "RAOSYNC Core Orchestrator", "role": "Intent routing, state coordination & consolidation", "status": "ready"},
            {"name": "Internal Data Intelligence Agent", "role": "Schema mapping, SQL analytics & anomaly detection", "status": "ready"},
            {"name": "Web Research Agent", "role": "Live web search, source extraction & citation verification", "status": "ready"},
            {"name": "Order Intelligence Agent", "role": "Order validation, pricing & fulfillment checks", "status": "ready"},
            {"name": "Inventory Intelligence Agent", "role": "Deterministic shortage & reorder point calculations", "status": "ready"},
            {"name": "Financial Intelligence Agent", "role": "Invoice/payment matching & ambiguity detection", "status": "ready"},
            {"name": "Risk & Verification Agent", "role": "Evidence auditing & fact vs. hypothesis separation", "status": "ready"},
            {"name": "Action & Decision Agent", "role": "Prioritized recommendations & human approval workflows", "status": "ready"},
        ],
        "providers": provider_manager.get_status(),
    }


@api_router.get("/agents/runs")
async def agents_runs() -> dict[str, Any]:
    runs = db.fetch_all("SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT 30")
    out = []
    for r in runs:
        events = db.fetch_all(
            "SELECT * FROM agent_events WHERE run_id = ? ORDER BY created_at ASC",
            (r["id"],),
        )
        parsed_events = [
            {**e, "tool_calls": json.loads(e["tool_calls"]) if isinstance(e["tool_calls"], str) else e["tool_calls"]}
            for e in events
        ]
        out.append({**r, "events": parsed_events})
    return {"runs": out}
