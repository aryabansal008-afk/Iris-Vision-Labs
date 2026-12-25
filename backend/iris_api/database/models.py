from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def uuid_column() -> Mapped[UUID]:
    return mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
        server_default=text("gen_random_uuid()"),
    )


def created_column() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


def updated_column() -> Mapped[datetime]:
    return mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


def jsonb_object_column() -> Mapped[dict[str, Any]]:
    return mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )


class Base(DeclarativeBase):
    pass


class ContentItem(Base):
    """Phase 02 homepage content retained for API compatibility during migration."""

    __tablename__ = "content_items"
    __table_args__ = (UniqueConstraint("slug", name="content_items_slug_key"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    locale: Mapped[str] = mapped_column(String(16), default="en")
    title: Mapped[str] = mapped_column(String(240))
    summary: Mapped[str] = mapped_column(Text)
    body: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    content_version: Mapped[int] = mapped_column(Integer, default=1)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("username_normalized", name="uq_users_username_normalized"),
        CheckConstraint("failed_login_attempts >= 0", name="ck_users_failed_login_nonnegative"),
        Index(
            "uq_users_single_demo_account",
            "is_demo",
            unique=True,
            postgresql_where=text("is_demo IS TRUE"),
        ),
    )

    id: Mapped[UUID] = uuid_column()
    username: Mapped[str] = mapped_column(String(64), nullable=False)
    username_normalized: Mapped[str] = mapped_column(String(64), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(120))
    email: Mapped[str | None] = mapped_column(String(254))
    recovery_code_hash: Mapped[str | None] = mapped_column(String(512))
    recovery_code_issued_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_demo: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    failed_login_attempts: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()
    auth_sessions: Mapped[list[AuthSession]] = relationship(back_populates="user")


class AuthSession(Base):
    __tablename__ = "auth_sessions"
    __table_args__ = (
        UniqueConstraint("token_hash", name="uq_auth_sessions_token_hash"),
        CheckConstraint("expires_at > created_at", name="ck_auth_sessions_expiry"),
        Index("ix_auth_sessions_user_expiry", "user_id", "expires_at"),
    )

    id: Mapped[UUID] = uuid_column()
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    csrf_token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = created_column()
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    user: Mapped[User] = relationship(back_populates="auth_sessions")


class GuestSession(Base):
    __tablename__ = "guest_sessions"
    __table_args__ = (
        UniqueConstraint("token_hash", name="uq_guest_sessions_token_hash"),
        CheckConstraint("expires_at > created_at", name="ck_guest_sessions_expiry"),
        Index("ix_guest_sessions_expiry", "expires_at"),
    )

    id: Mapped[UUID] = uuid_column()
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    csrf_token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = created_column()
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Consent(Base):
    __tablename__ = "consents"
    __table_args__ = (
        CheckConstraint(
            "(user_id IS NOT NULL AND guest_session_id IS NULL) OR "
            "(user_id IS NULL AND guest_session_id IS NOT NULL)",
            name="ck_consents_single_owner",
        ),
        UniqueConstraint("id", "user_id", name="uq_consents_id_user"),
        UniqueConstraint("id", "guest_session_id", name="uq_consents_id_guest"),
        Index("ix_consents_user_granted", "user_id", "granted_at"),
        Index("ix_consents_guest_granted", "guest_session_id", "granted_at"),
    )

    id: Mapped[UUID] = uuid_column()
    user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE")
    )
    guest_session_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("guest_sessions.id", ondelete="CASCADE")
    )
    consent_code: Mapped[str] = mapped_column(String(80), nullable=False)
    consent_version: Mapped[str] = mapped_column(String(40), nullable=False)
    granted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()


class UserPreference(Base):
    __tablename__ = "user_preferences"

    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    locale: Mapped[str] = mapped_column(
        String(16), nullable=False, default="en", server_default="en"
    )
    accessibility_preferences: Mapped[dict[str, Any]] = jsonb_object_column()
    updated_at: Mapped[datetime] = updated_column()


