"""Seed the Lighthouse Schools demo dataset (idempotent).

Usage:
    python manage.py seed_demo

Creates:
- 4 demo logins (password: password123):
    admin@lighthouse.ng   (Admin)
    teacher@lighthouse.ng (Teacher)
    parent@lighthouse.ng  (Parent)
    student@lighthouse.ng (Student)
- 3 classes: JSS 1A, JSS 2A, SS1A
- Subjects + class-subject assignments for the demo teacher (Maths, Basic Science)
- 10 students including Folake Balogun (JSS 2A, linked to student@lighthouse.ng)
- 1 FeeItem: Tuition Fee NGN 125,000, Term 1, 2025/2026, JSS 2A
"""
from datetime import date
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.classes.models import ClassSubjectAssignment, SchoolClass, Subject
from apps.fees.models import FeeItem
from apps.students.models import Student
from apps.teachers.models import Teacher
from apps.users.models import Parent, School, User

DEMO_PASSWORD = "password123"

CLASSES = [
    {"name": "JSS 1A", "level": "JSS 1", "arm": "A", "capacity": 40},
    {"name": "JSS 2A", "level": "JSS 2", "arm": "A", "capacity": 40},
    {"name": "SS1A", "level": "SS 1", "arm": "A", "capacity": 40},
]

SUBJECTS = [
    {"name": "Mathematics", "code": "MTH101"},
    {"name": "English Language", "code": "ENG101"},
    {"name": "Basic Science", "code": "BSC101"},
    {"name": "Physics", "code": "PHY101"},
    {"name": "Chemistry", "code": "CHM101"},
]

STUDENTS = [
    # JSS 2A (4 students - includes demo student account + Folake Balogun)
    {
        "admission_no": "LHS-2025-0001",
        "first_name": "Folake",
        "last_name": "Balogun",
        "class_name": "JSS 2A",
        "gender": "Female",
        "date_of_birth": date(2012, 5, 14),
        "parent": True,
        "student_user": True,
    },
    {
        "admission_no": "LHS-2025-0002",
        "first_name": "Chidi",
        "last_name": "Okeke",
        "class_name": "JSS 2A",
        "gender": "Male",
        "date_of_birth": date(2012, 2, 3),
    },
    {
        "admission_no": "LHS-2025-0003",
        "first_name": "Aisha",
        "last_name": "Bello",
        "class_name": "JSS 2A",
        "gender": "Female",
        "date_of_birth": date(2012, 8, 21),
    },
    {
        "admission_no": "LHS-2025-0004",
        "first_name": "Tobi",
        "last_name": "Adeyemi",
        "class_name": "JSS 2A",
        "gender": "Male",
        "date_of_birth": date(2012, 11, 9),
    },
    # JSS 1A (3 students - includes Ayomide Balogun, sibling of Folake)
    {
        "admission_no": "LHS-2025-0005",
        "first_name": "Ayomide",
        "last_name": "Balogun",
        "class_name": "JSS 1A",
        "gender": "Male",
        "date_of_birth": date(2013, 4, 27),
        "parent": True,
    },
    {
        "admission_no": "LHS-2025-0006",
        "first_name": "Ngozi",
        "last_name": "Eze",
        "class_name": "JSS 1A",
        "gender": "Female",
        "date_of_birth": date(2013, 7, 12),
    },
    {
        "admission_no": "LHS-2025-0007",
        "first_name": "Samuel",
        "last_name": "Johnson",
        "class_name": "JSS 1A",
        "gender": "Male",
        "date_of_birth": date(2013, 1, 30),
    },
    # SS1A (3 students)
    {
        "admission_no": "LHS-2025-0008",
        "first_name": "Zainab",
        "last_name": "Yusuf",
        "class_name": "SS1A",
        "gender": "Female",
        "date_of_birth": date(2010, 9, 18),
    },
    {
        "admission_no": "LHS-2025-0009",
        "first_name": "David",
        "last_name": "Okafor",
        "class_name": "SS1A",
        "gender": "Male",
        "date_of_birth": date(2010, 3, 6),
    },
    {
        "admission_no": "LHS-2025-0010",
        "first_name": "Grace",
        "last_name": "Adebayo",
        "class_name": "SS1A",
        "gender": "Female",
        "date_of_birth": date(2010, 12, 1),
    },
]


