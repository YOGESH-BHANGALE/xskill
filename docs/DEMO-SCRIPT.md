# Presentation script

Three demonstrations in about five minutes. All of them are on one page, `/demo`, and need no account.

## Before you start

- For the third part, the site needs `DEMO_MODE=true` and the demo data (`npm run seed:demo`). Without them the page explains the rule but cannot run the check.
- Open `/demo` and press **Restore the signed record** if the button is active.
- Say at the start: "Everything here is synthetic data. The checks are the real ones."

## Opening (30 seconds)

> A resume says "I can debug APIs". Nobody can check that sentence. Xskill turns a real work session into a signed card that anyone can check, and it says plainly what it cannot prove.

## 1. Change a signed card (90 seconds)

| Click | Say |
|---|---|
| Point at **Signature valid** | "This card is signed. The server has just checked it." |
| Change one word in the **Claim** box | "I make the claim sound a little better." |
| Wait a moment and point at **Signature invalid** | "One word, and the check fails. The page shows which field changed, and that the two hashes differ." |
| Tick **Also replace the stored hash** | "A careful forger would replace the hash too. The hash now matches, but the signature still fails, because only the server has the private key." |
| Press **Restore the signed record** | "Back to the original, and it is valid again." |

If there is time, also try **Turn the failed test into a pass** or **Delete the limitations**. The limits are signed too, so nobody can hide them.

## 2. Three outcomes (90 seconds)

Scroll to **Three sessions, three outcomes**.

| Tab | Say |
|---|---|
| **Complete evidence** (Supported) | "Test T17 failed, the code changed, and the same test passed. The claim is supported, so the candidate can approve and sign it." |
| **Missing result** (Needs context) | "Test T21 failed and the code changed, but there is no result after the edit. Xskill withdraws the stronger wording and asks for one thing: the result of that test." |
| **Repeated pattern** (Flagged for review) | "The same four actions repeat four times with identical timings. That is a question, not an accusation. The page gives a possible innocent explanation, and a person decides." |

> The software never fills the gap. If the evidence is not there, the claim is not made.

## 3. Two employers, one card (60 seconds)

Scroll to **Two employers, one card** and press **Ask the server as both employers**.

> Both employers have the same card, and both see a valid signature. The candidate shared a name and email with Employer A only. For Employer B, the server returned no identity at all. It is not hidden on the screen. It was never sent.

## Closing (30 seconds)

> Three rules: no claim without evidence, no signature without the candidate, and no identity without permission.

## Questions you may get

**Does a valid signature prove that this person did the work?**
No. It proves that the record has not changed since it was signed. Every card says so.

**Can someone fake the session itself?**
Possibly. The checks notice repeated, evenly timed or out-of-order activity and send it to a person. They cannot catch every invented session.

**Does AI decide who is good?**
No. Fixed rules decide the outcome, and people handle unclear cases. AI is optional and may only word the summary. If it adds a number, ID or result that is not in the evidence, its text is refused.

**Is it connected to Rings?**
No. The connection point is defined, but nothing is connected. The product says "Not connected".

**Can it read real work today?**
Yes, one kind. With GitHub connected, it can read a failed automated check that was later fixed, in public repositories the candidate owns.

**Is a GitHub card anonymous?**
Not fully. The card has no name, but GitHub activity is public, so someone could compare the times. The candidate is told this before connecting.

**Can the administrator read a candidate's identity?**
Partly. The user list shows each account's email address next to its reference, which is needed to manage accounts. Name, phone, location and college are not shown. Whoever runs the database itself has technical access, as with any hosted service.

**Is it ready for the public?**
The privacy policy and terms still need a qualified review first.
