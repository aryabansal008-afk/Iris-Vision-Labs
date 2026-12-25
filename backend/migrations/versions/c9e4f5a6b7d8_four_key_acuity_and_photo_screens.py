"""Four-alternative acuity protocol v2, Amsler grid and webcam photo screens.

Revision ID: c9e4f5a6b7d8
Revises: b7c1d2e3f4a5
"""

import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from iris_api.modules.assessment.protocols import PROTOCOLS
from iris_api.modules.examination.protocol import (
    PROTOCOL_KEY,
    PROTOCOL_VERSION,
    protocol_definition,
)

revision: str = "c9e4f5a6b7d8"
down_revision: str | Sequence[str] | None = "b7c1d2e3f4a5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NEW_MODULES = ("amsler_grid", "eye_alignment", "red_reflex")
ALL_MODULE_VALUES = (
    "near_visual_acuity",
    "distance_visual_acuity",
    "colour_vision",
    "contrast_sensitivity",
    "astigmatism",
    *NEW_MODULES,
)

INSERT = sa.text(
    "INSERT INTO exam_protocols "
    "(protocol_key, version, status, definition, evidence_references) "
    "VALUES (:key, :version, 'active', CAST(:definition AS jsonb), CAST(:refs AS jsonb)) "
    "ON CONFLICT (protocol_key, version) DO NOTHING"
)
DELETE = sa.text("DELETE FROM exam_protocols WHERE protocol_key = :key AND version = :version")


def _module_constraint(values: tuple[str, ...]) -> None:
    op.drop_constraint("ck_exam_sessions_module", "exam_sessions", type_="check")
    quoted = ", ".join(f"'{value}'" for value in values)
    op.create_check_constraint("ck_exam_sessions_module", "exam_sessions", f"module IN ({quoted})")


def upgrade() -> None:
    _module_constraint(ALL_MODULE_VALUES)
    # Acuity protocol v2: all four orientations offered (4AFC), user-measured
    # 1.5-6 m distance path with optional mirror. v1 rows stay for existing history.
    op.execute(
        sa.text(
            "INSERT INTO exam_protocols "
            "(protocol_key, version, status, definition, evidence_references) "
            "SELECT :key, :version, 'active', CAST(:definition AS jsonb), "
            "COALESCE((SELECT evidence_references FROM exam_protocols "
            "WHERE protocol_key = :key AND version = 1), CAST(:refs AS jsonb)) "
            "ON CONFLICT (protocol_key, version) DO NOTHING"
        ).bindparams(
            key=PROTOCOL_KEY,
            version=PROTOCOL_VERSION,
            definition=json.dumps(protocol_definition()),
            refs=json.dumps(
                [
                    {
                        "id": "LEVITT-1971",
                        "url": "https://moodle2.units.it/pluginfile.php/553227/mod_resource/content/0/Levitt_1971_SCALA.pdf",
                        "use": "2-down/1-up staircase; 4AFC lowers the guess rate to 25%",
                    }
                ]
            ),
        )
    )
    for module in NEW_MODULES:
        protocol = PROTOCOLS[module]
        op.execute(
            INSERT.bindparams(
                key=protocol.key,
                version=protocol.version,
                definition=json.dumps(protocol.definition()),
                refs=json.dumps(protocol.evidence),
            )
        )


def downgrade() -> None:
    for module in NEW_MODULES:
        protocol = PROTOCOLS[module]
        op.execute(DELETE.bindparams(key=protocol.key, version=protocol.version))
    op.execute(DELETE.bindparams(key=PROTOCOL_KEY, version=PROTOCOL_VERSION))
    _module_constraint(ALL_MODULE_VALUES[: -len(NEW_MODULES)])
