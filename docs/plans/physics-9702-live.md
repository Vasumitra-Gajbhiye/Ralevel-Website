# Physics 9702 on the live site

Topic 2.1 opened to students in December 2026. Students get only what is
approved in the staff pages. Our drafts are never shown on the live site.

## Take it down

- **One section or question:** Admin → Courses → open it → **Hide from
  students**. The site forgets its own copies at once. A copy held between the
  site and the reader (Cloudflare) can last about five minutes more. A hidden
  question is never marked, from the moment it is hidden.
- **Changed by a script instead:** a script can't tell the site to forget, so
  allow about five minutes, or press **Refresh student pages now** at the foot
  of the course review page.
- **The whole course:** set `PHYSICS_9702_PILOT=off` on the website and restart
  it. The older notes come back as soon as it has restarted, plus the same five
  minutes for copies held by Cloudflare. Nothing saved is lost.

## What is switched on

- The course, its lesson pages, revision notes, practice and saved progress.
- “Report an issue”. Reports hold no name or account. The database makes the
  collection for them when the first one arrives.
- Admin → Courses, for anyone with that page. Owners and admins can approve,
  unless Page access says otherwise.

Never on the live site: the test clock, the rehearsal check and the AI drafting
address. Paid drafting also stays off, because no budget is set.

## Put a topic live

`pnpm pilot:release` reads the database, says what is missing and whether every
waiting section and question would pass the checks. With `--apply` it makes
`courseitems` and `coursedraftjobs` if they aren’t there and records the
approvals under a named account. It only adds, and can be run again. Try it on
a rehearsal database first. The commands are at the top of
`apps/website/scripts/physics9702/release.ts`.

Approve first, then deploy: until the new version is live, nothing reads the
approvals.

## What an approval here means

The owner read the lesson and approved it for release. Each answer was worked
out again separately and matched. **No Physics teacher has checked it.** Two
smaller steps inside questions are still waiting for their own review, so
students don’t see them.
