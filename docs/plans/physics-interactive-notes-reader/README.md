# Reader prototypes (Phase 7)

Three self-contained HTML prototypes of one lesson reading page, for the owner to compare before changing the real reader.

Open `a.html`, `b.html` or `c.html` directly by double-clicking. There is no build step and no external script or font request. Each file works at 390 px (phone) and 1440 px (desktop), and includes a light and dark toggle matching the Desk ink tokens in `tools/figures/kit/tokens.mjs`. The real site currently renders course pages in light mode only and loads Poppins through `next/font/google`; these prototypes use a local Poppins fallback stack so they open offline.

All three use the same invented placeholder lesson text on Newton's second law (not copied from `apps/website/src/lib/course/lessons`), the same Desk ink placeholder figure, the same multiple-choice check, the same two-slider formula explorer, and the same `Done, next` green-tick interaction. In every prototype, the parts list with ticks, quick revision, practice and report a problem remain reachable.

## Prototypes

### `a.html` — Single column with collapsed contents drawer

One centred column (680 px text, 780 px breakout for figures and interactive widgets) with larger type (19 px on desktop) and a slim sticky bar at the top. The full parts list with ticks, quick revision, practice and report a problem live inside a slide-over `Contents` drawer, plus quiet text links below the title. **Trade-off:** very calm and consistent across phone and desktop, with extra room for diagrams and widgets, but students must open the drawer to see their place in the topic or jump to another part.

### `b.html` — Column with a quiet sticky progress rail

A centred 660 px column paired on desktop (1024 px and above) with a borderless 224 px sticky rail holding the topic title, a hairline progress bar, tiny tick rows for each part, and muted links to quick revision, practice and report a problem. On phones, it collapses into a compact sticky `Parts` bar opening a bottom sheet. **Trade-off:** keeps orientation and one-click navigation effortless without heavy boxes or vertical rules, but feels slightly less like a standalone essay on desktop than `a.html` or `c.html`.

### `c.html` — Full-focus mode with thin top progress line

Removes the persistent header and sidebar completely. Only a 3 px cyan reading progress line stays pinned at the top, and a light header scrolls away with the text. Text sits in a 640 px column at 19.5 px with wider 820 px breakouts for figures and widgets, while a small floating pill at the bottom keeps `Parts`, `Quick revision`, `Practice` and `Report a problem` one tap away. **Trade-off:** gives the calmest, most book-like reading feel and the most room for figures and widgets, but tucks topic navigation and secondary actions into a floating dock that takes one extra tap to open and could feel hidden during fast revision.

## What changing the real reader would touch

None of these options change lesson content, schemas or routes. Only the layout and presentation layer under `apps/website/src/components/course/` would change:

- **Option A (single column + drawer)**
  - `apps/website/src/components/course/lesson/LessonFrame.tsx` — remove the desktop `<aside>` grid column and centre the `<article>`, widening the container only for breakout blocks.
  - `apps/website/src/components/course/lesson/LessonBar.tsx` — show the trigger on desktop as well as phone, with the compact `Contents x/y` button and top progress hairline.
  - `apps/website/src/components/course/lesson/LessonRail.tsx` — add links for Quick revision, Practice and Report a problem inside the drawer sheet.
  - `apps/website/src/components/course/lesson/LessonPageView.tsx` — replace bordered `LessonLinks` pills with quiet text links and bump article typography (`18–19px`).
  - `apps/website/src/components/course/lesson/LessonBlocks.tsx` — allow `figure` and interactive blocks to break out wider than the text measure (`~48rem–50rem`).
- **Option B (column + quiet sticky rail)**
  - `apps/website/src/components/course/lesson/LessonFrame.tsx` — replace the bordered 272/296 px sidebar with a narrower borderless rail (`~220 px`) and wider gap.
  - `apps/website/src/components/course/lesson/LessonRail.tsx` — simplify row styling (smaller ticks, no filled active background, quiet links for Quick revision, Practice and Report a problem at the bottom).
  - `apps/website/src/components/course/lesson/LessonBar.tsx` — keep mobile-only, optionally switching the `Sheet` side to `bottom`.
  - `apps/website/src/components/course/lesson/LessonPageView.tsx` — remove duplicate `LessonLinks` pills under the title on desktop, increase base font size and spacing, and keep `DoneNext` and `ReportIssue` in the footer.
  - `apps/website/src/components/course/Tick.tsx` — add a smaller size variant for the quiet rail.
- **Option C (full-focus mode + thin top line)**
  - `apps/website/src/app/(others)/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/[topic]/[page]/page.tsx` (or the `(others)` layout wrapper) — opt the lesson page out of the persistent top `Navigation` bar while keeping an exit link back to the topic.
  - `apps/website/src/components/course/lesson/LessonFrame.tsx` — drop the sidebar grid, add a fixed 3 px scroll progress line, and widen the breakout wrapper for figures and widgets.
  - `apps/website/src/components/course/lesson/LessonBar.tsx` — replace the top sticky mobile bar with a floating bottom dock pill that opens `LessonRail` in a dialog/sheet on all screen sizes.
  - `apps/website/src/components/course/lesson/LessonPageView.tsx` — centre the header, `InShort` and `DoneNext` footer, and add `Quick revision`, `Practice` and `ReportIssue` links to the footer.
  - `apps/website/src/components/course/lesson/LessonBlocks.tsx` — style formula cards centred and let `figure` and interactive blocks break out to `~51rem`.
