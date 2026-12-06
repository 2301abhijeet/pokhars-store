# POKHAR'S GSAP Integration Roadmap

## Safety baseline (do not modify)
- Production branch: `main`
- Verified pre-GSAP baseline commit: `baaeaaa478afe55be68b9d9742d0f0c9c5f9abcc`
- Permanent snapshot branch: `backup/pre-gsap-2026-12-06`
- Experimental branch: `feature/gsap-experiment`
- Current production deployment was verified READY before this roadmap was written.
- Never experiment directly on `main`. Do not merge to `main` until the preview passes the acceptance checklist and the owner explicitly approves.

## Current architecture notes
- Next.js 15.5.29, React 19.1.0, TypeScript.
- Homepage is a client component at `app/page.tsx`.
- Homepage currently owns important commerce state and flows: Firebase catalogue subscription, auth/account, guest/cloud cart, saved addresses, coupons, Razorpay test checkout and payment verification.
- Homepage already has native React timers for the featured product carousel and farmer/heritage carousel.
- Global styles live in `app/globals.css`; the app uses CSS animations and `prefers-reduced-motion` handling in some sections.
- GSAP is not currently listed in `package.json` at the baseline.
- Therefore, animation work must be isolated from business logic and must not replace React state or existing checkout/cart handlers.

## Core rules
1. Work only on `feature/gsap-experiment`; keep `main` and the backup branch unchanged.
2. Keep the baseline deploy available as the rollback target.
3. Prefer small, reversible commits: one animation/section per commit.
4. Animate visual wrappers and decorative elements, not buttons' functional state, cart data, form values, auth state, or payment state.
5. Use scoped refs and GSAP context cleanup. Do not use broad global selectors that can animate unrelated pages.
6. Do not hijack scrolling or change normal page scroll behaviour.
7. Respect `prefers-reduced-motion`; provide a static/fade fallback.
8. Mobile must remain usable, performant and visually stable. Disable or simplify expensive effects on small screens.
9. Avoid animating layout properties continuously. Prefer transform and opacity; use clip-path only where measured performance is acceptable.
10. No real payment, Firebase, catalogue, SEO, routing or accessibility behaviour may be changed as part of animation work.

## Phase 0 — Freeze and verify the baseline
- Confirm the backup branch points to the baseline commit.
- Confirm the experimental branch starts from the same baseline.
- Keep a copy of the current production deployment URL and deployment ID.
- Capture baseline screenshots/video for desktop and mobile: home top, featured product section, heritage/farmer carousel, campaign artwork, story section, footer, product detail, cart and checkout.
- Record current functionality: product carousel auto-advance, farmer carousel, filters, add/remove cart, sign-in, address selection and test checkout.
- Do not start animation work until the baseline comparison is available.

## Phase 1 — GSAP foundation
- Add `gsap` and `@gsap/react` only on the experimental branch.
- Create a small reusable animation utility/component layer (for example, `components/motion/`).
- Register ScrollTrigger only in client-side code and only where needed.
- Use `useGSAP()` or `gsap.context()` with scoped refs and automatic/reliable cleanup.
- Ensure there is no server-side access to `window` or `document`.
- First run TypeScript/lint/build before adding any visual animation.
- Make a tiny isolated test on a non-critical decorative element, then verify route navigation and unmount cleanup.

## Phase 2 — Animation design specification
Create a section-by-section motion spec before coding:
- Hero: subtle entrance for existing content; do not alter content, CTA links or hero dimensions.
- Brand/Mithila interlude: gentle reveal of artwork and decorative border.
- Featured products: preserve existing product data, React index, controls and five-second auto-advance. GSAP may animate the outgoing/incoming visual wrappers only. Do not turn this into a scroll-controlled product selector unless separately approved.
- Farmer/heritage carousel: preserve current six-item data and React controls/timer; animate card transitions only.
- Campaign artwork and Our Story: reveal on entering viewport, once, with a short stagger.
- Footer: simple fade/slide reveal; do not animate form inputs in a way that affects usability.
- Product details/cart/checkout/account: no motion changes in the first pass.