class ExamProtocol(Base):
    __tablename__ = "exam_protocols"
    __table_args__ = (
        UniqueConstraint("protocol_key", "version", name="uq_exam_protocol_key_version"),
        CheckConstraint(
            "status IN ('draft', 'review', 'active', 'retired')",
            name="ck_exam_protocols_status",
        ),
        Index("ix_exam_protocols_status", "status"),
    )

    id: Mapped[UUID] = uuid_column()
    protocol_key: Mapped[str] = mapped_column(String(100), nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="draft", server_default="draft"
    )
    definition: Mapped[dict[str, Any]] = jsonb_object_column()
    evidence_references: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    reviewed_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class ExamSession(Base):
    __tablename__ = "exam_sessions"
    __table_args__ = (
        CheckConstraint(
            "(user_id IS NOT NULL AND guest_session_id IS NULL) OR "
            "(user_id IS NULL AND guest_session_id IS NOT NULL)",
            name="ck_exam_sessions_single_owner",
        ),
        CheckConstraint(
            "status IN ('CREATED', 'CONSENTED', 'CALIBRATING', 'READY', "
            "'TESTING_RIGHT_EYE', 'TESTING_LEFT_EYE', 'TESTING_BOTH_EYES', 'VALIDATING', "
            "'COMPLETED', 'RECALIBRATION_REQUIRED', 'INCONCLUSIVE', 'CANCELLED', 'SKIPPED')",
            name="ck_exam_sessions_status",
        ),
        CheckConstraint(
            "current_eye IS NULL OR current_eye IN ('right', 'left', 'both')",
            name="ck_exam_sessions_current_eye",
        ),
        CheckConstraint(
            "module IN ('near_visual_acuity', 'distance_visual_acuity', 'colour_vision', "
            "'contrast_sensitivity', 'astigmatism', 'amsler_grid', 'eye_alignment', "
            "'red_reflex')",
            name="ck_exam_sessions_module",
        ),
        ForeignKeyConstraint(
            ["consent_id", "user_id"],
            ["consents.id", "consents.user_id"],
            name="fk_exam_sessions_user_consent",
            ondelete="CASCADE",
        ),
        ForeignKeyConstraint(
            ["consent_id", "guest_session_id"],
            ["consents.id", "consents.guest_session_id"],
            name="fk_exam_sessions_guest_consent",
            ondelete="CASCADE",
        ),
        Index("ix_exam_sessions_user_started", "user_id", "started_at"),
        Index("ix_exam_sessions_guest_started", "guest_session_id", "started_at"),
        Index("ix_exam_sessions_protocol_status", "protocol_id", "status"),
    )

    id: Mapped[UUID] = uuid_column()
    user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE")
    )
    guest_session_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("guest_sessions.id", ondelete="CASCADE")
    )
    protocol_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("exam_protocols.id", ondelete="RESTRICT"), nullable=False
    )
    assessment_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("assessments.id", ondelete="CASCADE")
    )
    consent_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="CREATED", server_default="CREATED"
    )
    module: Mapped[str] = mapped_column(String(40), nullable=False)
    current_eye: Mapped[str | None] = mapped_column(String(8))
    configuration_fingerprint: Mapped[str | None] = mapped_column(String(64))
    is_synthetic: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    device_class: Mapped[str | None] = mapped_column(String(40))
    device_capabilities: Mapped[dict[str, Any]] = jsonb_object_column()
    started_at: Mapped[datetime] = created_column()
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class Assessment(Base):
    """A guided multi-test screening visit. Each test module is a child ExamSession."""

    __tablename__ = "assessments"
    __table_args__ = (
        CheckConstraint(
            "(user_id IS NOT NULL AND guest_session_id IS NULL) OR "
            "(user_id IS NULL AND guest_session_id IS NOT NULL)",
            name="ck_assessments_single_owner",
        ),
        CheckConstraint(
            "status IN ('CREATED', 'CONSENTED', 'CALIBRATED', 'IN_PROGRESS', 'COMPLETED', "
            "'CANCELLED', 'EXPIRED')",
            name="ck_assessments_status",
        ),
        Index("ix_assessments_user_created", "user_id", "created_at"),
        Index("ix_assessments_guest_created", "guest_session_id", "created_at"),
    )

    id: Mapped[UUID] = uuid_column()
    user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE")
    )
    guest_session_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("guest_sessions.id", ondelete="CASCADE")
    )
    consent_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("consents.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="CREATED", server_default="CREATED"
    )
    modules: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    device_class: Mapped[str | None] = mapped_column(String(40))
    calibration_status: Mapped[str | None] = mapped_column(String(16))
    calibration: Mapped[dict[str, Any]] = jsonb_object_column()
    configuration_fingerprint: Mapped[str | None] = mapped_column(String(64))
    result_version: Mapped[str | None] = mapped_column(String(40))
    result: Mapped[dict[str, Any]] = jsonb_object_column()
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class DeviceCalibration(Base):
    __tablename__ = "device_calibrations"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'passed', 'failed', 'unsupported')",
            name="ck_device_calibrations_status",
        ),
        Index("ix_device_calibrations_session_created", "exam_session_id", "created_at"),
    )

    id: Mapped[UUID] = uuid_column()
    exam_session_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False
    )
    calibration_code: Mapped[str] = mapped_column(String(80), nullable=False)
    calibration_version: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="pending", server_default="pending"
    )
    parameters: Mapped[dict[str, Any]] = jsonb_object_column()
    created_at: Mapped[datetime] = created_column()


