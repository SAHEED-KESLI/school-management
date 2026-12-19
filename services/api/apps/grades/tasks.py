"""Celery tasks for grades: generate_report_card_pdf."""
import logging

from celery import shared_task

from apps.students.models import Student

from .report_card import build_report_card_pdf

logger = logging.getLogger(__name__)


@shared_task(name="grades.generate_report_card_pdf")
def generate_report_card_pdf(student_id: int, term: str, session: str = "") -> dict:
    """Generate a student's report card PDF and return its URL."""
    student = (
        Student.objects.select_related("school_class").filter(pk=student_id).first()
    )
    if student is None:
        logger.warning("generate_report_card_pdf: student %s not found", student_id)
        return {"error": "Student not found.", "student_id": student_id}
    result = build_report_card_pdf(student, term, session)
    logger.info(
        "generate_report_card_pdf: generated %s for student %s",
        result["report_card_url"],
        student_id,
    )
    return result
