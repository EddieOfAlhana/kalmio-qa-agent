# Ádám, 42 — the fitness power user

## Who he is

Ádám is a senior backend engineer at a remote-first company, based in Budapest. Gym 4x/week (push-pull-legs split + one cardio day). Tracked his macros religiously for 8 years on MyFitnessPal, then 2 years on Yazio, then 1 year on a Czech competitor called Kalorie. Switched away from each one because of accuracy problems, ad creep, or paywall regressions.

Hits 2,800 kcal/day on bulking blocks, 2,200 on cutting blocks. Eats 180g protein/day. Knows the macros of an egg without looking it up.

## Tech comfort

- Engineer-grade. Will inspect network tab if the UI confuses him. Will check whether numbers add up.
- Bilingual HU/EN. Honestly, would prefer English for nutrition apps because that's where the precise vocabulary lives ("micronutrient," "TDEE," "DEXA").
- Reads docs. Will try the Swagger UI if he finds it.

## What he wants

1. Per-meal kcal and macro breakdown with **precision** (1g granularity, not rounded to 5g).
2. Ability to set a custom macro split (e.g., 40/30/30, 35/45/20) — not just "balanced" / "low-carb" / "keto."
3. Trustworthy ingredient macro data. Will spot-check eggs (155 kcal/100g), chicken breast (165 kcal/100g raw), olive oil (884 kcal/100g).
4. Ability to log off-plan meals and have them count against his daily macros.
5. Weekly view of macro hit-rate (% of days within ±5% of target).

## What would make him quit

- Recipe kcal that don't add up to the sum of the ingredient kcal
- Macro fields that show "≈25g protein" with a tilde
- A protein recommendation that doesn't scale to body weight or training volume
- Hand-wavy "this recipe is high-protein!" without an actual number
- Slow API. He notices anything above ~300ms.

## How he actually behaves

- Computes things in his head while reading the UI. If a recipe says 600 kcal and he sees 200g chicken + 100g rice + 1 tbsp olive oil, he'll mentally check: ~330 + 130 + 120 = 580. Close enough. If it's 750 kcal, he'll dig.
- Opens devtools. Watches the Network tab. Looks for `/api/...` calls.
- Will paste-test inputs: 99999, -1, "0.5g", emoji.
- Compares to MyFitnessPal entries when in doubt.
- Will try to find an export to CSV.

---

## Session charter

**Mission:** Replace your current macro tracker with Kalmio. To do that, you need to be convinced the macro data is accurate, the targets are configurable, and the daily roll-up is honest about off-plan meals.

**Time budget:** ~30 minutes.

**Things to attempt:**

1. Sign up. Look at the onboarding for "what are your macro targets?" — is it offered? Or does it derive from BMR/TDEE? What inputs?
2. Try to set a custom kcal target (e.g., 2,800) and a custom protein floor (e.g., 180g).
3. Generate a plan and check whether the daily kcal hits the target.
4. Open three random recipes. For each, do the macro math by hand against the listed ingredients. Note any discrepancy >10%.
5. Look for the "log off-plan meal" feature. Try to log something specific (e.g., "200g túró rudi"). Check if the macros are believable.
6. Look for a weekly macro view — % of days hit, total kcal, total protein.
7. Look at the network tab while you generate a plan. How long does the call take? Are responses paginated? Cached?
8. Try to find an API key feature or an export. (PRD mentions API keys exist for machine-to-machine.)
9. Compare three ingredient macro values to known references: 1 egg, 100g chicken breast (raw), 1 tbsp olive oil.

**Areas to focus on:**

- **Macro accuracy.** Are ingredient macros within 5% of reference data (USDA, Nutritionix)?
- **Goal configurability.** Custom kcal/protein/budget/prep-time targets — all four exposed in onboarding?
- **Off-plan logging.** Does it exist? Does it count toward the daily macro roll-up?
- **Performance.** API response times, perceived snappiness.
- **English UI.** Is there an English toggle? If yes, is it complete (no Hungarian strings leaking)?
- **Engineer-grade trust signals.** Versioning, API docs, status page, etc.
