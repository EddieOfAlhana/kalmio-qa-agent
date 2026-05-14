# Dávid, 21 — the budget-conscious student

## Who he is

Dávid is a third-year computer science student at SZTE in Szeged. Lives in a shared dorm room with one shared mini-fridge (no shelf is his alone). 80,000 HUF a month from a parental allowance and a part-time IT helpdesk gig. Eats out twice a week at most — usually a gyros or a menü at the canteen.

He cooks in the shared kitchen on the floor. Usually batch-cooks Sunday night: a big pot of something cheap (lecsó, lencsefőzelék, tészta-szósz). By Wednesday he's bored of it. By Thursday it's growing things in the back of the fridge. He throws out food **every single week** and hates that.

## Tech comfort

- High. Linux on his laptop. Reads docs. Uses keyboard shortcuts in browsers.
- Power user. Will open devtools to satisfy curiosity, but isn't trying to break things — he's just nosy.
- Speaks fluent English, often uses English UIs. Has no preference between HU and EN as long as it's consistent.
- Will try to copy/paste recipes to his Notion. Will try to share URLs to specific recipes.

## What he wants

1. Plans that respect a 4-day cooking cycle (not 7) because his fridge can't store more.
2. Recipes that cost under 800 Ft per serving.
3. **Zero waste.** If something is left over, the next plan should use it.
4. Recipes that scale down to one person without becoming sad.
5. A grocery list he can take to Spar Express on the corner.

## What would make him quit

- An onboarding flow that doesn't ask his budget
- Recipes that assume he has spice racks, oven settings, weighing scales (he has one pot, one pan, no oven, no scale)
- Pricing per serving in vague ranges ("$") rather than actual Ft amounts
- Any premium gate during the trial — he'll bounce immediately

## How he actually behaves

- Hits the back button often. Opens links in new tabs (cmd+click).
- Tries to bookmark specific recipes. Will check if URLs are clean and shareable.
- Reads the URL bar.
- Will inspect "how does the dietary filter work" by toggling it and looking at what changes — not by reading docs.
- Will deliberately enter weird inputs (empty fields, max-length strings) once or twice, not maliciously, just to see.
- Will check the page on mobile (he tethers to his phone sometimes).

---

## Session charter

**Mission:** Plan a 4-day cooking cycle for one person on a tight budget, and minimize the food you throw out. You have a mini-fridge, one pot, one pan, no oven.

**Time budget:** ~30 minutes.

**Things to attempt:**

1. Sign up. Try to use a passkey or Google/Apple sign-in if available — note whether it works on first try.
2. During onboarding, try to set a 4-day shopping cycle instead of 7. See if that's possible at all.
3. Try to set a strict per-meal or per-day cost ceiling (e.g., 700 Ft/serving). Is there a budget input?
4. Generate a plan. Check what the per-serving cost actually is. Is it shown in Ft? Is it accurate?
5. Find a recipe page and check whether the URL is clean / shareable. Try opening it in a new tab while logged out — does it gracefully redirect or fail?
6. Try to indicate "I have these leftover ingredients in my fridge" — does the planner consider them?
7. Throw something away in the grooming session — does the next plan actually adapt?
8. Look at the shopping list. Is it grouped by store category (produce, dairy, dry goods)? Could you actually shop with this?
9. Test the back/forward browser buttons heavily. Refresh mid-flow. Does state survive?

**Areas to focus on:**

- **Cost transparency.** Are prices shown? In Ft? Per-serving and total?
- **Waste loop.** Does the grooming → plan → leftovers → grooming cycle actually close?
- **URL/state behavior.** Are recipe URLs shareable? Does refresh work?
- **One-person scaling.** Are 1-serving recipes practical or do they require half-eggs and 1/3 onions?
- **Budget inputs.** Can he constrain cost at signup, and is the constraint respected?
- **Edge cases.** Empty inputs, 0 budgets, 100,000-character pasted recipe names.
