# Learn Mode Adaptive Algorithm Specification (from user's PDF)

## Core Rules

1. **Batching:** User studies in batches of 5 cards at a time.
2. **Introduction Phase:** User is first shown the flashcards (front and back) to learn them.
3. **Quiz Phase:** User is then quizzed on those exact cards.
4. **Randomized Question Types:** During Quiz Phase, each card gets a randomly selected question type:
   - **True/False**
   - **Multiple Choice**
   - **Feynman Mode** (open-ended text input, AI/LLM grades if explanation is conceptually correct)
5. **Mastery (Correct Answers):** If user answers correctly, card is "Mastered" for this session. Removed from active queue.
6. **Rollover (Incorrect Answers):** If user answers incorrectly, card is NOT mastered. Gets pushed to the NEXT batch.
7. **Session End:** Session ONLY ends when user has successfully answered every single card in the entire deck correctly.

## Step-by-Step Flow Example (20-card deck)

### Batch 1
- **Introduce:** Show flashcards 1, 2, 3, 4, 5 (front and back)
- **Quiz:** Quiz on cards 1-5 (randomizing True/False, MC, Feynman)
- **Result:** User gets 1, 2, 3 correct. Gets 4 and 5 wrong.
- **Action:** Cards 1, 2, 3 = Mastered. Cards 4, 5 roll over to next batch.

### Batch 2
- **Build the Batch:** Take 2 wrong cards (4, 5) + next 5 new cards (6, 7, 8, 9, 10). Batch has 7 cards.
- **Introduce:** Show 5 new flashcards (6, 7, 8, 9, 10). Optionally re-show wrong cards (4, 5).
- **Quiz:** Quiz on all 7 cards (4, 5, 6, 7, 8, 9, 10), randomizing question types.
- **Result:** User gets 4, 6, 7, 8, 9 correct. Gets 5 and 10 wrong.
- **Action:** Cards 4, 6, 7, 8, 9 = Mastered. Cards 5, 10 roll over.

### Batch 3
- **Build the Batch:** Take 2 wrong cards (5, 10) + next 5 new cards (11, 12, 13, 14, 15). Batch has 7 cards.
- **Repeat the process.**

### Final Batch(es)
- Eventually no more "new" cards left in the deck.
- If user gets cards wrong in the final batch, create a new batch consisting ONLY of those wrong cards.
- Keep quizzing until queue is completely empty.
- **Session is over ONLY when queue is empty (100% mastery).**

## State Machine

```javascript
let sessionState = {
  unseenCards: [/* all cards in the deck initially */],
  currentBatch: {
    learningQueue: [],  // Cards to show front/back
    quizQueue: [],      // Cards to quiz
  },
  rolloverCards: [],    // Cards answered incorrectly in current batch
  masteredCards: [],    // Cards answered correctly
}
```

## Batch Building Logic (Pseudocode)

```javascript
function buildNextBatch() {
  // 1. Take any cards the user got wrong in the previous batch
  let nextBatch = [...sessionState.rolloverCards];
  
  // 2. Clear the rollover queue for the new round
  sessionState.rolloverCards = [];
  
  // 3. Pull up to 5 new cards from the unseen deck
  let newCards = sessionState.unseenCards.splice(0, 5);
  
  // 4. Add the new cards to the batch
  nextBatch.push(...newCards);
  
  // 5. Set up the queues
  sessionState.currentBatch.learningQueue = [...nextBatch];
  sessionState.currentBatch.quizQueue = [...nextBatch];
}
```

## Quiz Evaluation Logic (Pseudocode)

```javascript
function handleQuizAnswer(card, isCorrect) {
  if (isCorrect) {
    sessionState.masteredCards.push(card);
  } else {
    // Push to rollover so it appears in the NEXT batch
    sessionState.rolloverCards.push(card);
  }
  
  // Remove from current quiz queue
  sessionState.currentBatch.quizQueue.shift();
  
  // Check if batch is done
  if (sessionState.currentBatch.quizQueue.length === 0) {
    if (sessionState.unseenCards.length === 0 && sessionState.rolloverCards.length === 0) {
      endSession(); // 100% Mastery achieved
    } else {
      buildNextBatch(); // Start the next round
    }
  }
}
```

## Question Type Randomization

When a card enters the quizQueue, randomly assign its questionType:

```javascript
const questionTypes = ['TRUE_FALSE', 'MULTIPLE_CHOICE', 'FEYNMAN'];
card.currentQuestionType = questionTypes[Math.floor(Math.random() * questionTypes.length)];
```

**Note:** If a card rolls over to the next batch, it should get a NEW randomly assigned question type, so the user doesn't just memorize the format.

## Feynman Mode Grading

For FEYNMAN question type, user types an open-ended explanation. Pass to LLM with prompt like:

> "The concept is [Front]. The actual definition is [Back]. The user explained it as: [User Input]. Did the user correctly understand and explain the core concept? Reply only with TRUE or FALSE."

## Summary of Deliverables

1. Implement the **Batching System** (5 new cards + previous wrong cards)
2. Implement the **Learn -> Quiz** flow within each batch
3. Implement the **Rollover Logic** (wrong answers go to next batch, correct answers removed)
4. Implement the **Randomized Question Types** (True/False, Multiple Choice, Feynman)
5. Implement the **LLM grading** for Feynman mode
6. Ensure the session **cannot end** until every card is mastered
