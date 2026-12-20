# Flashcards

The Resource department makes flashcard decks, and students study them at [ralevel.com/flashcards](https://ralevel.com/flashcards). Nothing reaches students until the Resource Dep. Head or an admin has approved it.

**Where to find it:** go to **Admin → Flashcards**.

---

## For Resource staff

### 1. Make a deck
Click **New deck**, pick the subject and give it a title. Leave the subject name out of the title: "Waves: key definitions", not "Physics waves".

Board, level, topic and description are under **Details**. They're optional, but decks are grouped by **topic** on the site, so fill that in and spell it the same way each time.

### 2. Add cards
There are two kinds:

- **Question and answer**
- **Fill in the blank**: write the sentence and wrap each blank like this: `Light travels at {{c1::3 × 10⁸ m/s}}.` To add a hint, write `{{c1::3 × 10⁸ m/s::speed}}`. All the blanks in one card are hidden together.

Text can use Markdown (`**bold**`), LaTeX (`$v = f\lambda$`) and chemistry (`$\ce{H2SO4}$`). To write a real dollar sign, type `\$`. You can upload images, but images hosted on other sites are removed.

**Good cards** ask one thing, have a short answer and use the mark scheme's wording. Put the reasoning in the explanation, not in the answer.

### 3. Or import them
Click **Import** in the list to make new decks, or open a deck to add cards to it.

| From | What to do |
|---|---|
| **Quizlet** | Copy the exported text and paste it in |
| **CSV** | Choose a CSV or TSV file and match its columns |
| **AI** | Click **Copy prompt**, give it to any AI, and paste the whole reply back |
| **Anki** | Choose an `.apkg` file and pick the decks you want |

You'll see every card before it's imported, with any problems marked. Duplicates are skipped. Imports are always drafts.

- Only import decks we're allowed to republish.
- **Check every AI card against the syllabus or a mark scheme.** AI answers can look right and be wrong.

### 4. Submit for review
Click **Submit for review**. You can't edit the deck while it's in review, but you can **Withdraw** it from the **⋯** menu. If changes are requested, you'll see the reviewer's note at the top of the deck. Fix them and submit again.

### Editing a live deck
Edit it as usual. Students keep seeing the old version until your changes are approved. **Discard changes** goes back to what's live.

Fix a card by editing it, not by deleting it and adding a new one. Students keep their progress on an edited card, but a new card starts from zero.

---

## For the Resource Dep. Head and admins

A number next to **Flashcards** in the sidebar shows how many decks are waiting. Choose **Needs review** in the list to see them.

Look more closely at decks marked **AI**, **Duet** or **Imported**. Duet is Claude writing decks by itself: see the [Duet guide](./flashcards-duet.md). If the deck is already live, cards are marked New, Edited or Removed, and **Changes only** hides the rest. Then choose one:

- **Approve & publish:** students see it straight away.
- **Request changes:** it goes back to the author. A note is required.

You don't need a review for your own decks: click **Publish**. **Take down** in the **⋯** menu hides a live deck, and publishing it again brings back everyone's progress. **Delete deck** removes that progress for good.

---

## Who can do what

| | Staff | Head / admin |
|---|---|---|
| Make, import and edit decks | ✓ (not while in review) | ✓ |
| Submit for review | ✓ | – (publishes directly) |
| Publish, request changes, take down | – | ✓ |
| Delete a deck | Only if it has never been live | ✓ |

Owners can change this with the **Flashcards** and **Flashcard publishing** rows on **Admin → Page access**.

---

## What students see

Decks are listed by subject. The **Flashcards** button on a subject's resource page appears once that subject has a live deck.

Anyone can study. After seeing the answer, students choose **Forgot**, **Almost** or **Got it**.

Signing in saves progress. Each card then comes back just before the student is likely to forget it: a forgotten card the next day, others after a few days, then weeks, up to about six months.

- **Study** on a deck shows the cards that are due, then up to 20 new ones.
- **Study all** shows the whole deck. Seeing a card twice in one day doesn't push it further away.
- The number of cards to review, from every deck, is at the top of the Flashcards page.
