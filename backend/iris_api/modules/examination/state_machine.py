from iris_api.core.errors import DomainError

EXAM_STATES = (
    "CREATED",
    "CONSENTED",
    "CALIBRATING",
    "READY",
    "TESTING_RIGHT_EYE",
    "TESTING_LEFT_EYE",
    "VALIDATING",
    "COMPLETED",
    "RECALIBRATION_REQUIRED",
    "INCONCLUSIVE",
    "CANCELLED",
)

ALLOWED_TRANSITIONS: dict[str, frozenset[str]] = {
    "CREATED": frozenset({"CONSENTED", "CANCELLED"}),
    "CONSENTED": frozenset({"CALIBRATING", "CANCELLED"}),
    "CALIBRATING": frozenset({"READY", "RECALIBRATION_REQUIRED", "INCONCLUSIVE", "CANCELLED"}),
    "READY": frozenset({"CALIBRATING", "TESTING_RIGHT_EYE", "CANCELLED"}),
    "TESTING_RIGHT_EYE": frozenset(
        {"TESTING_LEFT_EYE", "VALIDATING", "RECALIBRATION_REQUIRED", "INCONCLUSIVE", "CANCELLED"}
    ),
    "TESTING_LEFT_EYE": frozenset(
        {"VALIDATING", "RECALIBRATION_REQUIRED", "INCONCLUSIVE", "CANCELLED"}
    ),
    "VALIDATING": frozenset({"COMPLETED", "RECALIBRATION_REQUIRED", "INCONCLUSIVE", "CANCELLED"}),
    "RECALIBRATION_REQUIRED": frozenset({"CALIBRATING", "CANCELLED"}),
    "INCONCLUSIVE": frozenset(),
    "COMPLETED": frozenset(),
    "CANCELLED": frozenset(),
}


def transition(session, target: str) -> None:
    current = session.status
    if target not in ALLOWED_TRANSITIONS.get(current, frozenset()):
        raise DomainError(
            "INVALID_EXAMINATION_TRANSITION",
            f"The examination cannot move from {current} to {target}.",
            409,
        )
    session.status = target
