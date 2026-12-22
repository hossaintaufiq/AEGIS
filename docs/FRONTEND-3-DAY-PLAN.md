# Frontend completion: 3-day plan

Goal: turn the finished frontend into something an investor can open from a link, on any device, and trust.

The screens, tests and docs already exist. These three days are about **shipping, hardening and polishing**, not new features. Backend planning starts after Day 3.

## Starting point (verified)

- All client and admin screens built. 45 Vitest tests and 19 Playwright tests pass. axe audit clean in both themes.
- Eight branches pushed, no pull requests merged, `main` is still the first README commit.
- Not done: deployed URL, small-screen pass, screen-reader pass, thin data on the five light tenants, state audit, demo video.

## Open decisions (defaults are used if you do not change them)

| # | Question | Default |
| --- | --- | --- |
| 1 | Hosting | Vercel, link unlisted, optional password |
| 2 | How investors view it | Laptop in a meeting **and** a link opened alone, so mobile matters |
| 3 | Priority if time runs short | Deploy and mobile first, polish second |
| 4 | Extra pages (pricing, ROI calculator, landing) | None. Each costs about a day |
| 5 | Branding | Keep the current placeholder logo and palette |

## Rules for all three days

- One branch per task group, a detailed commit, push after each. Branch names `polish/<topic>`.
- Stage specific paths only. **Never** `git add docs` wholesale: the PDFs and the pitch deck in `docs/` stay untracked.
- Commit with `git -c user.name=AEGIS -c user.email=noreply@example.com commit` and end the message with the Co-Authored-By line.
- Before every push run `npm run check` in `frontend/`. Before the end of each day run `npm run build && npm run test:e2e`.
- Tick `docs/SCREENS.md` and note decisions in `docs/DECISIONS.md` as you go.
- PRs cannot be opened until `gh auth login` is done. Otherwise use the compare URL `https://github.com/hossaintaufiq/AEGIS/compare/<branch>`.

---

## Day 1: Make it shareable

**Outcome:** a public (or unlisted) URL, `main` up to date, nothing broken in the deployed build.

### 1.1 Merge the branch stack into `main` (about 45 min)
Merge in this order, each into `main` after the previous:
1. `docs/client-integration-onboarding`
2. `feat/multi-tenant-frontend`
3. `feat/simulation-engine`
4. `feat/client-investigation-screens`
5. `feat/client-governance-screens`
6. `feat/admin-portal`
7. `feat/demo-experience`
8. `feat/quality-and-docs`
9. `docs/investor-readme`
10. `docs/frontend-3-day-plan`

- [ ] After the last merge: fresh clone, `cd frontend && npm install && npm run check` passes.
- [ ] Tag `v0.1-demo`.

### 1.2 Deploy (about 2 hours)
- [ ] Create the Vercel project with root directory `frontend`, framework Next.js.
- [ ] Confirm the build uses no network at runtime (fonts are bundled via `geist`).
- [ ] Add `metadata` (title, description) and an Open Graph image, plus a favicon, in `src/app/layout.tsx`.
- [ ] Optional password: Vercel password protection, or a simple middleware gate.
- [ ] Run Playwright against the deployed URL: set `baseURL` through an env var in `playwright.config.ts` and skip `webServer` when it is set.
- [ ] Add the live link to the top of `README.md`.

### 1.3 Fix what the deployed build shows (about 1 hour)
- [ ] Hard refresh on deep links such as `/t/nodibazar/incidents/INC-NB-1028`.
- [ ] Clear storage, reload, confirm a clean first run.
- [ ] Check the browser console on 10 key screens. Target: zero errors.

### 1.4 Done when
- [ ] Link opens on a phone and a laptop.
- [ ] `main` contains everything. Tests pass on the deployed URL.

---

## Day 2: Responsive and states

**Outcome:** every screen works at 1440, 1024, 768 and 390 px, and no screen ever shows a blank or broken state.

### 2.1 Responsive pass (about 4 hours)
Use Chrome DevTools device mode. For each width, visit the screens in the order below and fix as you go.

| Priority | Screens |
| --- | --- |
| 1 | Login, overview, incident list, incident detail, approvals |
| 2 | Simulation lab, policies, audit log, assets, agents |
| 3 | Everything under `/admin`, settings, team, reports |

Known risk areas:
- [ ] Wide tables: horizontal scroll with a sticky first column, or a card layout below 768 px.
- [ ] React Flow graphs (assets, agents): sensible default zoom, touch pan, and a list fallback on phones.
- [ ] Dialogs and the command palette: full width on 390 px, no clipped buttons.
- [ ] Top bar: the demo label, search, notifications and account menu must not overlap.
- [ ] Charts: legend wraps, tooltips stay on screen.
- [ ] Mobile drawer: focus is trapped, Esc closes, focus returns to the menu button.