## Phase 3 — Build animations one section at a time
For each section:
1. Make a dedicated commit.
2. Add scoped refs and a GSAP timeline.
3. Use ScrollTrigger only for viewport-entry reveals; do not pin sections or lock scrolling.
4. Set sensible start/end values and kill/revert triggers on cleanup.
5. Add reduced-motion and mobile alternatives.
6. Check that content remains visible if JavaScript/GSAP fails.
7. Compare before/after screenshots at the same viewport.
8. Run lint, TypeScript and production build.
9. Test links, buttons, carousel controls and touch scrolling.

Suggested implementation order:
1. Static decorative brand art reveal.
2. Hero text/art entrance.
3. Campaign artwork reveal.
4. Our Story section reveal.
5. Farmer card transition polish.
6. Featured product visual transition polish.
7. Footer reveal.
Do not implement all sections in one large commit.

## Phase 4 — Performance and accessibility
- Use transform/opacity for most motion.
- Avoid animating large images on every scroll tick.
- Avoid unnecessary ScrollTrigger instances; use once-only reveals where possible.
- Use responsive GSAP matchMedia rules and revert them on cleanup.
- Honour reduced-motion preferences.
- Ensure focus indicators, keyboard controls and text contrast remain unchanged.
- Check mobile Safari/Chrome, desktop Chrome and a narrow viewport.
- Check for layout shift, flicker, blank sections, stuck opacity and horizontal overflow.
- Keep animations short and purposeful; the product and brand story remain the focus.

## Phase 5 — Commerce regression testing
Verify the following are unchanged:
- Firebase published product catalogue loads.
- Product filters and featured products work.
- Featured carousel auto-advances and controls (if present) still work.
- Farmer/heritage carousel controls and auto-advance work.
- Guest cart persists locally.
- Signed-in cart syncs with Firestore.
- Google sign-in/account menu works.
- Saved addresses load and can be selected.
- Coupon validation works.
- Razorpay remains TEST MODE only; no live payments are enabled.
- Payment verification and order confirmation are unchanged.
- Product links, Our Story route, footer/social links and mobile navigation work.

## Phase 6 — Preview deployment and approval
- Push commits only to `feature/gsap-experiment`.
- Use the Vercel Preview deployment for review; do not promote it to production.
- Test the preview on desktop and mobile and compare against baseline screenshots.
- Check Vercel build logs and browser console for errors.
- Fix all regressions before asking for approval.
- Only after explicit owner approval, open a pull request from `feature/gsap-experiment` to `main`.
- Review the diff carefully; do not merge unrelated changes.

## Phase 7 — Release and rollback
- Before release, confirm the backup branch still points to the original baseline.
- Merge only the approved animation commits.
- Verify the production deployment reaches READY and run a smoke test.
- If anything breaks, immediately roll back by promoting the known-good baseline deployment or reverting the merge commit. Do not try emergency CSS patches on top of a broken production build.
- Keep the backup branch until the new production version has been stable and explicitly accepted.

## Acceptance checklist
- [ ] Backup branch exists and points to the baseline commit.
- [ ] Experimental branch starts from the same baseline.
- [ ] Main branch has not been changed by GSAP work.
- [ ] GSAP is isolated in client-side components.
- [ ] No scroll hijacking, pinning or forced scroll behaviour.
- [ ] Reduced-motion and mobile fallbacks work.
- [ ] No animation hides content permanently if JS fails.
- [ ] Cart, auth, catalogue, address, coupon and test checkout regression tests pass.
- [ ] Lint, TypeScript and production build pass.
- [ ] Vercel Preview is READY and manually reviewed.
- [ ] Owner explicitly approves before production merge.

## Rollback reference
Restore point: `backup/pre-gsap-2026-12-06`  
Baseline commit: `baaeaaa478afe55be68b9d9742d0f0c9c5f9abcc`  
Do not delete or rewrite this branch during the experiment.
