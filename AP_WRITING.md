# AP Chinese Unit 2 Email Response — Summer Plan
The activity uses the supplied prompt image (web-compressed) and original instructions. No countdown or timed auto-submission. Leaving the page attempts immediate submission; browser events and network connectivity cannot guarantee this. Submitted rows are immutable through the student API. The teacher can view responses using the existing access key. 
## Activate on existing Cloudflare
1. In the existing D1 database run backend/ap-writing-migration.sql. It only creates a new table; existing rosters are preserved.
2. Replace the existing Worker code with backend/src/index.mjs and deploy. Retain the DB binding and existing secrets.
3. Sign out and sign in again as AP-01 to obtain the updated session token. Verify typed input, blocked paste, manual submit, read-only response after reload/sign-in, and tab switch with another test account. Check teacher view at courses/ap-unit2-email-summer-plan-teacher.html.
No PINs or writing submissions are stored in GitHub. Only student API credentials authorized by the Worker can view a student's submitted response. The public static exercise prompt is not confidential.
