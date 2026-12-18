# Lighthouse Schools — Data Model

Django 6 / PostgreSQL 16. One app per bounded context. Conventions:

- `unique=True` → single-column `UNIQUE`; `Meta.constraints` → composite `UNIQUE`.
- `Meta.indexes` → non-unique indexes for the read paths in `API_CONTRACT.md`.
- Files are never stored in the DB — report-card/receipt PDFs store an object-storage `key` and are fetched via signed URLs.
- Money uses `DecimalField(max_digits=10, decimal_places=2)`.

---

## 1. users — `User` (custom auth) + `Parent`

```python
class Role(models.TextChoices):
    ADMIN = "admin", "Admin"
    TEACHER = "teacher", "Teacher"
    STUDENT = "student", "Student"
    PARENT = "parent", "Parent"


class User(AbstractUser):
    email = models.EmailField(unique=True)            # login identifier
    role = models.CharField(max_length=10, choices=Role.choices)
    phone = models.CharField(max_length=20, blank=True, default="")
    email_verified = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "role"]

    class Meta:
        indexes = [models.Index(fields=["role"])]


class Parent(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="parent_profile")
    children = models.ManyToManyField("students.Student", related_name="guardians", blank=True)
    address = models.CharField(max_length=255, blank=True, default="")

    class Meta:
        indexes = [models.Index(fields=["user"])]
```

- `email` is the unique login; `role` is single-valued (one role per user).
- `Parent.children` is the parent ↔ student link (many-to-many through the default table). Child scoping for parent endpoints derives from this relationship.

---

## 2. students — `Student`

```python
class Student(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="student_profile")
    admission_number = models.CharField(max_length=20, unique=True)  # immutable, e.g. LHS/2025/0218
    first_name = models.CharField(max_length=60)
    last_name = models.CharField(max_length=60)
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=10, choices=Gender.choices)
    current_class = models.ForeignKey(
        "classes.SchoolClass", on_delete=models.PROTECT, null=True, blank=True,
        related_name="students",
    )
    medical_notes = models.CharField(max_length=255, blank=True, default="")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["last_name", "first_name"]),
            models.Index(fields=["current_class"]),
        ]
```

- `admission_number` is globally unique and immutable (FR-2.3).
- `medical_notes` captured in Enroll Step 2.

---

## 3. teachers — `Teacher` (private salary)

```python
class Teacher(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="teacher_profile")
    staff_number = models.CharField(max_length=20, unique=True)
    # PRIVATE: never exposed in serializers except to admin or the owner (NFR-2 / FR-3.3).
    salary = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    date_hired = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        indexes = [models.Index(fields=["staff_number"])]
```

- `salary` is a private field: **not** returned by any serializer for `teacher/student/parent`; only the admin-scoped serializer and the teacher's own profile (masked by default with reveal toggle) may read it.

---

## 4. classes — `SchoolClass`, `Subject`, `ClassSubject`, `Enrollment`

```python
class SchoolClass(models.Model):
    name = models.CharField(max_length=60)           # e.g. "JSS 2A"
    level = models.CharField(max_length=20)          # e.g. "JSS 2"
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
    name = models.CharField(max_length=60, unique=True)   # Mathematics, English, Basic Science…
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

- `uniq_class_subject_year` = one teacher per subject per class per year (the grading authority for FR-5.5).
- `uniq_student_year` = one class per student per year (FR-2.3).

---

## 5. attendance — `Attendance` (exactly 4 statuses)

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

- `status` is limited by `choices` to exactly **Present / Absent / Late / Excused** (FR-4.2).
- `uniq_attendance_student_date` = one record per student per day (FR-4.5).

---

## 6. grades — `Grade` (state lifecycle) + `ReportCard`

```python
class GradeState(models.TextChoices):
    DRAFT = "draft", "Draft"                # teacher still editing
    SUBMITTED = "submitted", "Submitted"    # teacher submitted for approval
    PUBLISHED = "published", "Published"    # admin approved / visible to parents
    LOCKED = "locked", "Locked"             # term published & locked — no edits


