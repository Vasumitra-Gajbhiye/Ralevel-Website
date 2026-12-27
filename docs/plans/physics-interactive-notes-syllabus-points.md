# Physics 9702 AS syllabus points self-check

Transcription check for Phase 2a (`apps/website/src/lib/course/editions/physics-9702-2025-2027.ts`).

## Source and version used

- Official syllabus PDF: `https://www.cambridgeinternational.org/Images/664565-2025-2027-syllabus.pdf` (**Version 2, published October 2026**, 68 PDF pages).
- Update notice PDF: `https://www.cambridgeinternational.org/Images/766563-2025-2027-syllabus-update.pdf` (read first). It confirms Version 2 (October 2026) is the latest version and that the only change from Version 1 (September 2022) is an updated weblink on page 63.
- Subject page: `https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-international-as-and-a-level-physics-9702/` (links to the same 2025–2027 syllabus, update notice, and the separate 2028–2030 syllabus).
- Note on Version 1 changes (page 67 of the syllabus): outcomes `3.3.3` and `7.5.2` carry black vertical change bars in the AS section (along with A2 outcomes `15.3.4` and `25.3.1`).
- Copyright: PDFs were read in temporary scratch space outside the repository and never saved or committed. All summaries are paraphrased in our own words.

## Review status used

Existing topic `2.1` was left untouched (`source-checked` by the team earlier).

All 31 newly transcribed AS topics use a new `aiTranscribed(page, note?)` helper in `physics-9702-2025-2027.ts` returning:

- `status: "unverified"`
- `note: "Transcribed by AI from 2025–2027 syllabus Version 2 (October 2026), printed page <N>; not yet checked by a person. Summaries are paraphrased."` (with an extra note on `3.3` and `7.5` flagging the Version 1 update bars on `3.3.3` and `7.5.2`).

Using `status: "unverified"` avoids modifying `Review` in `types.ts` and prevents the admin map UI from displaying AI output as `Source-checked, awaiting reviewer`. Nothing is marked `approved`, and no reviewer was invented.

A2 topics (chapters 12–25, 44 topics) remain untouched with `points: []` and `pointsReview: notTranscribed`.

## Topic-by-topic verification (AS chapters 1–11)

Verified against printed pages 16–25 of `664565-2025-2027-syllabus.pdf` (PDF pages 16–25, 1:1 offset), plus visual image checks of pages 18, 21, and 25 for formulas, subscripts, arrows, and change bars.

| Topic | Title | Printed page | Outcomes in syllabus | Written | Match |
| --- | --- | ---: | ---: | ---: | --- |
| 1.1 | Physical quantities | 16 | 2 | 2 | Yes |
| 1.2 | SI units | 16 | 4 | 4 | Yes |
| 1.3 | Errors and uncertainties | 16 | 3 | 3 | Yes |
| 1.4 | Scalars and vectors | 16 | 3 | 3 | Yes |
| 2.1 | Equations of motion | 17 | 9 | 9 | Yes (existing, untouched) |
| 3.1 | Momentum and Newton’s laws of motion | 17 | 6 | 6 | Yes |
| 3.2 | Non-uniform motion | 18 | 3 | 3 | Yes |
| 3.3 | Linear momentum and its conservation | 18 | 4 | 4 | Yes |
| 4.1 | Turning effects of forces | 18 | 4 | 4 | Yes |
| 4.2 | Equilibrium of forces | 18 | 3 | 3 | Yes |
| 4.3 | Density and pressure | 19 | 6 | 6 | Yes |
| 5.1 | Energy conservation | 19 | 7 | 7 | Yes |
| 5.2 | Gravitational potential energy and kinetic energy | 19 | 4 | 4 | Yes |
| 6.1 | Stress and strain | 20 | 6 | 6 | Yes |
| 6.2 | Elastic and plastic behaviour | 20 | 4 | 4 | Yes |
| 7.1 | Progressive waves | 20 | 7 | 7 | Yes |
| 7.2 | Transverse and longitudinal waves | 21 | 2 | 2 | Yes |
| 7.3 | Doppler effect for sound waves | 21 | 2 | 2 | Yes |
| 7.4 | Electromagnetic spectrum | 21 | 3 | 3 | Yes |
| 7.5 | Polarisation | 21 | 2 | 2 | Yes |
| 8.1 | Stationary waves | 22 | 4 | 4 | Yes |
| 8.2 | Diffraction | 22 | 2 | 2 | Yes |
| 8.3 | Interference | 22 | 4 | 4 | Yes |
| 8.4 | The diffraction grating | 22 | 2 | 2 | Yes |
| 9.1 | Electric current | 23 | 4 | 4 | Yes |
| 9.2 | Potential difference and power | 23 | 3 | 3 | Yes |
| 9.3 | Resistance and resistivity | 23 | 8 | 8 | Yes |
| 10.1 | Practical circuits | 24 | 5 | 5 | Yes |
| 10.2 | Kirchhoff’s laws | 24 | 7 | 7 | Yes |
| 10.3 | Potential dividers | 24 | 4 | 4 | Yes |
| 11.1 | Atoms, nuclei and radiation | 25 | 12 | 12 | Yes |
| 11.2 | Fundamental particles | 25 | 6 | 6 | Yes |
| **Total** | **32 AS topics (chapters 1–11)** | **16–25** | **145** | **145** | **0 mismatches** |