class TestRun(Base):
    __tablename__ = "test_runs"
    __table_args__ = (
        UniqueConstraint(
            "exam_session_id", "test_code", "sequence_number", name="uq_test_runs_order"
        ),
        CheckConstraint("sequence_number > 0", name="ck_test_runs_sequence_positive"),
        CheckConstraint(
            "status IN ('pending', 'in_progress', 'completed', 'failed', 'skipped')",
            name="ck_test_runs_status",
        ),
        Index("ix_test_runs_session_status", "exam_session_id", "status"),
    )

    id: Mapped[UUID] = uuid_column()
    exam_session_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False
    )
    test_code: Mapped[str] = mapped_column(String(80), nullable=False)
    sequence_number: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="pending", server_default="pending"
    )
    adaptive_state: Mapped[dict[str, Any]] = jsonb_object_column()
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class TestResponse(Base):
    __tablename__ = "test_responses"
    __table_args__ = (
        UniqueConstraint("test_run_id", "item_code", name="uq_test_responses_run_item"),
        Index("ix_test_responses_run_created", "test_run_id", "created_at"),
    )

    id: Mapped[UUID] = uuid_column()
    test_run_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("test_runs.id", ondelete="CASCADE"), nullable=False
    )
    item_code: Mapped[str] = mapped_column(String(100), nullable=False)
    response_value: Mapped[dict[str, Any]] = jsonb_object_column()
    created_at: Mapped[datetime] = created_column()


class QualityAssessment(Base):
    __tablename__ = "quality_assessments"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pass', 'warning', 'fail', 'incomplete')",
            name="ck_quality_assessments_status",
        ),
        Index("ix_quality_assessments_session_created", "exam_session_id", "created_at"),
    )

    id: Mapped[UUID] = uuid_column()
    exam_session_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False
    )
    test_run_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("test_runs.id", ondelete="SET NULL")
    )
    assessment_code: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    details: Mapped[dict[str, Any]] = jsonb_object_column()
    created_at: Mapped[datetime] = created_column()


class EyeResult(Base):
    __tablename__ = "eye_results"
    __table_args__ = (
        CheckConstraint(
            "laterality IN ('left', 'right', 'both', 'unspecified')",
            name="ck_eye_results_laterality",
        ),
        CheckConstraint(
            "value_numeric IS NOT NULL OR value_label IS NOT NULL",
            name="ck_eye_results_has_value",
        ),
        Index("ix_eye_results_session_metric", "exam_session_id", "metric_code"),
    )

    id: Mapped[UUID] = uuid_column()
    exam_session_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False
    )
    test_run_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("test_runs.id", ondelete="SET NULL")
    )
    calibration_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("device_calibrations.id", ondelete="SET NULL")
    )
    metric_code: Mapped[str] = mapped_column(String(100), nullable=False)
    laterality: Mapped[str] = mapped_column(
        String(16), nullable=False, default="unspecified", server_default="unspecified"
    )
    value_numeric: Mapped[Decimal | None] = mapped_column(Numeric(12, 5))
    value_label: Mapped[str | None] = mapped_column(String(120))
    unit: Mapped[str | None] = mapped_column(String(40))
    method_version: Mapped[str] = mapped_column(String(80), nullable=False)
    is_valid: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    provenance: Mapped[dict[str, Any]] = jsonb_object_column()
    created_at: Mapped[datetime] = created_column()