Add one Playwright spec `e2e/responsive.spec.ts`: for each of 3 viewports, open 8 key pages and assert no horizontal page overflow (`document.documentElement.scrollWidth <= innerWidth`).

### 2.2 States audit (about 2 hours)
For each list or data screen, confirm **loading, empty, error, and no-permission** all look intentional.
- [ ] Force empty with the `onboarding` client (Brightfen) and the `trial` client.
- [ ] Force an error by throwing from a service in a local test run, check the retry panel appears.
- [ ] Log in as Auditor and Analyst and open every page: each shows an explanation or hides the control.
- [ ] Suspended client: sign-in message is clear, admin detail page shows the right actions.

### 2.3 Light-tenant richness (about 2 hours)
The five light clients should look believable, not empty. In `src/data/profiles.ts` and `generate.ts`:
- [ ] Trial: 3 to 5 incidents, two integrations, a "convert to paid" panel.
- [ ] Onboarding: checklist half done, one integration waiting, "next step" card on the overview.
- [ ] Degraded: one failing integration with an error message and last-seen time.
- [ ] Overdue: a visible billing notice in the client portal, and the overdue invoice in admin billing.
- [ ] Suspended: reason shown to staff, sign-in blocked with a friendly message.
- [ ] Update `tests/data.test.ts` if counts change. Keep data deterministic, no random calls.

### 2.4 Done when
- [ ] Responsive spec passes at 3 viewports.
- [ ] Every client in the admin list opens without an empty-looking page.

---

## Day 3: Investor polish

**Outcome:** the tour is smooth, the copy is clear, accessibility is checked by a person, and there is a video.

### 3.1 Screen-reader pass (about 2 hours)
Use NVDA (free) with Chrome on Windows. Walk these five flows and note anything confusing:
1. Login with SSO
2. Open an incident and read the narrative
3. Approve an action (dialog, result announcement)
4. Turn on the kill switch
5. Start a support session

- [ ] Fix missing labels, wrong heading order, silent updates (add `aria-live` where needed), focus lost after dialogs.
- [ ] Record results in `docs/ACCESSIBILITY.md`: what was tested, with which tools, what was fixed, what remains. Keep it honest.

### 3.2 Copy edit (about 1.5 hours)
- [ ] Read every screen aloud. Replace jargon, shorten long sentences, make buttons verbs.
- [ ] Check every empty state says what to do next.
- [ ] Check tooltips and the posture score explanation read well to a non-expert.

### 3.3 Guided tour upgrade (about 2 hours)
Edit `src/features/demo/guided-demo.tsx`.
- [ ] Spotlight: dim the page and outline the element each step talks about (add `data-tour="..."` attributes).
- [ ] Add a final step offering **Reset demo** and **Explore freely**.
- [ ] Make Back and Next keyboard operable, and announce the step to screen readers.
- [ ] Extend `e2e/flows.spec.ts` to run the whole tour.

### 3.4 Table polish (about 1 hour, cut if short on time)
- [ ] Column sort indicators on incident, event and audit tables.
- [ ] CSV export wherever a table has none (incidents, vulnerabilities).

### 3.5 Video and release (about 1.5 hours)
- [ ] Record a 3-minute walkthrough that follows the presenter script in `docs/DEVELOPMENT.md`. Add the link to `README.md`.
- [ ] Regenerate screenshots: `npx playwright test e2e/screenshots.spec.ts`.
- [ ] Full verification: `npm run check`, `npm run build`, `npm run test:e2e`, plus the deployed smoke test.
- [ ] Update `docs/PLAN.md`, `docs/SCREENS.md`, `docs/DECISIONS.md`.
- [ ] Tag `v0.2-investor-demo`. Write the final report: what was verified, what is still open.

### 3.6 Done when
- [ ] A person who has never seen AEGIS can run the tour alone and explain what it does.
- [ ] `docs/ACCESSIBILITY.md` exists and states limits honestly.

---

## If time runs short, cut in this order

1. Table polish (3.4)
2. Spotlight in the tour (keep the existing tour)
3. Light-tenant richness for the two least visible clients
4. Never cut: deploy, responsive priority 1 screens, states audit, the honest status line in the README

## Out of scope (starts after Day 3)

Real backend, authentication, ingestion, agent runtime. These are planned separately. The contract to build against is `docs/API_CONTRACT.md`.

## Day-by-day checklist

| Day | Must be true by evening |
| --- | --- |
| 1 | `main` merged, tagged, live URL works, smoke test passes |
| 2 | Responsive spec green, states audit done, light clients look real |
| 3 | NVDA pass logged, tour upgraded, video recorded, `v0.2-investor-demo` tagged |
