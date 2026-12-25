"""Bootstrap a fresh Lighthouse Schools deployment (idempotent).

Creates ONLY the master/administrative records a school needs to operate:
- one default school
- one admin (superuser) account, the single entry point
- a standard curriculum subject catalog (master data, not demo data)

Teachers, students, parents, classes, fees and results are all created by the
admin through the UI (invitations, approvals and enrollment) — never seeded.

Usage:
    python manage.py bootstrap

Environment (all optional):
    BOOTSTRAP_ADMIN_EMAIL     default: admin@lighthouse.ng
    BOOTSTRAP_ADMIN_PASSWORD  default: Admin@12345
    BOOTSTRAP_ADMIN_NAME      default: School Admin
    BOOTSTRAP_SCHOOL_NAME     default: Lighthouse Schools
    BOOTSTRAP_SCHOOL_LOCATION default: Lagos, Nigeria
"""
import os

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.classes.models import Subject
from apps.users.models import School, User

DEFAULT_SUBJECTS = [
    ("Mathematics", "MTH101"),
    ("English Language", "ENG101"),
    ("Basic Science", "BSC101"),
    ("Physics", "PHY101"),
    ("Chemistry", "CHM101"),
    ("Biology", "BIO101"),
    ("Economics", "ECO101"),
    ("Geography", "GEO101"),
    ("History", "HIS101"),
    ("Civic Education", "CIV101"),
    ("Computer Studies", "CSC101"),
    ("Business Studies", "BUS101"),
]


class Command(BaseCommand):
    help = "Bootstrap admin + default school + curriculum subject catalog (idempotent)."

    @transaction.atomic
    def handle(self, *args, **options):
        school_name = os.getenv("BOOTSTRAP_SCHOOL_NAME", "Lighthouse Schools").strip()
        school_location = os.getenv("BOOTSTRAP_SCHOOL_LOCATION", "Lagos, Nigeria").strip()
        school, _ = School.objects.update_or_create(
            name=school_name,
            defaults={"location": school_location, "status": School.STATUS_ACTIVE},
        )

        admin_email = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "admin@lighthouse.ng").strip().lower()
        admin_password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "Admin@12345")
        admin_name = os.getenv("BOOTSTRAP_ADMIN_NAME", "School Admin").strip()
        parts = admin_name.split(None, 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""

        admin = User.objects.filter(email__iexact=admin_email).first()
        if admin is None:
            admin = User(
                email=admin_email,
                role="admin",
                first_name=first_name,
                last_name=last_name,
                status=User.STATUS_ACTIVE,
                is_active=True,
                is_staff=True,
                is_superuser=True,
                school=school,
            )
            admin.set_password(admin_password)
            admin.save()
            created = True
        else:
            admin.role = "admin"
            admin.first_name = first_name or admin.first_name
            admin.last_name = last_name or admin.last_name
            admin.status = User.STATUS_ACTIVE
            admin.is_active = True
            admin.is_staff = True
            admin.is_superuser = True
            if admin.school_id is None:
                admin.school = school
            admin.save()
            created = False

        for name, code in DEFAULT_SUBJECTS:
            Subject.objects.get_or_create(code=code, defaults={"name": name})

        self.stdout.write(self.style.SUCCESS("Bootstrap complete."))
        self.stdout.write(f"  School : {school.name} ({school.location})")
        self.stdout.write(f"  Admin  : {admin_email}" + (" (created)" if created else " (already exists)"))
        self.stdout.write(f"  Subjects: {Subject.objects.count()} catalog entries")
        self.stdout.write(
            "  Next: sign in as the admin and create classes, invite teachers, "
            "approve enrollments and generate invoices from the UI."
        )