class Command(BaseCommand):
    help = "Seed demo data for Lighthouse Schools (idempotent)."

    def _upsert_user(
        self, *, email, role, first_name, last_name, phone="", is_staff=False,
        is_superuser=False, school=None,
    ):
        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            user = User(email=email.lower(), role=role, first_name=first_name, last_name=last_name)
        else:
            user.role = role
            user.first_name = first_name
            user.last_name = last_name
        user.phone = phone
        user.is_active = True
        user.is_staff = is_staff
        user.is_superuser = is_superuser
        user.status = User.STATUS_ACTIVE
        if school is not None:
            user.school = school
        user.set_password(DEMO_PASSWORD)
        user.save()
        return user

    @transaction.atomic
    def handle(self, *args, **options):
        # 0. Default school --------------------------------------------------
        school, _created = School.objects.update_or_create(
            name="Lighthouse Schools — Victoria Island",
            defaults={
                "location": "Victoria Island, Lagos",
                "status": School.STATUS_ACTIVE,
            },
        )

        # 1. Demo logins -----------------------------------------------------
        admin_user = self._upsert_user(
            email="admin@lighthouse.ng",
            role="admin",
            first_name="Adaeze",
            last_name="Nwosu",
            phone="+2348010000001",
            is_staff=True,
            is_superuser=True,
            school=school,
        )
        teacher_user = self._upsert_user(
            email="teacher@lighthouse.ng",
            role="teacher",
            first_name="Ngozi",
            last_name="Okafor",
            phone="+2348010000002",
            school=school,
        )
        parent_user = self._upsert_user(
            email="parent@lighthouse.ng",
            role="parent",
            first_name="Tunde",
            last_name="Balogun",
            phone="+2348012345678",
            school=school,
        )
        student_user = self._upsert_user(
            email="student@lighthouse.ng",
            role="student",
            first_name="Folake",
            last_name="Balogun",
            phone="+2348010000004",
            school=school,
        )

        # 2. Classes ---------------------------------------------------------
        classes: dict[str, SchoolClass] = {}
        for payload in CLASSES:
            school_class, _created = SchoolClass.objects.update_or_create(
                name=payload["name"],
                defaults={
                    "level": payload["level"],
                    "arm": payload["arm"],
                    "capacity": payload["capacity"],
                },
            )
            classes[school_class.name] = school_class

        # 3. Subjects --------------------------------------------------------
        subjects: dict[str, Subject] = {}
        for payload in SUBJECTS:
            subject, _created = Subject.objects.update_or_create(
                code=payload["code"],
                defaults={"name": payload["name"]},
            )
            subjects[subject.name] = subject

        # 4. Teacher profile -------------------------------------------------
        teacher, _created = Teacher.objects.update_or_create(
            user=teacher_user,
            defaults={
                "employee_id": "TCH-001",
                "salary": Decimal("480000.00"),
                "is_class_teacher": True,
            },
        )
        teacher.subjects.set([subjects["Mathematics"], subjects["Basic Science"]])

        # JSS 2A class teacher; assignments for JSS 2A + JSS 1A Maths so the
        # teacher has a clear, bounded set of own classes (SS1A is out of scope).
        jss2a = classes["JSS 2A"]
        jss1a = classes["JSS 1A"]
        jss2a.class_teacher = teacher
        jss2a.save(update_fields=["class_teacher"])

        assignments = [
            (jss2a, subjects["Mathematics"]),
            (jss2a, subjects["Basic Science"]),
            (jss1a, subjects["Mathematics"]),
        ]
        for school_class, subject in assignments:
            ClassSubjectAssignment.objects.get_or_create(
                school_class=school_class, subject=subject, teacher=teacher
            )

        # 5. Parent profile --------------------------------------------------
        parent, _created = Parent.objects.update_or_create(
            user=parent_user,
            defaults={"phone": "+2348012345678", "occupation": "Civil Engineer"},
        )

        # 6. Students (10, including Folake Balogun in JSS 2A) --------------
        for payload in STUDENTS:
            student, _created = Student.objects.update_or_create(
                admission_no=payload["admission_no"],
                defaults={
                    "first_name": payload["first_name"],
                    "last_name": payload["last_name"],
                    "school_class": classes[payload["class_name"]],
                    "gender": payload["gender"],
                    "date_of_birth": payload["date_of_birth"],
                    "status": "active",
                    "parent": parent if payload.get("parent") else None,
                    "user": student_user if payload.get("student_user") else None,
                },
            )
            if payload.get("student_user"):
                # Keep the student portal user's profile in sync with the record.
                student_user.first_name = student.first_name
                student_user.last_name = student.last_name
                student_user.save(update_fields=["first_name", "last_name"])

        # 7. Fee item: Tuition Fee NGN 125,000, Term 1 ------------------------
        fee_item, _created = FeeItem.objects.update_or_create(
            name="Tuition Fee",
            school_class=jss2a,
            term="Term 1",
            session="2025/2026",
            defaults={"amount": Decimal("125000.00")},
        )

        self.stdout.write(self.style.SUCCESS("Demo data seeded successfully."))
        self.stdout.write(f"  Admin:   admin@lighthouse.ng / {DEMO_PASSWORD}")
        self.stdout.write(f"  Teacher: teacher@lighthouse.ng / {DEMO_PASSWORD}")
        self.stdout.write(f"  Parent:  parent@lighthouse.ng / {DEMO_PASSWORD}")
        self.stdout.write(f"  Student: student@lighthouse.ng / {DEMO_PASSWORD}")
        self.stdout.write(
            f"  Classes: {', '.join(classes)} | Students: {Student.objects.count()} | "
            f"FeeItem: {fee_item.name} NGN {fee_item.amount} ({fee_item.term})"
        )
        self.stdout.write(f"  Admin account id: {admin_user.id} | Teacher id: {teacher.id}")
