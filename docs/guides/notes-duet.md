# Interactive notes with Claude Duet

Claude Duet can write the Physics 9702 interactive notes, one topic at a time. It connects to ralevel.com, works on a routine, and a second run checks its work blind. **Duet can't approve, publish or hide anything.** Students only see what a person has approved.

**Where to find it:** **Admin → Courses → Physics 9702 → Writing queue** (`/admin/courses/physics-9702/queue`). You need the **Course approval** row on Page access.

```
You queue a topic → Duet writes the plan → you approve the plan
   → runs write the sections, then the questions → a different run checks them blind
   → you read the topic and approve it, or send it back with a reason
```

---

## Set it up

### 1. Create the key
On your computer, run:

```bash
openssl rand -hex 32
```

In Coolify, add it to the website as `COURSES_AGENT_KEY` (a **runtime** variable), then redeploy. Use a new key, not the flashcards one. Treat it like a password: anyone with the key can write drafts.

`COURSE_DRAFT_BUDGET` is optional. Leave it unset unless you want a spending limit on each run.

### 2. Check that it's live

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST https://ralevel.com/api/agent/v1/courses/mcp
```

| It prints | Meaning |
|---|---|
| `401` | The address is live. It also prints this while the key isn't set, so check Coolify if connecting fails |
| `404` | The site hasn't been deployed with it yet |

### 3. Add the connector in Claude
1. Go to **Customize → Connectors → Add → Custom → Web**.
2. Name it `r/alevel Notes`, with the URL `https://ralevel.com/api/agent/v1/courses/mcp`.
3. **Before connecting**, set sign-in to **API key**, paste the key, and send it as **Authorization: Bearer**. With the URL alone it fails with "Couldn't connect".
4. Allow all its tools without asking. Otherwise a routine stops and waits for you. Do this again when an update adds tools.

Sign-in can't be changed later. To change the key, set the new one in Coolify, redeploy, then remove the connector and add it again.

### 4. Add the routine
Make an hourly routine with this prompt:

> Use the r/alevel Notes connector. Call start_run and follow what it returns.

The full instructions are on the server, so the prompt never needs changing.

---

## Use it

### Queue topics and un-pause
Writing starts **paused**. On the Writing queue page:

1. Tick the topics you want and click **Save queue**. Only topics with syllabus points can be ticked. Start with one.
2. Click **Resume writing**.

Most syllabus point lists were copied by an AI and haven't been checked against Cambridge's syllabus. Check a topic's points before you queue it.

### Approve the plan
Duet writes the plan first: the sections, the parts, the skills and where each check goes. Click the topic's stage to open it, then read the plan and **Approve** it or send it back. **No section or question is written until a person has approved the plan.**

### Follow the stages
Each topic shows one of these:

| Stage | Meaning |
|---|---|
| **Plan needed** | A run will write or revise the plan |
| **Plan drafted** | Waiting for you to decide on the plan |
| **Plan approved · Sections 1 of 4** | Sections are being written |
| **Sections 4 of 4 · Questions 3 of 20** | Questions are being written |
| **… blind checks left** | A different run is checking |
| **Blind-checked · Waiting for owner** | Ready for you to read |
| **Disagreement · Waiting for owner** | The checker disagreed. Open the item and read its history |
| **Waiting for owner** | Something needs a person, such as a hidden or unfinished item |

### Review the topic
Read each section and question from the review list, then approve it or send it back. What you write when you send something back is given to the run that revises it.

A blind check is a second opinion, not proof. No Physics teacher has read the draft, so read every answer.

### Pause or stop
- **Pause all writing** stops every run from saving anything more.
- Saving the queue also drops the tasks runs are holding. Their unsaved work is thrown away.
- To stop one run, tell that chat to stop.
- To stop for good, disable the routine. To shut the address, remove `COURSES_AGENT_KEY` and redeploy.

---

## Figures and interactives

**Figures** are drawn by the figure kit and saved as drafts. To publish one, open it from the review list, send it for review, then approve it. Approve a figure **before** the section or question that shows it.

**Widgets** are settings for the kit's interactives. When none fits, Duet says which one it wanted, and these appear under **Widgets requested** on the queue page.

## Limits

| | |
|---|---|
| Topics in one run | 2 |
| Blind checks in one run | 30 |
| Estimated tokens in one run | 160,000 |
| How long a run holds a task | 30 minutes, then another run can take it |
| How long a passed check can be submitted | 45 minutes |

There is no daily limit. A run that reaches a limit stops, and the next one carries on.

## Good to know
- A chat could check its own work if it called `start_run` twice. The server can't tell, so only use the routine prompt above.
- The practice runs under **Rehearsal** are only on a development copy. They aren't part of this.
