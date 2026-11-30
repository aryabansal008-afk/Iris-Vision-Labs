from html import escape
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response
from fastapi.responses import HTMLResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from iris_api.core.errors import DomainError
from iris_api.database.models import ExamSession, ScreeningReport
from iris_api.database.session import get_db
from iris_api.modules.auth.dependencies import require_principal
from iris_api.modules.auth.security import Principal
from iris_api.modules.reports.schemas import ReportRecord

router = APIRouter(prefix="/reports", tags=["reports"])
DbSession = Annotated[Session, Depends(get_db)]
CurrentPrincipal = Annotated[Principal, Depends(require_principal)]


def _owned_report(
    db: Session, report_id: UUID, principal: Principal
) -> tuple[ScreeningReport, ExamSession]:
    row = db.execute(
        select(ScreeningReport, ExamSession)
        .join(ExamSession, ExamSession.id == ScreeningReport.exam_session_id)
        .where(ScreeningReport.id == report_id)
    ).first()
    if row is None:
        raise DomainError("RESOURCE_NOT_FOUND", "The requested report was not found.", 404)
    report, session = row
    owns = (
        session.user_id == principal.user_id
        if principal.kind == "user"
        else session.guest_session_id == principal.guest_session_id
    )
    if not owns:
        raise DomainError("RESOURCE_NOT_FOUND", "The requested report was not found.", 404)
    return report, session


def _record(report: ScreeningReport, session: ExamSession) -> ReportRecord:
    return ReportRecord(
        report_id=report.id,
        exam_id=session.id,
        report_version=report.report_version,
        session_status=session.status,
        is_synthetic=report.is_synthetic,
        generated_at=report.generated_at,
        report=report.report_data,
    )


@router.get("/{report_id}", response_model=ReportRecord)
def read_report(
    report_id: UUID,
    response: Response,
    db: DbSession,
    principal: CurrentPrincipal,
) -> ReportRecord:
    report, session = _owned_report(db, report_id, principal)
    response.headers["Cache-Control"] = "no-store"
    return _record(report, session)


def _html_document(record: ReportRecord) -> str:
    data = record.report
    title = escape(str(data.get("title", "IRIS screening report")))
    disclaimer = escape(str(data.get("disclaimer", "Preliminary screening only.")))
    synthetic = record.is_synthetic
    outcomes = data.get("outcomes", [])
    rows = []
    if isinstance(outcomes, list):
        for outcome in outcomes:
            if not isinstance(outcome, dict):
                continue
            eye = escape(str(outcome.get("eye", "Unspecified")).title())
            value = outcome.get("value")
            unit = outcome.get("unit")
            result = (
                f"{escape(str(value))} {escape(str(unit))}"
                if isinstance(value, int | float) and not isinstance(value, bool) and unit
                else escape(str(outcome.get("display_label", "No numeric result")))
            )
            rows.append(f'<tr><th scope="row">{eye} eye</th><td>{result}</td></tr>')
    if not rows:
        rows.append('<tr><th scope="row">Both eyes</th><td>No numeric result recorded</td></tr>')
    limitations = data.get("limitations", [])
    limitation_html = "".join(
        f"<li>{escape(str(item))}</li>" for item in limitations if isinstance(item, str)
    )
    synthetic_notice = (
        '<p class="synthetic">SYNTHETIC DEMONSTRATION RECORD — this is not a real '
        "examination or measurement.</p>"
        if synthetic
        else ""
    )
    generated = record.generated_at.isoformat()
    styles = (
        "body{margin:0;padding:40px;background:#f8fafc;color:#202b46;"
        "font:16px/1.6 Inter,Arial,sans-serif}"
        "main{max-width:800px;margin:auto;padding:clamp(24px,6vw,56px);"
        "background:white;border:1px solid #d8dfec;border-radius:20px}"
        "h1{font:600 clamp(28px,5vw,42px)/1.1 Manrope,Arial,sans-serif;letter-spacing:-.04em}"
        ".label{color:#3559c7;font-size:12px;font-weight:700;letter-spacing:.12em;"
        "text-transform:uppercase}"
        ".notice,.synthetic{padding:14px 16px;border:1px solid #d8dfec;"
        "border-radius:12px;background:#f1f4fa}"
        ".synthetic{border-color:#d8947b;background:#fff2ed;color:#6f3425;font-weight:700}"
        "table{width:100%;border-collapse:collapse;margin:24px 0}"
        "th,td{padding:12px;border-bottom:1px solid #d8dfec;text-align:left}"
        "h2{margin-top:30px;font-size:20px}small,footer{color:#586780}"
        "@media print{body{padding:0;background:white}"
        "main{border:0;border-radius:0;max-width:none}}"
    )
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><style>{styles}</style></head><body><main>
<p class="label">IRIS / preliminary vision screening</p><h1>{title}</h1>
{synthetic_notice}<p class="notice">{disclaimer}</p>
<p><strong>Status:</strong> {escape(record.session_status)} ·
<strong>Generated:</strong> {escape(generated)}</p>
<table><caption class="label">Eye outcomes</caption><tbody>{"".join(rows)}</tbody></table>
<p><strong>Measurement quality:</strong>
{escape(str(data.get("measurement_quality", "not assessed")))} ·
<strong>Clinical accuracy:</strong> Not validated</p>
<h2>Limitations</h2>
<ul>{limitation_html or "<li>No additional limitations were supplied.</li>"}</ul>
<footer>Do not use this report to select or change glasses or contact lenses. This report is
not a spectacle prescription.</footer></main></body></html>"""


@router.get("/{report_id}/download", response_class=HTMLResponse)
def download_report(report_id: UUID, db: DbSession, principal: CurrentPrincipal) -> HTMLResponse:
    report, session = _owned_report(db, report_id, principal)
    record = _record(report, session)
    filename = f"iris-report-{report.id}.html"
    return HTMLResponse(
        _html_document(record),
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
