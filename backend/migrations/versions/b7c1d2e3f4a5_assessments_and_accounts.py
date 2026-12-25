"""Assessments, additional test modules, registered accounts with recovery codes.

Revision ID: b7c1d2e3f4a5
Revises: 98bc33a1d72f
"""

import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

from iris_api.modules.assessment.protocols import PROTOCOLS

revision: str = "b7c1d2e3f4a5"
down_revision: str | Sequence[str] | None = "98bc33a1d72f"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("display_name", sa.String(length=120), nullable=True))
    op.add_column("users", sa.Column("email", sa.String(length=254), nullable=True))
    op.add_column("users", sa.Column("recovery_code_hash", sa.String(length=512), nullable=True))
    op.add_column(
        "users", sa.Column("recovery_code_issued_at", sa.DateTime(timezone=True), nullable=True)
    )

    op.create_table(
        "assessments",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("guest_session_id", sa.Uuid(), nullable=True),
        sa.Column("consent_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=24), server_default="CREATED", nullable=False),
        sa.Column(
            "modules", postgresql.JSONB(), server_default=sa.text("'[]'::jsonb"), nullable=False
        ),
        sa.Column("device_class", sa.String(length=40), nullable=True),
        sa.Column("calibration_status", sa.String(length=16), nullable=True),
        sa.Column(
            "calibration", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb"), nullable=False
        ),
        sa.Column("configuration_fingerprint", sa.String(length=64), nullable=True),
        sa.Column("result_version", sa.String(length=40), nullable=True),
        sa.Column(
            "result", postgresql.JSONB(), server_default=sa.text("'{}'::jsonb"), nullable=False
        ),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "(user_id IS NOT NULL AND guest_session_id IS NULL) OR "
            "(user_id IS NULL AND guest_session_id IS NOT NULL)",
            name="ck_assessments_single_owner",
        ),
        sa.CheckConstraint(
            "status IN ('CREATED', 'CONSENTED', 'CALIBRATED', 'IN_PROGRESS', 'COMPLETED', "
            "'CANCELLED', 'EXPIRED')",
            name="ck_assessments_status",
        ),
        sa.ForeignKeyConstraint(["consent_id"], ["consents.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["guest_session_id"], ["guest_sessions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_assessments_user_created", "assessments", ["user_id", "created_at"])
    op.create_index(
        "ix_assessments_guest_created", "assessments", ["guest_session_id", "created_at"]
    )

    op.add_column("exam_sessions", sa.Column("assessment_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_exam_sessions_assessment",
        "exam_sessions",
        "assessments",
        ["assessment_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index("ix_exam_sessions_assessment", "exam_sessions", ["assessment_id"])
    op.drop_constraint("ck_exam_sessions_status", "exam_sessions", type_="check")
    op.create_check_constraint(
        "ck_exam_sessions_status",
        "exam_sessions",
        "status IN ('CREATED', 'CONSENTED', 'CALIBRATING', 'READY', 'TESTING_RIGHT_EYE', "
        "'TESTING_LEFT_EYE', 'TESTING_BOTH_EYES', 'VALIDATING', 'COMPLETED', "
        "'RECALIBRATION_REQUIRED', 'INCONCLUSIVE', 'CANCELLED', 'SKIPPED')",
    )
    op.drop_constraint("ck_exam_sessions_current_eye", "exam_sessions", type_="check")
    op.create_check_constraint(
        "ck_exam_sessions_current_eye",
        "exam_sessions",
        "current_eye IS NULL OR current_eye IN ('right', 'left', 'both')",
    )
    op.drop_constraint("ck_exam_sessions_module", "exam_sessions", type_="check")
    op.create_check_constraint(
        "ck_exam_sessions_module",
        "exam_sessions",
        "module IN ('near_visual_acuity', 'distance_visual_acuity', 'colour_vision', "
        "'contrast_sensitivity', 'astigmatism')",
    )

    for protocol in PROTOCOLS.values():
        op.execute(
            sa.text(
                "INSERT INTO exam_protocols "
                "(protocol_key, version, status, definition, evidence_references) "
                "VALUES (:key, :version, 'active', CAST(:definition AS jsonb), "
                "CAST(:refs AS jsonb)) "
                "ON CONFLICT (protocol_key, version) DO NOTHING"
            ).bindparams(
                key=protocol.key,
                version=protocol.version,
                definition=json.dumps(protocol.definition()),
                refs=json.dumps(protocol.evidence),
            )
        )


def downgrade() -> None:
    for protocol in PROTOCOLS.values():
        op.execute(
            sa.text(
                "DELETE FROM exam_protocols WHERE protocol_key = :key AND version = :version"
            ).bindparams(key=protocol.key, version=protocol.version)
        )
    op.drop_constraint("ck_exam_sessions_module", "exam_sessions", type_="check")
    op.create_check_constraint(
        "ck_exam_sessions_module",
        "exam_sessions",
        "module IN ('near_visual_acuity', 'distance_visual_acuity')",
    )
    op.drop_constraint("ck_exam_sessions_current_eye", "exam_sessions", type_="check")
    op.create_check_constraint(
        "ck_exam_sessions_current_eye",
        "exam_sessions",
        "current_eye IS NULL OR current_eye IN ('right', 'left')",
    )
    op.drop_constraint("ck_exam_sessions_status", "exam_sessions", type_="check")
    op.create_check_constraint(
        "ck_exam_sessions_status",
        "exam_sessions",
        "status IN ('CREATED', 'CONSENTED', 'CALIBRATING', 'READY', 'TESTING_RIGHT_EYE', "
        "'TESTING_LEFT_EYE', 'VALIDATING', 'COMPLETED', 'RECALIBRATION_REQUIRED', "
        "'INCONCLUSIVE', 'CANCELLED')",
    )
    op.drop_index("ix_exam_sessions_assessment", table_name="exam_sessions")
    op.drop_constraint("fk_exam_sessions_assessment", "exam_sessions", type_="foreignkey")
    op.drop_column("exam_sessions", "assessment_id")
    op.drop_index("ix_assessments_guest_created", table_name="assessments")
    op.drop_index("ix_assessments_user_created", table_name="assessments")
    op.drop_table("assessments")
    op.drop_column("users", "recovery_code_issued_at")
    op.drop_column("users", "recovery_code_hash")
    op.drop_column("users", "email")
    op.drop_column("users", "display_name")
