# Lighthouse Schools — Data Model (Django Models)

**Backend:** Django 6 + DRF + PostgreSQL 16.  
**Pattern:** Qudra §5 — Views = HTTP only, Serializers = validate/shape, Services = writes, Selectors = reads.

---

## 1. Users & Roles (Custom User model)

```python
class User(AbstractBaseUser, PermissionsMixin):
    ROLE_CHOICES = [
        ("admin", "Admin"),
        ("teacher", "Teacher"),
        ("student", "Student"),
        ("parent", "Parent"),
    ]
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["role", "first_name", "last_name"]
```

- Every endpoint checks role: admin, teacher, student, parent.
- Salary privacy: `Teacher.salary` is NEVER exposed in teacher list serializer; only the teacher themself can view their own salary on their profile.

---

## 2. Teacher

```python
class Teacher(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, limit_choices_to={"role": "teacher"})
    employee_id = models.CharField(max_length=20, unique=True)
    salary = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)  # PRIVATE
    subject = models.ForeignKey("Subject", on_delete=models.SET_NULL, null=True, blank=True)
    is_class_teacher = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
```

- Salary masked by default; reveal toggle on profile.
- Never returned in `/api/v1/teachers/` list.

---

## 3. Student

```python
class Student(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, limit_choices_to={"role": "student"})
    admission_number = models.CharField(max_length=20, unique=True)
    current_class = models.ForeignKey("SchoolClass", on_delete=models.SET_NULL, null=True, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

---

## 4. Parent

```python
class Parent(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, limit_choices_to={"role": "parent"})
    occupation = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

class ParentStudentLink(models.Model):
    parent = models.ForeignKey(Parent, on_delete=models.CASCADE)
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    relationship = models.CharField(max_length=50)  # e.g. "Father", "Mother", "Guardian"
    class Meta:
        unique_together = ("parent", "student")
```

- Parent Dashboard child switcher uses `ParentStudentLink`.

---

## 5. School Class & Subject

```python
class SchoolClass(models.Model):
    name = models.CharField(max_length=20)  # e.g. "JSS 2A", "SS 1B"
    level = models.CharField(max_length=20)  # e.g. "JSS 2", "SS 1"
    arm = models.CharField(max_length=5)     # e.g. "A", "B"
    class_teacher = models.ForeignKey(Teacher, on_delete=models.SET_NULL, null=True, blank=True, related_name="classes_taught")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("level", "arm")

class Subject(models.Model):
    name = models.CharField(max_length=100)  # e.g. "Mathematics", "English"
    code = models.CharField(max_length=20, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

```python
class ClassSubjectAssignment(models.Model):
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    teacher = models.ForeignKey(Teacher, on_delete=models.CASCADE)
    class Meta:
        unique_together = ("school_class", "subject", "teacher")
```

- Admin "Create Class / Assign Teacher" + class-subject assignment matrix.

---

## 6. Timetable

```python
class TimetableEntry(models.Model):
    DAY_CHOICES = [(i, d) for i, d in enumerate(["Mon","Tue","Wed","Thu","Fri"])]
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    teacher = models.ForeignKey(Teacher, on_delete=models.CASCADE)
    day = models.IntegerField(choices=DAY_CHOICES)
    period = models.IntegerField()  # 1..8
    start_time = models.TimeField()
    end_time = models.TimeField()
    term = models.CharField(max_length=20)
    session = models.CharField(max_length=20)

    class Meta:
        unique_together = ("school_class", "day", "period", "term", "session")
        # Conflict detection: teacher double-booked same day+period
```

- Timetable Builder conflict warning (Amber) when a teacher is double-booked (same day + period).

---

## 7. Attendance

```python
class Attendance(models.Model):
    STATUS_CHOICES = [
        ("present", "Present"),
        ("absent", "Absent"),
        ("late", "Late"),
        ("excused", "Excused"),
    ]
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    teacher = models.ForeignKey(Teacher, on_delete=models.CASCADE)
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE)
    date = models.DateField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("student", "date")
        # statuses ONLY: Present | Absent | Late | Excused
```

- Teacher submits per class per day; one-tap status chips (≥44px touch targets).

---

## 8. Grades

```python
class Grade(models.Model):
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("submitted", "Submitted"),
        ("published", "Published"),
        ("locked", "Locked"),
    ]
    GRADE_CHOICES = [
        ("A", "A"), ("B", "B"), ("C", "C"), ("D", "D"), ("E", "E"), ("F", "F"),
    ]
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    teacher = models.ForeignKey(Teacher, on_delete=models.CASCADE)
    term = models.CharField(max_length=20)
    session = models.CharField(max_length=20)

    ca1 = models.DecimalField(max_digits=5, decimal_places=2, default=0)   # max 20
    ca2 = models.DecimalField(max_digits=5, decimal_places=2, default=0)   # max 20
    exam = models.DecimalField(max_digits=5, decimal_places=2, default=0)  # max 60
    total = models.DecimalField(max_digits=5, decimal_places=2, default=0) # max 100
    grade = models.CharField(max_length=2, choices=GRADE_CHOICES, blank=True)
    position = models.PositiveIntegerField(null=True, blank=True)

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="draft")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("student", "subject", "term", "session")
```

- Grade math (backend, in Services): `CA1(20) + CA2(20) + Exam(60) = Total(100)` → Grade (A–F) → Position.
- Lifecycle: draft → submitted → published → locked. Once locked, teacher cannot edit.
- Admin `Publish & Lock Results` sets status = locked and enables Generate PDF Report Cards.

---

## 9. Fees / Invoices / Payments

```python
class FeeItem(models.Model):
    name = models.CharField(max_length=100)  # e.g. "Tuition Fee", "Development Levy"
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    term = models.CharField(max_length=20)
    session = models.CharField(max_length=20)
    school_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

class Invoice(models.Model):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("partial", "Partial"),
        ("paid", "Paid"),
        ("overdue", "Overdue"),
    ]
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    fee_item = models.ForeignKey(FeeItem, on_delete=models.CASCADE)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    amount_paid = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    due_date = models.DateField()
    term = models.CharField(max_length=20)
    session = models.CharField(max_length=20)
    created_at = models.DateTimeField(auto_now_add=True)

class Payment(models.Model):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="payments")
    reference = models.CharField(max_length=100, unique=True)  # UNIQUE - Paystack reference
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20)  # "success", "failed", etc.
    paid_at = models.DateTimeField(null=True, blank=True)
    receipt_url = models.URLField(blank=True)  # store key/URL only, never file in DB
    created_at = models.DateTimeField(auto_now_add=True)
```

- `payments.reference` UNIQUE.
- Never mark payment paid before Paystack webhook verification.
- Download PDF Receipt (stored as URL, not in DB).

---

## 10. Announcements

```python
class Announcement(models.Model):
    AUDIENCE_CHOICES = [
        ("whole_school", "Whole School"),
        ("parents_only", "Parents Only"),
        ("specific_class", "Specific Class"),
    ]
    title = models.CharField(max_length=200)
    body = models.TextField()
    audience = models.CharField(max_length=20, choices=AUDIENCE_CHOICES)
    target_class = models.ForeignKey(SchoolClass, on_delete=models.CASCADE, null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)  # admin or teacher
    created_at = models.DateTimeField(auto_now_add=True)
```

- Audience Selector updates recipient count dynamically.
