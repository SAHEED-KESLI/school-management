"""Grade math helpers: CA1(20) + CA2(20) + Exam(60) = Total(100) -> Grade (A-F)."""
from decimal import Decimal

# Scale aligned with the approved frontend grade scale.
GRADE_BANDS = [
    (Decimal("70"), "A"),
    (Decimal("60"), "B"),
    (Decimal("50"), "C"),
    (Decimal("40"), "D"),
    (Decimal("30"), "E"),
    (Decimal("0"), "F"),
]

CA1_MAX = Decimal("20")
CA2_MAX = Decimal("20")
EXAM_MAX = Decimal("60")
TOTAL_MAX = Decimal("100")


def calculate_total(ca1, ca2, exam) -> Decimal:
    return (Decimal(ca1 or 0) + Decimal(ca2 or 0) + Decimal(exam or 0)).quantize(Decimal("0.01"))


def grade_for_total(total) -> str:
    total = Decimal(total or 0)
    for threshold, letter in GRADE_BANDS:
        if total >= threshold:
            return letter
    return "F"


def normalize_term_session(term: str | None, session: str | None = None) -> tuple[str, str]:
    """Accept `term="2025/2026 Term 1"` or `term="Term 1", session="2025/2026"`.

    Returns (term, session) e.g. ("Term 1", "2025/2026").
    """
    term = (term or "").strip()
    session = (session or "").strip()
    if " Term " in term:
        prefix, suffix = term.rsplit(" Term ", 1)
        term = f"Term {suffix.strip()}"
        session = session or prefix.strip()
    return term, session
