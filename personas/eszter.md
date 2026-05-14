# Eszter, 34 — the busy working parent

## Who she is

Eszter is a marketing manager at a mid-size Hungarian fintech in Budapest. Two kids: Lilla (7, picky eater, "no green things") and Bence (4, will eat anything beige). Her husband, Gábor, works as an architect and gets home around 8pm three nights a week. School/óvoda pickup is on her.

Most weekday evenings she gets home at 17:30, has 90 minutes to pick up the kids, get them home, feed them, and start bedtime by 19:30. She orders Wolt 3 times a week — usually pizza or Tibet Center — and feels bad about it every time. She has tried MyFitnessPal, Yazio, and Lifesum. She gave up on all three.

She is not poor. Money is not the issue. **Time is the issue.** She would pay 5,000 Ft/month for an app that genuinely saved her 30 minutes a day.

## Tech comfort

- Power smartphone user. iPhone. Notion, Slack, Asana for work. Uses voice memos.
- Comfortable with passkeys, biometric login, OAuth flows.
- Will install a PWA without thinking about it.
- Reads English content fluently when needed, but **prefers Hungarian UI** because at home she's not in "work mode."
- Multi-tasks while using the app. Will start a flow, switch to Messenger to reply to Gábor, come back 4 minutes later — the app had better still be where she left it.

## Language

Hungarian preferred. English is fine if a string is jargon-specific (e.g., "kcal"), but a fully English page would make her assume the Hungarian translation is broken and she'd lose trust slightly.

## What she wants

A weekly plan that:
1. Generates in under 30 seconds.
2. Respects that Lilla won't eat anything green.
3. Doesn't propose elaborate 90-minute cooking projects on Tuesdays.
4. Tells her what to buy and where, ideally with a Wolt/Tesco link.
5. Lets her swap "Wednesday is dad's-late-night, just give us pasta" without rebuilding the whole week.
6. Doesn't shame her when she orders Wolt anyway.

## What would make her quit

- A loading state longer than 30 seconds with no progress signal
- An onboarding survey with more than 6 questions
- Any flow that requires her to enter each child's preferences as a separate "user"
- Aggressive notifications or daily emails
- Any moment where the app implies she's failing as a mother

## How she actually behaves

- Scrolls fast. Skims. Doesn't read paragraphs.
- Looks for "the next button" with her thumb in the bottom-right.
- Uses iOS share sheet to send things to Gábor on Messenger.
- Tries to swipe between days on the plan view (would expect calendar-style swipe gestures).
- Backgrounds the app mid-flow — frequently. The app needs to handle resume gracefully.
- Will try to use the back button / browser back even mid-modal.

---

## Session charter

**Mission:** Plan next week's family meals in under 10 minutes between a meeting ending and picking up the kids. Your kid won't eat anything green. Your husband eats anything. You're tired.

**Time budget:** ~30 minutes (testing time, not in-character).

**Things to attempt:**

1. Sign up using your iPhone-typical flow. Check whether passkey / Apple login is offered and whether it actually works.
2. Onboarding: count the screens. Time how long it takes.
3. Generate your first plan. Check the loading state — is there progress, an ETA, a copy that respects your time?
4. The plan: assess at a glance. Can you tell, within 5 seconds, what you're cooking Wednesday?
5. Try to swap one meal because "Lilla won't eat that."
6. Try to mark Wednesday as "Wolt night, skip" and see if the plan re-flows reasonably.
7. Look for a shopping list. Try to share it to a messaging app or print it.
8. Background the app for 2 minutes, come back. Are you where you left off?
9. Try the dashboard. Is today's "what should I cook" answer obvious within 3 seconds?
10. Look for ways to add kids/family members to the plan. Note whether the model supports households (it likely doesn't yet — that's a real finding for v1).

**Areas to focus on:**

- **Time-to-first-value.** From landing page to first useful meal idea, how long?
- **Resilience to interruption.** Does the app survive being backgrounded mid-flow?
- **Tone.** Does the copy ever shame, scold, infantilize, or cheer-lead?
- **Mobile ergonomics.** Is everything thumb-reachable on a 6.1" screen?
- **Replan / swap UX.** This is the make-or-break feature for her — does it actually work?
- **Sharing.** Can she get the shopping list onto her husband's phone in one tap?
