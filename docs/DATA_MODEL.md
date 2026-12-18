# School Management System — Data Model

Django 6 / PostgreSQL 16. One app per bounded context. Conventions used below:

- `unique=True` → single-column `UNIQUE` constraint.
- `Meta.constraints` → composite `UNIQUE` constraints.
- `Meta.indexes` → non-unique indexes chosen for the read paths in `API_CONTRACT.md`.
- **Files are never stored in the DB** — report cards and receipts store an object-storage `key` and are downloaded via signed URLs.
- Money uses `DecimalField(max_digits=10, decimal_places=2)`; amounts are never floats.

---

## 1. users — `User` (custom auth)

```python
from django.contrib.auth.models import AbstractUser
from django.db import models


class Role(models.TextChoices):
    ADMIN = "admin", "Admin"
    TEACHER = "teacher", "Teacher"
    STUDENT = "student", "Student"
    PARENT = "parent", "Parent"


class User(AbstractUser):
    email = models.EmailField(unique=True)          # login identifier
    role = models.CharField(max_length=10, choices=Role.choices)
    phone = models.CharField(max_length=20, blank=True, default="")
    email_verified = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "role"]

    class Meta:
        indexes = [models.Index(fields=["role"])]

    def __str__(self):
        return f"{self.get_full_name()} ({self.role})"
```

- `email` is the unique login. `role` is a single value — a user holds exactly one role (FR-1.4).
- `role` index supports role-scoped admin lists.

---

## 2. students — `Student`, `GuardianLink`

```python
class Student(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="student")
    admission_number = models.CharField(max_length=20, unique=True)  # immutable
    first_name = models.CharField(max_length=60)
    last_name = models.CharField(max_length=60)
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=10, choices=Gender.choices)
    current_class = models.ForeignKey(
        "classes.SchoolClass", on_delete=models.PROTECT, null=True, blank=True,
        related_name="students",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["last_name", "first_name"]),
            models.Index(fields=["current_class"]),
        ]


class GuardianLink(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="guardian_links")
    parent = models.ForeignKey(User, on_delete=models.CASCADE, related_name="guardian_links")
    relationship = models.CharField(max_length=40, blank=True, default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "parent"], name="uniq_guardian_link"),
        ]
```

- `admission_number` is globally unique and immutable (FR-2.2).
- `GuardianLink` is the many-to-many between students and parents; `UniqueConstraint(student, parent)` prevents duplicate links (FR-1.4). Parent scoping is derived from this table.

---

## 3. teachers — `Teacher`

```python
class Teacher(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="teacher")
    staff_number = models.CharField(max_length=20, unique=True)
    salary = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    date_hired = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        indexes = [models.Index(fields=["staff_number"])]
```

- `salary` is admin-only at the serializer/permission layer (NFR-2); it lives here but is never returned by teacher/parent/student scoped serializers.

---

## 4. classes — `SchoolClass`, `Subject`, `ClassSubject`, `Enrollment`

```python
class SchoolClass(models.Model):
    name = models.CharField(max_length=60)          # e.g. "JSS 1A"
    level = models.CharField(max_length=20)         # e.g. "JSS 1"
    class_teacher = models.ForeignKey(
        Teacher, on_delete=models.SET_NULL, null=True, blank=True, related_name="form_classes"
    )
    academic_year = models.CharField(max_length=10)  # e.g. "2026/2027"

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["name", "academic_year"], name="uniq_class_name_year"),
        ]
        indexes = [models.Index(fields=["level"])]


class Subject(models.Model):
    name = models.CharField(max_length=60, unique=True)
    code = models.CharField(max_length=10, unique=True)


class ClassSubject(models.Model):
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, related_name="class_subjects")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    teacher = models.ForeignKey(Teacher, on_delete=models.CASCADE, related_name="class_subjects")
    academic_year = models.CharField(max_length=10)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["school_class", "subject", "academic_year"],
                name="uniq_class_subject_year",
            ),
        ]
        indexes = [models.Index(fields=["teacher"])]


class Enrollment(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="enrollments")
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, related_name="enrollments")
    academic_year = models.CharField(max_length=10)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "academic_year"], name="uniq_student_year"),
        ]
        indexes = [models.Index(fields=["school_class", "academic_year"])]
```

- `uniq_class_name_year` keeps class names unique within an academic year.
- `uniq_class_subject_year` enforces one teacher per subject per class per year (the grading authority).
- `uniq_student_year` enforces **one class per student per year** (FR-2.3); promotion creates a new `Enrollment` row for the new year.

---

## 5. attendance — `Attendance`

```python
class AttendanceStatus(models.TextChoices):
    PRESENT = "present", "Present"
    ABSENT = "absent", "Absent"
    LATE = "late", "Late"
    EXCUSED = "excused", "Excused"


class Attendance(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="attendance")
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, related_name="attendance")
    date = models.DateField()
    status = models.CharField(max_length=10, choices=AttendanceStatus.choices)
    marked_by = models.ForeignKey(User, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "date"], name="uniq_attendance_student_date"),
        ]
        indexes = [
            models.Index(fields=["school_class", "date"]),
            models.Index(fields=["student", "date"]),
        ]
```

- `uniq_attendance_student_date` enforces FR-5.2 (one record per student per day).
- `(school_class, date)` powers the teacher's "mark my class" read; `(student, date)` powers parent/student history.

---

## 6. grades — `Grade`, `ReportCard`

