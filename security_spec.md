# Security Specification: Jurnal 7 Kebiasaan Anak Indonesia Hebat

## 1. Data Invariants
1. **Identity Ownership**: A `StudentProfile` document at `/students/{studentId}` MUST satisfy `studentId == request.auth.uid` and `data.uid == request.auth.uid`. A student can never read, list, create, update, or delete another student's profile.
2. **Journal Entry Ownership & Parent Existence**: Every `JournalEntry` at `/journal_entries/{entryId}` MUST have `data.studentUid == request.auth.uid` on create/update, and the corresponding `/students/{request.auth.uid}` profile MUST exist on create.
3. **Immutable Ownership & Temporal Integrity**: `uid` / `studentUid` and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Verified Authentication**: All read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
5. **Admin Privilege Isolation**: Only the bootstrapped admin (`anasfauzi00@admin.smp.belajar.id` with `email_verified == true`) or UIDs present in `/admins/{uid}` may read/list all students, registered accounts, and journal entries. Students cannot write to `/admins` or `/registered_students`.
6. **Strict Schema & Bounds**: Every string field has strict `.size()` upper bounds, enums (`islam` | `non_islam`), and `keys().hasAll(...) && keys().hasOnly(...)` prevents shadow fields.
7. **Admin-Registered Student Gate**: Creating a new `/students/{studentId}` profile in Cloud Firestore requires either `isAdmin()` or an email matching a document in `/registered_students/email_<normalized_email>`. Students may only `get` their own `/registered_students` entry by verified email key, never `list` other students' registration records.
8. **Credential-Keyed Cross-Device Student Lookup**: `/student_credentials/{credId}` uses a salted SHA-256 document ID (`cred_<sha256(username:pin)>`), stores zero `pinHash` or `email` PII, allows `get` only on an exact active `credId`, forbids non-admin `list`, and restricts all writes to `isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: `request.auth == null` creating `/journal_entries/test_2026-12-01` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: `request.auth.token.email == 'anasfauzi00@admin.smp.belajar.id'` with `email_verified: false` reading `/students` -> `PERMISSION_DENIED`.
3. **Cross-Student Profile Creation**: Signed-in user `uid_A` creating `/students/uid_B` -> `PERMISSION_DENIED`.
4. **Cross-Student Journal Spoofing**: Signed-in user `uid_A` creating `/journal_entries/uid_B_2026-12-01` with `studentUid: 'uid_B'` -> `PERMISSION_DENIED`.
5. **Privilege Escalation**: Signed-in student `uid_A` writing `/admins/uid_A`, `/registered_students/email_evil`, or `/student_credentials/cred_evil` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Creating a `JournalEntry`, `RegisteredStudent`, or `StudentCredential` with extra field `isAdminApproved: true` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/students/../../../etc/passwd` or 200-char ID -> `PERMISSION_DENIED`.
8. **Resource Exhaustion (1MB String)**: Updating `membacaKegiatan` with a 5,000-char string -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a `JournalEntry`, `RegisteredStudent`, or `StudentCredential` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Owner Mutation**: Updating an existing `JournalEntry` to change `studentUid` from `uid_A` to `uid_B` -> `PERMISSION_DENIED`.
11. **PII Cross-Read**: Student `uid_A` attempting `get` on `/students/uid_B` or `/registered_students/email_other_student` -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: Student `uid_A` or unauthenticated caller listing `/journal_entries` without scoping to `studentUid == uid_A`, listing `/registered_students`, or listing `/student_credentials` -> `PERMISSION_DENIED`.
13. **Unregistered Student Cloud Signup**: Random signed-in Google user not present in `/registered_students` attempting to create `/students/{uid}` -> `PERMISSION_DENIED`.
14. **Forged / Deactivated PIN Credential Journal Write**: Attacker attempting to write `/pin_journal_entries/cred_<random>_2026-12-03` or writing for a mismatched `regId` / `studentUid` -> `PERMISSION_DENIED`.
15. **PIN Journal List Scraping**: Non-admin attempting `list` on `/pin_journal_entries` -> `PERMISSION_DENIED`.

### Added Invariant
9. **Credential-Keyed PIN Student Journal Entries**: `/pin_journal_entries/{entryId}` enforces exact document ID format `^cred_[a-f0-9]{64}_\d{4}-\d{2}-\d{2}$` (`80` chars), binds `credId == entryId[0:69]` and `tanggal == entryId[70:80]`, verifies via `get()` on create/update that `/student_credentials/{credId}` exists with `active == true` and matching `regId`/`studentUid == 'reg_' + regId`, forbids non-admin `list`, and restricts `delete` to `isAdmin()`.

