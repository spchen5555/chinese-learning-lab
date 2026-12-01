# Student accounts and class progress

Status: implementation prepared on `student-accounts-progress`. Supabase project `prymzlvgppwjkpvthitg` is active; its schema and public client key are configured. Database isolation and approval tests passed in production inside a rolled-back transaction, and the security advisor reported no issues. Email settings, the owner’s teacher identity, and end-to-end browser verification remain before merge. The existing live GitHub Pages site remains unchanged.

## Included

- Dedicated login/sign-up pages: `accounts/chinese1.html`, `accounts/chinese2.html`, `accounts/chinese3h.html`, `accounts/chinese4h.html`, `accounts/ap.html`.
- Email address as the login, passwords, email confirmation, password recovery, and log out. Passwords are handled by Supabase Auth, never stored in this repository or displayed to the teacher.
- Student dashboard with all five class enrollments and teacher approval.
- Teacher dashboard restricted by server-managed class permissions, with approval controls, saved responses, response counts, and last-save time.
- Cloud persistence for the existing Chinese 1 Unit 2 listening activity. Counts mean nonempty responses, not correctness, grades, time spent, or verified mastery. Other classes have no trackable activities yet.
- Database access rules enforce student ownership and teacher class assignments. No public table writes; guarded functions own enrollment approval, identity, completion counts, and timestamps.
- Failed saves stay visibly unsaved with Retry saving, online retry, and an unload warning. Unsaved changes are not guaranteed to survive closing the browser. Answers are not kept in browser-local caches; sessions last within the tab session.

## Activation

1. Created the dedicated Chinese Learning Lab project in the connected account’s Free organization, US East (North Virginia).
2. Applied and verified `supabase/migrations/20261201235141_student_accounts_progress.sql`; the local filename is aligned to the server-returned migration version. `supabase/schema.sql` is the same schema used by the local isolation tests. Do not reapply this migration to the configured project.
3. Enable email/password authentication, email confirmation, and a minimum password length of 12. Configure an email sender that permits delivery to enrolled students, and test confirmation/recovery delivery before launch. Keep anonymous authentication disabled. Set the Site URL and permitted redirects to the exact GitHub Pages login pages under `https://spchen5555.github.io/chinese-learning-lab/accounts/`.
4. Put only the project URL and **publishable** API key into `assets/js/account-config.js`. Never put a secret/service-role key in GitHub, page scripts, or browser storage. Keep `private` out of the exposed Data API schemas.
5. Ask the owner which email is the teacher account. Have that person create and verify the account. Assign its verified `auth.users.id` to the five class rows in `teacher_classes` through an administrator connection. Never infer permissions from signup metadata or let the student app edit teacher assignments.
6. Run database advisors. Verify student A cannot read student B's answers, students cannot self-approve or add teacher roles, a teacher sees only assigned classes, and anonymous requests are denied. Local PGlite tests and a rolled-back production test passed these checks. Repeat them after access-policy changes.
7. Test signup, confirmation, login, password reset, teacher approval, saved work on another device, failure/retry, and teacher review in the configured production service. Then merge/publish to GitHub Pages.

Existing local answers stay on their original devices under the old site keys. They are not automatically imported into authenticated accounts, because the old name-based records do not prove account ownership.

## Verification

Run `npm ci` then `npm test` from this directory. No build step is required for the website. The browser uses the pinned, locally bundled Supabase client in `assets/vendor/`; its source version and integrity are recorded in the lockfile. Never upload `node_modules`.
