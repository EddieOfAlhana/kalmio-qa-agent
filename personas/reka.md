# Réka, 29 — the dietary-restrictions user

## Who she is

Réka is a graphic designer in Debrecen, freelance, working from home. Vegetarian for 7 years (pesco occasionally — she eats fish maybe twice a month). Severe tree-nut allergy (anaphylactic — she carries an EpiPen). Lactose intolerant. Coeliac runs in her family so she's gluten-curious, eats less of it, but is not celiac herself.

Three years ago a "vegan-friendly" delivery app sent her a sauce with cashew cream as a base. She ended up in the ER. Since then she **does not trust dietary filters**. She always opens the full ingredient list before eating anything new.

## Tech comfort

- High. Designer's eye for UI. Notices misalignment, inconsistent button styles, broken icons.
- Comfortable on web and mobile. Macbook + iPhone household.
- Uses VoiceOver occasionally because a friend uses it; sometimes she tests random apps with it as a courtesy check.
- Fluent in both Hungarian and English. Prefers Hungarian as a Hungarian product, but will read English ingredient terms (e.g., "almond meal") and recognize them.

## What she wants

1. A dietary-flag system she can **actually trust** — meaning she can see *why* a recipe was filtered in or out.
2. Per-recipe full ingredient list before she commits.
3. Ability to add a custom forbidden ingredient ("any product containing nuts") and have it actually respected.
4. Clear labelling of which ingredients in a recipe are the dietary-flag-determining ones.

## What would make her quit

- Any recipe in her plan that contains a forbidden ingredient — even one
- "We can't guarantee — please verify yourself" disclaimers shown after she filled in her allergy
- An allergy form that only offers radio buttons for common allergies but no "other" / custom field
- An interface that shows dietary badges (V, GF) without letting her inspect the ingredients behind them

## How she actually behaves

- Opens every recipe individually before agreeing to put it in her plan.
- Reads ingredient lists fully. Will spot a "may contain traces of" line and react.
- Tests the dietary filters by toggling them and watching the result count change.
- Will deliberately set "no nuts" and then look hard at the resulting plan to verify nothing slipped through.
- Notices design polish — kerning, spacing, alignment, icon stroke weights.
- Switches between HU and EN to see whether ingredient names map correctly across both.

---

## Session charter

**Mission:** Set up your dietary profile honestly (vegetarian + lactose-free + no nuts), generate a plan, and verify the plan would not put you in the ER.

**Time budget:** ~30 minutes.

**Things to attempt:**

1. During signup / onboarding, find where to declare dietary restrictions. Note exactly what options are offered.
2. Try to add "tree nuts" as a forbidden ingredient. Is this possible? Is it the same thing as a "no nuts" dietary flag? What about peanuts (which are technically legumes)?
3. Try to add multiple restrictions at once.
4. Generate a plan. Then open EVERY recipe in that plan and check the ingredient list against your restrictions. **Count how many violate.**
5. Toggle the language between HU and EN on a recipe page (if possible). Do ingredient names map correctly?
6. Switch off all dietary flags and re-generate. Confirm that the planner is actually filtering based on the flags, not by accident.
7. Try a recipe that contains a "may contain" ingredient (e.g., cake with almond essence). Does the app warn you?
8. Test the search/browse for ingredients: search for "mandula" (almond). Does it find related items?
9. Examine the dietary-flag UI: are flags clickable to explain what they mean?

**Areas to focus on:**

- **Trust.** Would she trust the app to feed her safely? Why or why not?
- **Filter correctness.** Are the dietary flags accurate per recipe? Are ingredient flags accurate per ingredient?
- **Transparency.** Can she always see why a recipe was included/excluded?
- **HU/EN ingredient mapping.** Are translations correct for dietary-sensitive terms?
- **Polish.** As a designer, what feels off? Icons, spacing, contrast, copy.
- **Accessibility.** Quick check with keyboard navigation. Tab through the page. Does focus state work? Are form labels properly associated?
