"""Read selectors for students + student profile tabs (overview/attendance/results/fees)."""
from decimal import Decimal

from django.db.models import Avg, Count, DecimalField, IntegerField, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce

from apps.attendance.models import Attendance
from apps.classes.selectors import get_teacher_class_ids, get_teacher_profile
from apps.fees.models import Invoice
from apps.grades.models import Grade
from apps.grades.utils import grade_for_total
from apps.users.models import Parent

from .models import Student


def _attendance_count(status: str):
    """Subquery: number of attendance records of `status` for a student."""
    return Coalesce(
        Subquery(
            Attendance.objects.filter(student_id=OuterRef("pk"), status=status)
            .values("student_id")
            .annotate(n=Count("id"))
            .values("n")
        ),
        Value(0),
        output_field=IntegerField(),
    )


def _average_score():
    """Subquery: mean total across a student's published/locked grades."""
    return Coalesce(
        Subquery(
            Grade.objects.filter(student_id=OuterRef("pk"), status__in=["published", "locked"])
            .values("student_id")
            .annotate(avg=Avg("total"))
            .values("avg")
        ),
        Value(Decimal("0.00")),
        output_field=DecimalField(max_digits=5, decimal_places=2),
    )


def _base_students_queryset():
    return (
        Student.objects.select_related("user", "school_class", "parent__user")
        .annotate(
            fee_billed=Coalesce(
                Sum("invoices__total"),
                Value(Decimal("0.00")),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
            fee_paid=Coalesce(
                Sum("invoices__amount_paid"),
                Value(Decimal("0.00")),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
            present_days=_attendance_count("Present"),
            absent_days=_attendance_count("Absent"),
            late_days=_attendance_count("Late"),
            excused_days=_attendance_count("Excused"),
            average_score=_average_score(),
        )
        .order_by("id")
    )


def get_students_queryset(
    user,
    *,
    search: str | None = None,
    class_id: int | None = None,
    status: str | None = None,
    parent_id: int | None = None,
):
    """Role-scoped student list.

    Admin: all. Teacher: only own classes. Parent: only linked children.
    Student: only self.
    """
    qs = _base_students_queryset()
    role = getattr(user, "role", None)

    if role == "admin":
        pass
    elif role == "teacher":
        teacher = get_teacher_profile(user)
        if teacher is None:
            return qs.none()
        qs = qs.filter(school_class_id__in=get_teacher_class_ids(teacher))
    elif role == "parent":
        parent = Parent.objects.filter(user=user).first()
        if parent is None:
            return qs.none()
        qs = qs.filter(parent=parent)
    elif role == "student":
        qs = qs.filter(user=user)
    else:
        qs = qs.none()

    if search:
        qs = qs.filter(
            Q(first_name__icontains=search)
            | Q(last_name__icontains=search)
            | Q(admission_no__icontains=search)
        )
    if class_id:
        qs = qs.filter(school_class_id=class_id)
    if status:
        qs = qs.filter(status=status)
    if parent_id and role == "admin":
        qs = qs.filter(parent_id=parent_id)
    return qs


def get_student_by_id(student_id: int) -> Student | None:
    return _base_students_queryset().filter(pk=student_id).first()


def get_student_for_user(user, student_id: int) -> Student | None:
    return get_students_queryset(user).filter(pk=student_id).first()


def get_invoices_for_student(student: Student):
    return Invoice.objects.filter(student=student).select_related("fee_item").order_by("-created_at")


def _attendance_tab(student: Student) -> dict:
    records = list(
        Attendance.objects.filter(student=student)
        .select_related("subject", "marked_by")
        .order_by("-date", "-id")
    )
    counts = {"Present": 0, "Absent": 0, "Late": 0, "Excused": 0}
    for record in records:
        if record.status in counts:
            counts[record.status] += 1
    total = len(records)
    attended = counts["Present"] + counts["Late"]
    rate = round((attended / total) * 100, 1) if total else 0.0
    return {
        "total": total,
        "present": counts["Present"],
        "absent": counts["Absent"],
        "late": counts["Late"],
        "excused": counts["Excused"],
        "attendance_rate": rate,
        "records": [
            {
                "id": record.id,
                "date": record.date.isoformat(),
                "status": record.status,
                "subject": record.subject.name if record.subject_id and record.subject else None,
                "marked_by": record.marked_by.full_name,
            }
            for record in records[:30]
        ],
    }


def _class_average_position(student: Student, term: str, session: str, include_unpublished: bool):
    """Compute (position, class_size) from each student's average in the class."""
    if not student.school_class_id:
        return None, 0
    qs = Grade.objects.filter(
        student__school_class_id=student.school_class_id, term=term, session=session
    )
    if not include_unpublished:
        qs = qs.filter(status__in=["published", "locked"])
    rows = list(qs.values("student_id").annotate(avg=Avg("total")))
    if not rows:
        return None, 0
    rows.sort(key=lambda row: (-float(row["avg"] or 0), row["student_id"]))
    position = None
    previous_avg = None
    rank = 0
    for index, row in enumerate(rows, start=1):
        avg_value = round(float(row["avg"] or 0), 2)
        if avg_value != previous_avg:
            rank = index
            previous_avg = avg_value
        if row["student_id"] == student.id:
            position = rank
    return position, len(rows)


def _results_tab(student: Student, *, include_unpublished: bool) -> dict:
    qs = Grade.objects.filter(student=student).select_related("subject", "teacher__user")
    if not include_unpublished:
        qs = qs.filter(status__in=["published", "locked"])
    grades = list(qs.order_by("subject__name", "id"))

    subjects = [
        {
            "id": grade.id,
            "subject_id": grade.subject_id,
            "subject": grade.subject.name,
            "subject_code": grade.subject.code,
            "teacher": grade.teacher.user.full_name,
            "term": grade.term,
            "session": grade.session,
            "term_label": grade.term_label,
            "ca1": grade.ca1,
            "ca2": grade.ca2,
            "exam": grade.exam,
            "total": grade.total,
            "grade": grade.grade,
            "position": grade.position,
            "status": grade.status,
        }
        for grade in grades
    ]

    average = None
    overall_grade = None
    position = None
    class_size = 0
    term = session = None
    if grades:
        avg = sum(float(g.total) for g in grades) / len(grades)
        average = round(avg, 1)
        overall_grade = grade_for_total(average)
        latest = grades[0]
        term, session = latest.term, latest.session
        position, class_size = _class_average_position(
            student, term, session, include_unpublished
        )

    return {
        "average": average,
        "grade": overall_grade,
        "position": position,
        "class_size": class_size,
        "term": term,
        "session": session,
        "subjects": subjects,
    }


def _fees_tab(student: Student) -> dict:
    invoices = list(get_invoices_for_student(student))
    total_billed = sum((inv.total for inv in invoices), Decimal("0.00"))
    total_paid = sum((inv.amount_paid for inv in invoices), Decimal("0.00"))
    balance = max(total_billed - total_paid, Decimal("0.00"))

    if not invoices:
        status = "pending"
    elif balance <= 0:
        status = "paid"
    elif any(inv.status == "overdue" for inv in invoices):
        status = "overdue"
    elif total_paid > 0:
        status = "partial"
    else:
        status = "pending"

    return {
        "total_billed": total_billed,
        "total_paid": total_paid,
        "balance": balance,
        "status": status,
        "invoices": [
            {
                "id": inv.id,
                "fee_item_id": inv.fee_item_id,
                "fee_item": inv.fee_item.name,
                "term": inv.term,
                "session": inv.session,
                "total": inv.total,
                "amount": inv.total,
                "amount_paid": inv.amount_paid,
                "balance": inv.balance,
                "status": inv.status,
                "due_date": inv.due_date.isoformat(),
                "created_at": inv.created_at.isoformat(),
            }
            for inv in invoices
        ],
    }


def build_student_tabs(student: Student, *, include_unpublished: bool) -> dict:
    """Assemble the 4 profile tabs: Overview, Attendance, Results, Fees."""
    parent = student.parent
    overview = {
        "id": student.id,
        "admission_no": student.admission_no,
        "first_name": student.first_name,
        "last_name": student.last_name,
        "full_name": student.full_name,
        "class_id": student.school_class_id,
        "class_name": student.school_class.name if student.school_class else None,
        "parent_id": student.parent_id,
        "parent_name": parent.user.full_name if parent else None,
        "parent_phone": (parent.phone or parent.user.phone) if parent else None,
        "parent_email": parent.user.email if parent else None,
        "status": student.status,
        "active": student.active,
        "date_of_birth": student.date_of_birth.isoformat() if student.date_of_birth else None,
        "gender": student.gender or None,
        "medical_notes": student.medical_notes,
        "created_at": student.created_at.isoformat(),
    }
    return {
        "overview": overview,
        "attendance": _attendance_tab(student),
        "results": _results_tab(student, include_unpublished=include_unpublished),
        "fees": _fees_tab(student),
    }
