# Erik’s Geography Adventure

## Launch

Run `start.bat` from the BrightFox folder. If an earlier server is running, use `stop.bat` first so the new API loads. Open [BrightFox locally](http://localhost:7686), sign in as Erik, choose **Erikova geografska pustolovščina** and press **Začni učenje**. The first run is a 12-question diagnostic. **Premor** saves the position after the last submitted answer. **Nadaljuj učenje** resumes it.

Open **Geography progress** on Erik’s card in the parent overview. The default test date is **18 December 2026**, four days after setup on 14 December. Change it with **Datum testa** and **Shrani datum**. The plan follows the remaining days. A late start still opens with the diagnostic. This grade 6 topic is assigned to Erik under BrightFox’s existing society subject. The local household uses automatic assignment. The public site requires deployment and parental approval.

## Coverage

All 24 photographs in the private geography folder were inspected. The 145 exercises address 36 concepts in 12 units. The bank includes 70 choices including 36 interactive targets, 40 short written responses, 7 true/false items with a correction step, 11 matching sets, 4 categorization sets, 2 diagram-labeling sets and 11 self-explanations. Of these, 47 use visuals and 33 double as two-sided cards. The ordinary topic tasks and challenge reuse bank items and are excluded from the count.

Photo numbers correspond to filenames in ascending order. The topic JSON maps each source ID to its filename, resource type and printed pages. Every question and lesson lists its sources. All diagrams are original schematics. The photos stay outside Git, the frontend build and the module’s data responses.

| Unit | Questions | Practice focus | Photo numbers |
|---|---:|---|---|
| Kako razmišlja geograf? | 9 | Definition, fieldwork, tools, questions, everyday decisions | 09, 10, 22–24 |
| Pokrajina in njene povezave | 10 | Natural and human features, interdependence, Lake Cerknica | 08–10, 22–24 |
| Od globusa do zemljevida | 10 | Globe, atlas, plan view, imagery, projection, GIS | 08, 15, 19–21 |
| Branje zemljevida | 17 | Legend, symbols, contour lines, heights, places in Slovenia | 06–08, 15, 17–19 |
| Merilo in vrste zemljevidov | 14 | Three representations, conversion, distance, map types | 04, 06, 07, 15, 17 |
| Stopinjska mreža in lega | 13 | Parallels, meridians, poles, hemispheres, grid reading | 04, 05, 15, 16, 21 |
| Celine in oceani | 17 | Continents, oceans and their positions | 03, 05, 11, 13–16 |
| Oblika in zgradba Zemlje | 10 | Shape, evidence, diameters and Earth’s layers | 02, 03, 13, 14 |
| Ozračje, vodovje in relief | 10 | Atmosphere, water, landforms and their influence | 03, 09, 13, 14, 18, 22, 23 |
| Litosferske plošče | 10 | Plate motion, causes, results, Pangea and evidence | 02, 03, 11–13 |
| Meje plošč in potresi | 9 | Plate boundaries, the Alps, earthquakes and the Ring of Fire | 02, 03, 11, 12, 14, 22 |
| Ognjeniki in izbruhi | 16 | Structure, activity, distribution, impacts and monitoring | 01, 03, 11, 12, 14 |

### Source limits

The supplied workbook covers pages 4–9, 12–21 and 24–27. The textbook covers pages 6–33. Some handwritten labels and coordinates are faint or crossed out, particularly in photos 01, 02, 04–07 and 09. The answer key follows readable printed explanations and clear corrections. Exercises use new examples and grid points.

Photos 03 and 14 introduce goals that go beyond the last supplied detailed lesson on volcanoes. The sections on water, landforms, external processes and earthquake impacts give a short review. The later teaching pages are unavailable, so their full scope and the teacher’s exact test are unconfirmed. Supplementary checks used Slovenian e-textbook explanations of [oceans](https://eucbeniki.sio.si/geo1/2522/index4.html), [drainage basins](https://eucbeniki.sio.si/geo1/2522/index1.html), [external processes](https://eucbeniki.sio.si/geo1/2500/index.html) and [relief and earthquakes](https://eucbeniki.sio.si/geo9/2603/index1.html).

## How to interpret progress

The first two study days divide units by workload. Day three includes weak areas and a mixed trial. Day four includes the full mock, corrections and a confidence round. Sessions suggest 15–25 minutes with five-minute breaks. The original set stays the same length. In practice, choose **Poskusi znova** to retry, **Pokaži pravilen odgovor** to see a solution and its map marker, or **Nadaljuj** to move on. **Preskoči za zdaj** moves past an unanswered question.

After the original set, a separate review starts automatically for missed, skipped, retried and assisted items. Each question appears once per round. An unaided correction clears it from the next round. **Ponovi še enkrat** starts another round only on request. **Zaključi vajo** ends the review immediately, even when questions remain. **Premor** preserves the current step, including feedback. For later practice, **Moje težje naloge** prioritizes the specific unresolved checked questions.

A full mock contains two automatically checked questions per unit. The short trial and diagnostic use one per unit. Each correct task earns one point, including all parts of a matching set. The optional stopwatch measures active time. Answers are committed in order. There are no hints in these tests and the server grades only after submission. As in standard BrightFox, study material and answer keys are available to the authenticated browser. Use this for practice.

Each concept starts unstudied. A miss or hint means it needs practice. A first independent success means developing. Two different correct tasks including a harder one mean good understanding. Demonstrating this across at least two days means mastery. Readiness is an estimate based on these levels, weighted equally per concept. The first-pass percentage counts only independent first answers in the numerator. Each original question counts once in the denominator, including skips. The completed count excludes skipped questions and answers revealed without an attempt. A later correction earns separate recognition and cannot change the original test score or supply another day of mastery. Cards and explanations are self-assessed against model answers and excluded from accuracy and mastery. Short answers accept listed alternatives and conservative spelling variations. No AI service is required.

The report shows approximate active time through the last save, daily accuracy, attempted versus mastered concepts, repeated mistakes, recommended joint practice and test results. Progress belongs to this module and is separate from the general Tests dashboard. Stars and earned badges persist. A printable certificate unlocks after at least one independent success per concept and a full mock score of 80% or higher.

## Implementation and checks

New backend files include the question bank in `backend/app/content/data/families/danijel/topics/2026-12-14-erik-geografija.json`, `backend/app/content/adventure.py`, `backend/app/routers/adventure.py` and `backend/tests/test_adventure.py`. New files under `frontend/src/features/geography/` include `GeographyPage.tsx`, `Dashboard.tsx`, `Parent.tsx`, `Player.tsx`, `Figures.tsx`, `engine.ts`, `geography.css` and `geography.test.tsx`.

Updated backend files are `app/content/checker.py`, `app/learning/progress.py`, `app/main.py` and `app/routers/lab.py`. Updated frontend files are `src/App.tsx`, `src/features/learning/api.ts`, `src/features/learner/LearnerHome.tsx`, `src/features/parent/OverviewPage.tsx` and `src/features/parent/GuidePage.tsx`. The review rules live in `backend/app/learning/adventure.py`. The module reuses authenticated learner scope and the existing per-learner, per-topic progress table with revision checks. No schema migration was needed.

The December 16 verification passed 102 backend tests including tenancy, 81 frontend tests, the content checker, TypeScript, Vite production build and Git whitespace checks. The project has no lint script. Browser checks used an isolated database and scratch accounts at desktop, 768 px tablet and 360 px phone widths. A 12-question session produced 11 review items. One independent correction reduced the optional next round to 10. Ending early and signing back in brought back precisely those 10 items. Checks also covered pause, reload, assisted retries, map highlights, skipping unfinished matches, parent totals and post-test review. No production deployment was performed.
