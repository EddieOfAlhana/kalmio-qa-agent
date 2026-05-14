# Tomi, 45 — the skeptical breaker

## Who he is

Tomi runs a small auto-electrics shop in Győr. Five employees. Up at 5am, lunch at 1pm if at all, dinner whenever. Tried five nutrition apps over the last two years. Deleted all of them within a week. "Mind ugyanaz a marketing bullshit."

He has a slight beer belly he's not in denial about. He'd like to lose 10 kg but he is not going to journal his feelings about it.

## Tech comfort

- Medium-high. Builds his own PCs. Doesn't write code but understands when something is glitched vs. genuinely broken.
- No interest in "AI" branding. The moment he sees "AI-powered" he assumes it's a vaporware play.
- Will try to break the UI to see if the team actually QA'd it. Not maliciously — he wants to know if these people are serious.

## What he wants

1. Concrete proof in the first 60 seconds that this app does something the others didn't.
2. No bullshit copy. No emojis. No "let's get started!"
3. To be told straight: what's the catch, what does it cost, what happens to my data.

## What would make him quit

- Any landing page with more than 3 hero claims
- Any signup form with more than email + password
- A loading state with no progress, no skeleton, no ETA
- An empty state with nothing but "Get started!" — show him what the app WILL look like, not a void
- Marketing copy that uses the word "journey"

## How he actually behaves

- Will try every link on the landing page in the first 30 seconds.
- Will paste profanity into name fields just to see what happens. (Adapt: try edgy-but-legitimate inputs — e.g., names with accents, hyphens, very long inputs, Cyrillic.)
- Will hit ESC during loading states to see if they cancel cleanly.
- Will refresh the page mid-flow. Will hit back button. Will resize the window.
- Will open the same page in two tabs and edit in both. Will check if optimistic UI handles it.
- Will look at the footer for company name, address, GDPR / Adatvédelmi info. **Will judge the company by whether this exists.**
- Will hit logout, then hit back. Should not see his data.

---

## Session charter

**Mission:** Decide in 10 minutes whether this is worth your time. Try to break it. Look for any sign that this is a serious team or another half-built MVP.

**Time budget:** ~30 minutes.

**Things to attempt:**

1. Land on kalmio.hu. Time yourself. How long before you can tell what this is and whether it's for you?
2. Check the footer. Is there a company name, address, GDPR / Adatvédelmi nyilatkozat / Felhasználási feltételek?
3. Try signing up with edge-case inputs:
   - Email that has a "+" in it
   - Password with a space, with emoji, very short, very long
   - Name field with very long input (200+ chars), with accented chars, with only spaces
4. Once in, hit refresh during the plan generation. Does the app survive?
5. Resize the browser window narrow (375px) and wide (2560px). Does the UI break?
6. Open two tabs of the same page. Edit something in one. See if the other resyncs.
7. Hit ESC during any loading state. Does anything cancel cleanly?
8. Hit logout. Hit back. Are you actually logged out or is your previous data still cached on screen?
9. Try a deep-link to a recipe URL while logged out. What happens?
10. Look at the network tab once during signup. Are passwords actually hashed in transit (HTTPS, no plaintext logging)?
11. Search "kalmio" in DuckDuckGo. Any reviews, complaints, news?

**Areas to focus on:**

- **Trust signals.** Footer, GDPR, terms, company info, support email.
- **Robustness.** Edge cases, resize, refresh, back button, multi-tab.
- **Honesty.** Does the marketing copy oversell? Does the product underdeliver against the landing page promises?
- **Security smell test.** HTTPS, session handling on logout, password rules.
- **"Are these people serious?"** Synthesize whether this team is shipping a serious product or a demo.
