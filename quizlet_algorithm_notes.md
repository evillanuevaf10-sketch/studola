# Quizlet Learn Mode Algorithm - Research Notes

## Key Sources:
1. Quizlet GB features page: "As you answer more questions correctly, you advance from easier multiple choice questions to more difficult written questions."
2. UNC article: "Quizlet cycles through the set until I get each card correct twice, and have thus 'mastered' that card."
3. Quizlet blog (2017): "Learn will kickstart your studying with an adaptive plan that charts your progress"
4. FlashRecall comparison: "Mixes multiple-choice, typing, and matching. Repeats cards you miss more often."
5. Reddit: "It used to show me whilst I was going through the deck how many cards I haven't studied, I'm still learning and mastered."
6. Quizlet Progress feature: Cards are categorized as "Not Studied", "Still Learning", or "Mastered"
7. Medium article: "Quizlet first ensures that students are familiar with the original content in the set, then eventually works up to advanced questions."

## The Quizlet Learn Mode Algorithm:

### Card Categories:
- **Not Studied** — cards you haven't seen yet
- **Still Learning** — cards you've seen but haven't mastered
- **Mastered** — cards you've answered correctly enough times (at least 2 correct answers)

### Flow:
1. **Start**: All cards begin as "Not Studied"
2. **Round structure**: Cards are presented in rounds/batches
3. **Question type progression**: 
   - First encounter: Multiple choice (easier - recognition)
   - After getting MC right: Written/typed answer (harder - recall)
   - Must get each card correct TWICE to master it
4. **Wrong answers**: Cards answered incorrectly are re-queued and shown again later in the session
5. **Session continues** until ALL cards are mastered (answered correctly twice)
6. **Progress tracking**: Shows count of Not Studied / Still Learning / Mastered throughout

### Key Behaviors:
- Session NEVER ends until all cards are mastered
- Wrong cards appear more frequently
- Difficulty escalates: MC → Written
- Cards you know well are spaced out
- Cards you struggle with come back sooner
- Progress bar shows overall mastery percentage
- You can continue where you left off if you close and come back

### What Medola needs to replicate:
1. ALL cards in the deck are included (no 5-card or 25-card limit)
2. Three states: Not Studied → Still Learning → Mastered
3. MC questions first, then after getting MC right, show the flashcard for recall
4. A card is "mastered" after 2 correct answers
5. Wrong answers get re-queued to appear again
6. Session persists (continue where you left off)
7. Progress indicator showing Not Studied / Still Learning / Mastered counts
8. Session only ends when ALL cards are mastered