```python
class Grade(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="grades")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE)
    term = models.CharField(max_length=20)           # e.g. "First Term"
    academic_year = models.CharField(max_length=10)
    ca_score = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    exam_score = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=6, decimal_places=2, editable=False)
    grade_letter = models.CharField(max_length=3, editable=False)
    position = models.PositiveIntegerField(null=True, blank=True)
    is_published = models.BooleanField(default=False)
    approved_by = models.ForeignKey(User, on_delete=models.PROTECT, null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "subject", "term", "academic_year"], name="uniq_grade"),
        ]
        indexes = [
            models.Index(fields=["school_class", "term", "academic_year"]),
            models.Index(fields=["subject", "term", "academic_year"]),
        ]


class ReportCard(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="report_cards")
    term = models.CharField(max_length=20)
    academic_year = models.CharField(max_length=10)
    pdf_key = models.CharField(max_length=500, blank=True, default="")  # object-storage key, not a file
    generated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "term", "academic_year"], name="uniq_report_card"),
        ]
        indexes = [models.Index(fields=["term", "academic_year"])]
```

- `uniq_grade` ensures one result per student/subject/term; the service computes `total` and `grade_letter` on save.
- `uniq_report_card` means regeneration **updates** the stored `pdf_key` (no duplicate files). `pdf_key` points at object storage — never a BLOB.

---

## 7. payments — `FeeItem`, `Invoice`, `InvoiceItem`, `Payment`

```python
class FeeItem(models.Model):
    name = models.CharField(max_length=100)          # e.g. "Tuition", "PTA Levy"
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    school_class = models.ForeignKey(
        SchoolClass, on_delete=models.CASCADE, null=True, blank=True,
        related_name="fee_items",
    )
    term = models.CharField(max_length=20)
    academic_year = models.CharField(max_length=10)
    is_optional = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["name", "term", "academic_year", "school_class"], name="uniq_fee_item"),
        ]
        indexes = [models.Index(fields=["term", "academic_year"])]


class Invoice(models.Model):
    class Status(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PARTIAL = "partial", "Partial"
        PAID = "paid", "Paid"
        OVERDUE = "overdue", "Overdue"

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="invoices")
    term = models.CharField(max_length=20)
    academic_year = models.CharField(max_length=10)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.UNPAID)
    due_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["student", "term", "academic_year"], name="uniq_invoice"),
        ]
        indexes = [models.Index(fields=["status"]), models.Index(fields=["term", "academic_year"])]


class InvoiceItem(models.Model):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="items")
    fee_item = models.ForeignKey(FeeItem, on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=10, decimal_places=2)


class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"

    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="payments")
    reference = models.CharField(max_length=100, unique=True)   # Paystack transaction reference
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    channel = models.CharField(max_length=20, blank=True, default="")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    verified_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    receipt_key = models.CharField(max_length=500, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["invoice"]),
            models.Index(fields=["status", "created_at"]),
        ]
```

- `reference` is the Paystack reference and is `unique` — the **idempotency key** for the webhook (NFR-4): a replayed webhook cannot double-credit.
- `Payment.status` transitions to `success` **only** in the webhook-verification service; `paid_at`/`verified_at` are set there. `receipt_key` stores the receipt PDF's object-storage key.
- Invoice status is derived by the service from successful payments, never set by the client.

---

## 8. timetable — `TimetableSlot`

```python
class TimetableSlot(models.Model):
    DAYS = [
        ("mon", "Monday"), ("tue", "Tuesday"), ("wed", "Wednesday"),
        ("thu", "Thursday"), ("fri", "Friday"),
    ]

    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, related_name="timetable")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    teacher = models.ForeignKey(Teacher, on_delete=models.CASCADE, related_name="timetable")
    day = models.CharField(max_length=3, choices=DAYS)
    start_time = models.TimeField()
    end_time = models.TimeField()
    term = models.CharField(max_length=20)
    academic_year = models.CharField(max_length=10)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["school_class", "day", "start_time", "term", "academic_year"],
                name="uniq_slot_class_time",
            ),
        ]
        indexes = [
            models.Index(fields=["teacher", "day"]),
            models.Index(fields=["school_class", "day"]),
        ]
```

- `uniq_slot_class_time` prevents double-booking a class at the same time. Teacher double-booking (FR-9.2) is rejected in the service layer (a teacher cannot be in two classes at once) since it can't be expressed as a single `UNIQUE` constraint.

---

## 9. announcements & notifications

```python
class Announcement(models.Model):
    class Audience(models.TextChoices):
        ALL = "all", "Whole school"
        CLASS = "class", "Specific class"
        PARENTS = "parents", "All parents"

    title = models.CharField(max_length=200)
    body = models.TextField()
    author = models.ForeignKey(User, on_delete=models.PROTECT)
    audience = models.CharField(max_length=10, choices=Audience.choices)
    target_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, null=True, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["audience", "published_at"])]


class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=200)
    body = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["user", "is_read"])]
```

---

## 10. DB vs Cache vs Storage

| Data | Store | Reason |
| --- | --- | --- |
| Users, students, teachers, classes, attendance, grades, invoices, payments | PostgreSQL | Single source of truth; transactions + constraints. |
| Dashboard aggregates, hot class lists, attendance cache | Redis | Bounded TTL cache to meet the 2s dashboard target (NFR-1). |
| Report-card & receipt PDFs | S3-compatible object storage | "Never store files in DB"; DB stores only the `key`. |
| Emails/SMS delivery | Celery queue (Redis broker) | Non-blocking dispatch of announcements and receipts. |