class ScreeningReport(Base):
    __tablename__ = "screening_reports"
    __table_args__ = (
        UniqueConstraint("exam_session_id", name="uq_screening_reports_exam_session"),
        Index("ix_screening_reports_created", "created_at"),
    )

    id: Mapped[UUID] = uuid_column()
    exam_session_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False
    )
    report_version: Mapped[str] = mapped_column(String(40), nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    report_data: Mapped[dict[str, Any]] = jsonb_object_column()
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    created_at: Mapped[datetime] = created_column()


class Category(Base):
    __tablename__ = "categories"
    __table_args__ = (UniqueConstraint("slug", name="uq_categories_slug"),)

    id: Mapped[UUID] = uuid_column()
    parent_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("categories.id", ondelete="SET NULL")
    )
    slug: Mapped[str] = mapped_column(String(120), nullable=False)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class Article(Base):
    __tablename__ = "articles"
    __table_args__ = (
        UniqueConstraint("slug", name="uq_articles_slug"),
        CheckConstraint(
            "review_status IN ('draft', 'pending', 'approved', 'rejected')",
            name="ck_articles_review_status",
        ),
        Index("ix_articles_category_review", "category_id", "review_status"),
        Index("ix_articles_featured_published", "is_featured", "published_at"),
        Index(
            "ix_articles_search_document",
            text(
                "to_tsvector('english'::regconfig, "
                "(((title::text || ' '::text) || summary) || ' '::text) || body::text)"
            ),
            postgresql_using="gin",
        ),
    )

    id: Mapped[UUID] = uuid_column()
    category_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("categories.id", ondelete="SET NULL")
    )
    slug: Mapped[str] = mapped_column(String(160), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    body: Mapped[dict[str, Any]] = jsonb_object_column()
    review_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="draft", server_default="draft"
    )
    is_featured: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    reviewed_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    content_version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class MedicalSource(Base):
    __tablename__ = "medical_sources"
    __table_args__ = (
        UniqueConstraint("canonical_url", name="uq_medical_sources_url"),
        CheckConstraint(
            "review_status IN ('pending', 'approved', 'rejected', 'expired')",
            name="ck_medical_sources_review_status",
        ),
        Index("ix_medical_sources_review_status", "review_status"),
    )

    id: Mapped[UUID] = uuid_column()
    organization: Mapped[str] = mapped_column(String(180), nullable=False)
    title: Mapped[str] = mapped_column(String(400), nullable=False)
    canonical_url: Mapped[str] = mapped_column(String(1000), nullable=False)
    doi: Mapped[str | None] = mapped_column(String(255))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    source_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="pending", server_default="pending"
    )
    reviewed_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class ArticleSource(Base):
    __tablename__ = "article_sources"
    __table_args__ = (Index("ix_article_sources_medical_source", "medical_source_id"),)

    article_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("articles.id", ondelete="CASCADE"), primary_key=True
    )
    medical_source_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("medical_sources.id", ondelete="RESTRICT"), primary_key=True
    )
    claim_scope: Mapped[str] = mapped_column(String(600), nullable=False)
    created_at: Mapped[datetime] = created_column()


class SiteContent(Base):
    __tablename__ = "site_content"
    __table_args__ = (UniqueConstraint("content_key", name="uq_site_content_key"),)

    id: Mapped[UUID] = uuid_column()
    content_key: Mapped[str] = mapped_column(String(160), nullable=False)
    module: Mapped[str] = mapped_column(String(80), nullable=False)
    content: Mapped[dict[str, Any]] = jsonb_object_column()
    content_version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )
    reviewed_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class Translation(Base):
    __tablename__ = "translations"
    __table_args__ = (
        CheckConstraint(
            "((site_content_id IS NOT NULL)::int + (article_id IS NOT NULL)::int + "
            "(category_id IS NOT NULL)::int) = 1",
            name="ck_translations_single_parent",
        ),
        CheckConstraint(
            "review_status IN ('pending', 'approved', 'rejected')",
            name="ck_translations_review_status",
        ),
        Index(
            "uq_translations_site_content_field_locale",
            "site_content_id",
            "field_key",
            "locale",
            unique=True,
            postgresql_where=text("site_content_id IS NOT NULL"),
        ),
        Index(
            "uq_translations_article_field_locale",
            "article_id",
            "field_key",
            "locale",
            unique=True,
            postgresql_where=text("article_id IS NOT NULL"),
        ),
        Index(
            "uq_translations_category_field_locale",
            "category_id",
            "field_key",
            "locale",
            unique=True,
            postgresql_where=text("category_id IS NOT NULL"),
        ),
    )

    id: Mapped[UUID] = uuid_column()
    site_content_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("site_content.id", ondelete="CASCADE")
    )
    article_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("articles.id", ondelete="CASCADE")
    )
    category_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("categories.id", ondelete="CASCADE")
    )
    field_key: Mapped[str] = mapped_column(String(100), nullable=False)
    locale: Mapped[str] = mapped_column(String(16), nullable=False)
    translated_text: Mapped[str] = mapped_column(Text, nullable=False)
    review_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="pending", server_default="pending"
    )
    reviewed_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = created_column()
    updated_at: Mapped[datetime] = updated_column()


class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        CheckConstraint(
            "actor_user_id IS NULL OR guest_session_id IS NULL",
            name="ck_audit_logs_single_actor",
        ),
        Index("ix_audit_logs_user_created", "actor_user_id", "created_at"),
        Index("ix_audit_logs_guest_created", "guest_session_id", "created_at"),
        Index("ix_audit_logs_subject_created", "subject_type", "subject_id", "created_at"),
    )

    id: Mapped[UUID] = uuid_column()
    actor_user_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    guest_session_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("guest_sessions.id", ondelete="SET NULL")
    )
    event_code: Mapped[str] = mapped_column(String(100), nullable=False)
    subject_type: Mapped[str | None] = mapped_column(String(80))
    subject_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))
    event_metadata: Mapped[dict[str, Any]] = mapped_column(
        "metadata",
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )
    created_at: Mapped[datetime] = created_column()


def utc_now() -> datetime:
    return datetime.now(UTC)