All 11 AS chapter titles and all 32 AS topic titles in `physics-9702-2025-2027.ts` match printed pages 16–25 exactly.

## Disagreements with the syllabus file

None found for AS chapters 1–11 (chapter titles, topic IDs, topic titles, and order all match Version 2 printed pages 16–25). A2 chapters 12–25 were not checked against the PDF in this task.

## Places checked carefully / minor uncertainties for human review

- **7.3.2 (Doppler formula symbols)**: `pdftotext` rendered the observed-frequency subscript as Greek omicron (`fο`) and separated `f s` with a space. Checked visually on PDF page 21: it is italic `f_o = f_s v / (v ± v_s)`. Written in plain Unicode as `fₒ = fₛv / (v ± vₛ)`. A human reviewer should verify that `ₒ`, `ₛ`, `ₚ`, `ₖ` render crisply in all UI fonts used on admin/student pages.
- **11.1.5 (nuclide notation)**: PDF page 25 shows stacked `A` over `Z` before `X`. Because plain text cannot render stacked subscripts/superscripts cleanly, the summary describes it in words (`nucleon number A superscript, proton number Z subscript before symbol X`).
- **11.1.11 (decay equation arrow)**: `pdftotext` extracted `"` in place of the right arrow `→`. Checked visually on PDF page 25: the example is ²³⁸₉₂U → ²³⁴₉₀Th + ⁴₂α. Written with Unicode superscripts/subscripts and `→`; worth checking font rendering.
- **5.2.3, 5.2.4, 6.2.4 (stacked fractions)**: `pdftotext -layout` put the `1` of `1/2` on the previous line; verified against context and standard formulas (`½mv²`, `½Fx = ½kx²`).
- **3.3.3 and 7.5.2 (Version 1 update bars)**: Verified visually on PDF pages 18 and 21. In `7.5.2`, the syllabus specifies Malus’s law (`I = I₀ cos²θ`) for a *plane-polarised* EM wave through one or more filters and explicitly excludes unpolarised wave calculations; kept in the summary.
- **2.1 (untouched existing points)**: Outcome `2.1.8` in the syllabus specifies "using a falling object", whereas the existing summary in `physics-9702-2025-2027.ts` omits "using a falling object"; outcome `2.1.6` mentions deriving "from the definitions of velocity and acceleration", omitted in the existing summary. Left untouched as instructed.
- **1.2.1, 6.1.2, 6.2.1, 7.1.2, 11.2.1 (term lists)**: Fixed lists of required physical terms, units, or quark flavours necessarily overlap in wording with the syllabus.
- **10.1.1, 10.1.2**: Both reference "section 6 of the syllabus" (Circuit symbols, printed pages 61–62). Kept verbatim as a pointer so readers know which symbol list applies.
- **Review status design**: `aiTranscribed` uses `status: "unverified"` rather than `status: "source-checked"` so AI transcription is never mistaken for human team verification. A human checker should promote these to `source-checked` (or `approved` with name and reference) after reviewing.
- **Syllabus PDF `page_count`**: `read_file` reports 68 pages (last numbered page is 67, plus back cover page 68). `pdftotext` appends a trailing form-feed producing 69 split segments (the last empty).
