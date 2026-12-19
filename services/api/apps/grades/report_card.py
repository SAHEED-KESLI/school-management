"""Generate a minimal, valid PDF report card using ReportLab."""
import re
from pathlib import Path

from django.conf import settings
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from apps.classes.selectors import get_teacher_profile
from apps.students.models import Student

from .models import Grade
from .utils import grade_for_total, normalize_term_session

LOCKED_OR_PUBLISHED = (Grade.STATUS_PUBLISHED, Grade.STATUS_LOCKED)


def _safe(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]+", "_", value.strip()) or "student"


def build_report_card_pdf(student: Student, term: str, session: str = "") -> dict:
    """Render a report card PDF for a student and return metadata + media URL."""
    term, session = normalize_term_session(term, session)
    grades = list(
        Grade.objects.filter(student=student, term=term, status__in=LOCKED_OR_PUBLISHED)
        .select_related("subject")
        .order_by("subject__name", "id")
    )
    if session:
        grades = [g for g in grades if g.session.lower() == session.lower()] or grades
        # Prefer exact session matches when they exist.
        exact = [g for g in grades if g.session.lower() == session.lower()]
        if exact:
            grades = exact

    average = round(sum(float(g.total) for g in grades) / len(grades), 1) if grades else 0.0
    overall_grade = grade_for_total(average) if grades else "-"

    folder = Path(settings.MEDIA_ROOT) / "report_cards"
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"report_card_{student.id}_{_safe(term)}_{_safe(session or 'all')}.pdf"
    file_path = folder / filename

    pdf = canvas.Canvas(str(file_path), pagesize=A4)
    width, height = A4
    pdf.setTitle(f"Report Card - {student.full_name}")
    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(48, height - 64, "LIGHTHOUSE SCHOOLS")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(48, height - 80, "Term Report Card")

    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(48, height - 112, f"Student: {student.full_name}")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(48, height - 128, f"Admission No: {student.admission_no}")
    pdf.drawString(48, height - 144, f"Class: {student.school_class.name if student.school_class else '-'}")
    pdf.drawString(48, height - 160, f"Term: {session + ' ' if session else ''}{term}")

    y = height - 196
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(48, y, "Subject")
    pdf.drawString(250, y, "CA1")
    pdf.drawString(310, y, "CA2")
    pdf.drawString(370, y, "Exam")
    pdf.drawString(440, y, "Total")
    pdf.drawString(500, y, "Grade")
    pdf.setFont("Helvetica", 10)
    y -= 18
    for grade in grades:
        if y < 120:
            pdf.showPage()
            y = height - 64
        pdf.drawString(48, y, grade.subject.name[:34])
        pdf.drawString(250, y, f"{float(grade.ca1):.0f}")
        pdf.drawString(310, y, f"{float(grade.ca2):.0f}")
        pdf.drawString(370, y, f"{float(grade.exam):.0f}")
        pdf.drawString(440, y, f"{float(grade.total):.1f}")
        pdf.drawString(500, y, grade.grade)
        y -= 16

    y -= 16
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(48, y, f"Overall Average: {average}%   Grade: {overall_grade}")
    pdf.drawString(48, y - 18, "CA1(20) + CA2(20) + Exam(60) = Total(100) -> Grade A-F")
    pdf.showPage()
    pdf.save()

    media_url = f"{settings.MEDIA_URL}report_cards/{filename}"
    return {
        "student_id": student.id,
        "full_name": student.full_name,
        "term": term,
        "session": session,
        "average": average,
        "grade": overall_grade,
        "subjects_count": len(grades),
        "file_path": str(file_path),
        "report_card_url": media_url,
    }
