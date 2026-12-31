# AP Chinese roster activation

The AP pages use the existing Chinese 4 Honors Cloudflare Worker and D1 database. The existing teacher access key and PIN secret are reused. Do not rotate either secret or recreate the database. Existing 4H clients remain supported: requests without a course parameter default to 4H. AP requests carry course AP, and rosters are filtered by course.

## Activate AP

1. In the existing D1 database named chinese4h-roster, run the SQL in backend/ap-roster-migration.sql (Cloudflare D1 Console or Wrangler). It is safe to rerun. Do not delete or reset existing rows.
2. Deploy backend/src/index.mjs to the existing chinese4h-roster Worker using its existing D1 binding DB and existing secrets. The checked-in wrangler.toml still contains a placeholder database ID; use the actual existing database ID if deploying via Wrangler.
3. Open https://spchen5555.github.io/chinese-learning-lab/courses/ap-roster.html with the existing teacher access key. Assign a six-digit PIN and enable each AP-01 through AP-20 slot as needed. Students use their assigned PIN on the AP login page and may change it using their current PIN.
4. Verify both rosters show only their own 20 slots and check that an enabled AP test account can sign in, select all six units and sign out.

Before the Worker and migration are deployed, AP login cannot succeed. No student PINs are stored in GitHub. Like the original 4H workflow, the static course pages use sessionStorage navigation gating; the public static learning materials are not access-controlled by a server.
