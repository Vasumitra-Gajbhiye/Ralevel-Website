# Flashcards with Claude Duet

Claude Duet can write flashcard decks from official syllabuses. It connects to ralevel.com, works on an hourly routine, and checks its own work before a person sees it. **Duet can't publish anything.** Every deck goes to the Resource Dep. Head or an admin, as in the [Flashcards guide](./flashcards.md).

**Where to find it:** **Admin → Flashcards → Duet** (owners and admins, or whoever has the **Duet** row on Page access).

```
You add a plan → Duet submits an outline → you approve it (once per syllabus)
   → one run writes cards → a different run checks them → failed cards are fixed and checked again
   → the deck goes to review → a person publishes it, or requests changes and Duet revises it
```

---

## Set it up

### 1. Create the key
On your computer, run:

```bash
openssl rand -hex 32
```

In Coolify, add it to the website as `FLASHCARDS_AGENT_KEY` (a **runtime** variable), then redeploy. Treat it like a password: anyone with the key can write drafts.

### 2. Check that it's live

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST https://ralevel.com/api/agent/v1/flashcards/mcp
```

| It prints | Meaning |
|---|---|
| `401` | Ready |
| `503` | `FLASHCARDS_AGENT_KEY` isn't set, or is under 32 characters |
| `404` | The site hasn't been deployed with it yet |

### 3. Add the connector in Claude
1. Go to **Customize → Connectors → Add → Custom → Web**.
2. Name it `r/alevel Flashcards`, with the URL `https://ralevel.com/api/agent/v1/flashcards/mcp`.
3. **Before connecting**, set sign-in to **API key**, paste the key, and send it as **Authorization: Bearer**. With the URL alone it fails with "Couldn't connect".
4. Allow all its tools without asking. Otherwise a routine stops and waits for you. Do this again when an update adds tools.

Sign-in can't be changed later. To change the key, set the new one in Coolify, redeploy, then remove the connector and add it again.

### 4. Add the routine
Make an hourly routine with this prompt:

> Use the r/alevel Flashcards connector. Call start_run, then follow the instructions it returns, calling next_task until it says done. Finish with a short report of what you wrote, checked and submitted.

The full instructions are on the server, so the prompt never needs changing.

---

## Use it

**Start with one subject**, and read its first three decks closely before adding more. What you write when you request changes is shown to Duet when it writes later decks in that subject.

### Add a plan
On the Duet page, click **Add plan** and choose the subject, board, level, syllabus code and cards per point. Duet makes one deck for each syllabus topic. Every point gets at least one card, unless Duet skips it with a reason.

### Approve the outline
Duet reads the official syllabus and sends in its topics and points. Open the **Syllabus** link and compare them: numbering, wording, and nothing missing. Then **Approve** it, or **Send back** with a note. Nothing is written until you approve, and an approved outline can't be replaced.

### Review a deck
Finished decks appear under **Needs review**, marked **Duet**. Under each card you'll see its syllabus point and one of these:

| | |
|---|---|
| **Checked** | A different run answered it without seeing the answer, then agreed with the card |
| **Failed** | Why it failed |
| **Not checked** | Staff wrote it, or it has changed since its check |
| **Already live** | The same as what students see now |

Points with no card are listed at the top, with the reason. A check is a second opinion, not proof, so still read every answer.

**Request changes** works as usual. Duet makes the changes, another run checks them, and the deck comes back with a note saying what it did.

### Held decks
Duet won't change a card you edited. If one fails its check, the deck appears under **Held decks** on the Duet page with the reason. Fix the card and Duet carries on. You can also submit or publish the deck yourself.

### Pause or stop
- **Pause all** on the Duet page stops everything, checks included. A save already under way finishes first.
- **Pause** next to a plan stops only that plan and its decks.
- To stop one run, tell that chat to stop.

### Ask for cards in a chat
You can also ask in a normal chat, for example "Add 10 cards on CAIE AS Physics Waves". The syllabus needs an approved outline first, but not a plan. The deck stays a draft until you ask Duet to submit it. It's then sent once a run on the routine has checked the new cards.

If Duet submits a deck that staff made, any unfinished edits by staff go with it.

---

## Limits

| | |
|---|---|
| Cards written in one run, fixes included | 20 |
| Cards checked in one run | 30 |
| Outlines in one run | 1 |
| Duet decks waiting for a person before new topics stop | 10 |
| Fixes before a failing card is dropped | 2 |

The 20 cards don't include ones you ask for in a chat. When a card is dropped, the reason is in the deck's **History**. If the card was already live, it goes back to its live version instead.

## Good to know
- A chat could check its own cards if it called `start_run` twice. The server can't tell, so Duet's instructions forbid it.
- If someone has a deck open while Duet edits it, saving asks them to reload, as it does between two people.
- An approved outline can't be changed or replaced. If a syllabus changes but keeps its code, ask a developer.
- Students never see syllabus points, check results or anything else here.
