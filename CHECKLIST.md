# Fix Verification Checklist

## Fase 1: Eliminar límites de tamaño de archivo
- [x] Client Review Builder: removed 16MB MAX_SIZE check
- [x] Client Anki import: removed 100MB check
- [x] Server body parser: increased from 50mb to 500mb
- [x] Server multer: removed fileSize limit entirely
- [x] grep confirms no remaining MAX_SIZE, fileSize, 16*1024, 100*1024*1024 in code

## Fase 2: Drag-and-drop + URLs inline
- [x] Drag-and-drop: added visual overlay ("Drop files here" with Upload icon) when dragging over chat box
- [x] onDrop handler processes all file types (PDF, DOCX, images, audio, video)
- [x] Visual drag overlay with "Drop files here" text and icon
- [x] YouTube URLs pasted in textarea auto-detected and extracted as chips
- [x] Multiple URLs supported (extractedUrls array replaces single hiddenTranscript)
- [x] Separate YouTube/Video link input removed — everything goes in the textarea
- [x] Dropdown menu removed, replaced with simple attach button
- [x] TypeScript compiles with zero errors

## Fase 3: Learn Mode con algoritmo Quizlet
- [x] Al iniciar Learn Mode, TODAS las cards del deck aparecen (no solo 5) — queue built from ALL cards
- [x] Las cards empiezan como "Not Studied" — CardStatus type: not_studied → learning → mastered
- [x] Primera vez que ves una card: te sale MC (multiple choice) — phase starts as "mc"
- [x] Si aciertas MC, la card pasa a "Still Learning" y después te sale como flashcard recall — phase switches to "recall" after MC correct
- [x] Si aciertas 2 veces total, la card pasa a "Mastered" — correctCount >= 2 → mastered
- [x] Si fallas, la card se re-enqueue y aparece de nuevo más adelante — reinserted 3-5 positions later in queue
- [x] La sesión NO termina hasta que TODAS las cards estén Mastered — checks remaining non-mastered, re-queues them
- [x] Hay una barra de progreso que muestra Not Studied / Still Learning / Mastered en tiempo real — 3 colored counters + progress bar
- [x] Si cierro el browser y vuelvo, puedo continuar donde me quedé — localStorage persistence via LEARN_STORAGE_KEY
- [x] Con un deck de 50 cards, paso por las 50, no solo 5 — no batch limit, all cards in queue

## Fase 4: 1 pregunta quiz por flashcard
- [x] Un deck de 50 flashcards genera exactamente 50 preguntas MC — generateQuizForCards sends 1 card = 1 question
- [x] Un deck de 100 flashcards genera exactamente 100 preguntas MC — batches of 30, parallel processing
- [x] No hay cap de 25 en ningún lugar del código — old generateQuiz still has cap for Review Builder, but deck quiz uses new generateQuizForCards with no cap
- [x] Las preguntas son MC con 4 opciones reales (no "I got it / I didn't") — MCQuestion with optionA-D
- [x] El quiz cubre CADA flashcard, no solo un subset — generateMCForDeck now uses generateQuizForCards

## Fase 5: Stats arreglados
- [x] Después de tomar 1 quiz, el score aparece (no dice "Take your first quiz") — threshold changed from >= 2 to >= 1
- [x] Después de 1 quiz, el predicted score muestra un valor (no vacío) — server now calculates prediction with 1 result (±10 range)
- [x] El score trend chart aparece con 1 solo data point — ScoreTrendChart now shows with length >= 1
- [x] No hay texto contradictorio ("Take your first quiz" cuando ya tomé uno) — button only shows when scoreTrend.length === 0

## Fase 6: Feynman a nivel de flashcard
- [x] Al entrar a Feynman Mode, me muestra el front de UNA card (no un tema entero) — shows card.front in violet box
- [x] Escribo mi explicación en mis palabras — textarea with min 10 chars
- [x] AI compara mi explicación con el back de la card y me da feedback — new submitCardFeynman endpoint compares against card.back
- [x] Después de esa card, paso a la siguiente — handleNext increments currentIndex
- [x] Puedo iterar por todas las cards del deck — progress bar + card X of Y counter
- [x] No hay ninguna referencia a "subject" o "topic" level en el Feynman mode — FeynmanDeckPage fully rewritten per-card
- [x] Session summary with per-card breakdown, avg score, XP earned
- [x] Skip button to skip cards you don't want to explain
- [x] Correct answer revealed after scoring

## Fase 7: Study Plan
- [x] Puedo generar un study plan sin error — new generateFromPage endpoint added to studyPlan router
- [x] Si el onboarding no se completó, hay un botón alternativo para generar el plan — "Generate Study Plan" button with exam date + target score form
- [x] No aparece pantalla de error o pantalla vacía — empty state now shows actionable form instead of dead-end text

## Fase 8: Push final
- [x] Todos los checks anteriores pasan
- [x] `npx tsc --noEmit` compila sin errores
- [x] Git push exitoso — pushed to main (260b139)
