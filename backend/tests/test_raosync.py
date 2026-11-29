import io
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.provider_manager import ProviderManager, ProviderError
from app.tools.business_tools import analyze_inventory_shortages, analyze_financial_reconciliation

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["service"] == "RAOSYNC Backend"
    assert "providers" in data


def test_dashboard_overview_uses_real_data():
    resp = client.get("/api/dashboard/overview")
    assert resp.status_code == 200
    data = resp.json()
    assert data["kpis"]["total_orders"] >= 8
    assert data["kpis"]["total_sales_pkr"] > 0
    assert data["kpis"]["inventory_shortages"] >= 2
    assert data["kpis"]["pending_reconciliation_cases"] >= 1
    assert data["is_demo_dataset"] is True


def test_demo2_inventory_shortage_calculation():
    analysis = analyze_inventory_shortages()
    assert analysis["total_shortage_orders"] >= 1
    ord_1042 = next((s for s in analysis["order_shortages"] if s["order_number"] == "ORD-2026-1042"), None)
    assert ord_1042 is not None
    assert ord_1042["ordered_qty"] == 100
    assert ord_1042["available_qty"] == 75
    assert ord_1042["shortage_qty"] == 25
    assert ord_1042["revenue_at_risk_pkr"] == 25 * 198000


def test_demo3_financial_reconciliation_ambiguity():
    fin = analyze_financial_reconciliation()
    assert fin["summary"]["pending_cases_count"] >= 1
    case = next((c for c in fin["reconciliation_cases"] if c["case_code"] == "REC-2026-001"), None)
    assert case is not None
    assert case["payment_amount"] == 80000.0
    assert case["status"] == "pending_review"
    assert len(case["candidate_invoices"]) >= 2


def test_chat_orchestrator_persists_agent_runs():
    resp = client.post("/api/chat", json={"message": "Identify inventory shortages across open orders"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["intent"] == "inventory_exception"
    assert len(data["events"]) >= 4
    assert data["run_id"]

    runs_resp = client.get("/api/agents/runs")
    assert runs_resp.status_code == 200
    run_ids = [r["id"] for r in runs_resp.json()["runs"]]
    assert data["run_id"] in run_ids


def test_csv_upload_and_preview():
    csv_content = b"customer_code,name,city,segment,credit_limit\nCUST-TEST-1,Test Corp,Lahore,B2B,500000\nCUST-TEST-2,,Karachi,B2B,100000\n"
    up = client.post("/api/uploads", files={"file": ("test_customers.csv", io.BytesIO(csv_content), "text/csv")})
    assert up.status_code == 200
    file_id = up.json()["file_id"]

    prev = client.post("/api/imports/preview", json={"file_id": file_id})
    assert prev.status_code == 200
    pdata = prev.json()
    assert pdata["detected_table"] == "customers"
    assert pdata["total_rows"] == 2
    assert pdata["valid_rows"] == 1
    assert pdata["rejected_rows"] == 1


@pytest.mark.asyncio
async def test_provider_fallback_behavior():
    pm = ProviderManager()
    pm.primary_provider = "groq"
    pm.fallback_provider = "openrouter"
    pm.enable_fallback = True

    calls = []

    async def fake_call(provider, messages, temperature=0.2, max_tokens=1400):
        calls.append(provider)
        if provider == "groq":
            raise ProviderError("Simulated Groq 429 rate limit", "rate_limit", retryable=True)
        from app.services.provider_manager import LLMResponse
        return LLMResponse(content="Fallback OK", provider="openrouter", model="test-model", latency_ms=50)

    pm._call_provider = fake_call  # type: ignore
    res = await pm.complete([{"role": "user", "content": "test"}])
    assert calls == ["groq", "openrouter"]
    assert res.provider == "openrouter"
    assert res.fallback_triggered is True