class Grade(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="grades")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE)
    term = models.CharField(max_length=20)            # "Term 1"
    academic_year = models.CharField(max_length=10)   # "2026/2027"
    # CA1 (20) + CA2 (20) + Exam (60) = Total (100) -> Grade (A-F) -> Position
    ca1_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)   # max 20
    ca2_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)   # max 20
    exam_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)  # max 60
    total = models.DecimalField(max_digits=5, decimal_places=2, editable=False)  # computed
    grade_letter = models.CharField(max_length=3, editable=False)                # computed
    position = models.PositiveIntegerField(null=True, blank=True)
    state = models.CharField(max_length=10, choices=GradeState.choices, default=GradeState.DRAFT)
    approved_by = models.ForeignKey(User, on_delete=models.PROTECT, null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["student", "subject", "term", "academic_year"],
                name="uniq_grade",
            ),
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

- `state` transitions `draft → submitted → published → locked` (FR-5.4, FR-6.2). `published`/`locked` are read-only to teachers.
- `total` and `grade_letter` computed by the service on save (CA1 + CA2 + Exam; thresholds A≥80, B≥70, C≥60, D≥50, else F).
- `uniq_grade` = one result per student/subject/term.
- `uniq_report_card` = regeneration **updates** `pdf_key` (no duplicate files).

---

## 7. payments — `FeeItem`, `Invoice`, `InvoiceItem`, `Payment`

```python
class FeeItem(models.Model):
    name = models.CharField(max_length=100)            # Tuition, Science Lab & ICT Levy, Exam & Stationery
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, null=True, blank=True)
    term = models.CharField(max_length=20)
    academic_year = models.CharField(max_length=10)
    is_optional = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["name", "term", "academic_year", "school_class"],
                name="uniq_fee_item",
            ),
        ]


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
    reference = models.CharField(max_length=100, unique=True)   # Paystack reference, e.g. PSK-LHS-994821
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    channel = models.CharField(max_length=20, blank=True, default="")   # Card / Transfer / USSD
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

- **`reference` is `unique=True`** — the Paystack transaction reference and the idempotency key for the webhook (NFR-4): a replayed webhook cannot double-credit.
- `status` moves to `success` **only** in the signature-verified webhook service; `verified_at`/`paid_at` are set there. `receipt_key` stores the receipt PDF's object-storage key.
- Invoice status is derived by the service from successful payments, never from the client.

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

- `uniq_slot_class_time` prevents double-booking a class at the same time. **Teacher double-booking** (FR-9.2) is rejected in the service layer (a teacher can't be in two classes at once) since it can't be expressed as a single `UNIQUE` constraint.

---

## 9. announcements & notifications

```python
class Announcement(models.Model):
    class Audience(models.TextChoices):
        ALL = "all", "Whole school"
        PARENTS = "parents", "All parents"
        CLASS = "class", "Specific class"

    title = models.CharField(max_length=200)
    body = models.TextField()
    author = models.ForeignKey(User, on_delete=models.PROTECT)
    audience = models.CharField(max_length=10, choices=Audience.choices)
    target_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, null=True, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    delivered_count = models.PositiveIntegerField(default=0)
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
| Users, students, parents, teachers, classes, subjects, attendance, grades, invoices, payments, timetable, announcements | PostgreSQL | Single source of truth; transactions + constraints. |
| Dashboard aggregates, hot class lists, attendance cache | Redis | Bounded-TTL cache to meet the 2s dashboard target (NFR-1). |
| Report-card & receipt PDFs | S3-compatible object storage | "Never store files in DB"; DB stores only the `key`. |
| Email/SMS dispatch | Celery queue (Redis broker) | Non-blocking delivery of announcements and receipts. |
