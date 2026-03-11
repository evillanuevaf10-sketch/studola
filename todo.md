# MedPass - Project TODO

## Phase 1: Database Schema & Seed Content
- [x] Design and migrate full database schema (exams, subjects, topics, flashcards, questions, user progress, gamification)
- [x] Seed content: Step 1, Step 2, COMLEX, shelf exam subjects and sample topics
- [x] Seed flashcards and quiz questions for each topic

## Phase 2: Layout, Landing Page & Auth
- [x] Design global color palette and typography (dark theme, medical/clinical feel)
- [x] Build landing page with hero, features, and CTA
- [x] Implement user authentication (Manus OAuth)
- [x] Build user profile page with avatar, stats, and exam selection

## Phase 3: Exam/Subject/Topic Navigation
- [x] Build exam selection screen (Step 1, Step 2, COMLEX, Shelf)
- [x] Build subject list per exam with progress indicators
- [x] Build topic list per subject with locked/unlocked state
- [x] Implement topic unlock progression (must pass quiz to unlock next topic)

## Phase 4: Flashcard Learning Interface
- [x] Build flashcard flip animation (front/back)
- [x] Build swipe gesture support (know it / don't know it)
- [x] Build flashcard deck progress bar
- [x] Mark cards as known/unknown and track per-card performance

## Phase 5: Quiz System & Spaced Repetition
- [x] Build multiple-choice quiz interface
- [x] Implement pass/fail logic (80% threshold to pass)
- [x] Lock next topic until current quiz is passed
- [x] Implement SM-2 spaced repetition algorithm for card scheduling
- [x] Surface weak cards more frequently based on performance history

## Phase 6: Gamification Layer
- [x] XP points awarded for flashcard reviews and quiz completions
- [x] Daily streak tracking (consecutive study days)
- [x] User level system based on total XP
- [x] Achievement badges (First Pass, 7-Day Streak, Subject Master, etc.)
- [x] Leaderboard showing top students by XP

## Phase 7: Progress Dashboard & Analytics
- [x] Dashboard showing % mastered per subject
- [x] Performance analytics vs class average per topic
- [x] Quiz history with score tracking

## Phase 8: AI Chatbot
- [x] AI chatbot interface for medical concept Q&A
- [x] Context-aware responses using LLM
- [x] Suggested questions for quick start

## Phase 9: Audio Recording & Transcription
- [x] Audio recording button on flashcard screen
- [x] Upload audio to storage and transcribe via Whisper API
- [x] Display transcription as text answer for review

## Phase 10: Tests, Checkpoint & Delivery
- [x] Write vitest unit tests for core backend procedures (13 tests passing)
- [x] Mobile-responsive design throughout
- [x] Save checkpoint and deliver live preview

## Bug Fixes
- [x] Fix setState-during-render error on Home page (navigation called during render instead of in useEffect)

## Design Redesign (ecompayouts.com inspired)
- [x] Redesign global CSS: light white background, medical blue accent, clean typography
- [x] Redesign Home landing page layout and style
- [x] Update AppLayout nav and all inner pages to light theme
- [x] Fix setState-during-render bug in Home.tsx (navigate in render)

## Content Update (MCAT + Step 2 CK only)
- [x] Replace exams in DB to only show MCAT and USMLE Step 2 CK
- [x] Seed MCAT subjects from uploaded PDF curriculum (Biology, Biochemistry, General Chemistry, Organic Chemistry, Physics, Psychology/Sociology, CARS)
- [x] Update Dashboard UI to show only 2 exam cards

## Content Upload (from PDFs)
- [x] Parse MCAT_Week_1_App-Ready_Content.pdf and extract flashcards + quiz questions
- [x] Parse mcat_all_topics_content.md.pdf and extract flashcards + quiz questions
- [x] Map all content to correct topic IDs in the database
- [x] Bulk-insert all flashcards and quiz questions

## Content Upload (mcat_master_final.md)
- [x] Load 501 flashcards and 290 quiz questions from mcat_master_final.md into correct topics

## Gen Z Redesign (Instagram-worthy)
- [x] Redesign global CSS: dark base, electric violet/purple gradient, neon green accents, bold rounded fonts
- [x] Redesign Home landing page with bold Gen Z hero, glassmorphism cards, and vibrant CTAs
- [x] Redesign AppLayout nav with dark glassmorphism style
- [x] Redesign Dashboard with vibrant stat cards, glowing XP bar, and bold exam cards

## Medical Color Redesign + Progress Bar
- [x] Redesign CSS: white/light background, medical teal/cyan primary, clean blue accents — modern but clinical
- [x] Add overall topic progress bar to Dashboard (X of Y topics mastered across all subjects)
- [x] Add per-subject progress bar on ExamPage subject cards
- [x] Add per-topic progress bar on SubjectPage topic list
- [x] Update all pages to match new medical palette
- [x] Remove all Gen Z references from copy — keep language professional and med-student focused

## UI Tweaks
- [x] Make stat card numbers bold on Dashboard (XP, Level, Streak, Topics Passed)

## Content Upload (mcat_weeks1_2_FINAL.md)
- [x] Parse and load 14 topics × 100 flashcards + 100 quiz questions (1,400 + 1,398 total) from mcat_weeks1_2_FINAL.md

## Content Upload (mcat_weeks3_4_master.md)
- [x] Parse and load 8 topics × 100 flashcards + 100 quiz questions (800 + 797 total) from mcat_weeks3_4_master.md

## Design Fixes (Mar 2026)
- [x] Remove audio recording button from FlashcardsPage
- [x] Persist flashcard position per topic so users resume where they left off after logout/re-login
- [x] Add 'Continue where you left off' section to Dashboard homepage (last-studied topic with direct resume link)
- [x] Add progress bar to exam cards on Dashboard (% topics passed per exam)
- [x] Add progress bar to subject cards on ExamPage (% topics passed per subject)
- [x] Make 'CONTINUE WHERE YOU LEFT OFF' label bold and clearly visible on the Dashboard banner
- [x] Add a large overall exam progress bar to the ExamPage header (total topics passed across all subjects)

## Content Upload (mcat_weeks5_6_master.md)
- [x] Parse and load all 9 topics × 100 flashcards + ~98 quiz questions (900 + 885 total) from mcat_weeks5_6_master.md

## Emotional Design Improvements (Video Learnings)
- [x] Confetti burst animation when all flashcards in a topic are completed
- [x] Floating "+XP" number animation when earning XP
- [x] Card glow + bounce on 'Got It' button click
- [x] Smooth slide/fade transition between flashcards (no jarring jumps)
- [x] Green glow + checkmark on correct quiz answer, red shake on wrong
- [x] Subtle pulse/glow animation on the 'Continue where you left off' banner
- [x] 'Keep going' auto-suggest next topic after completing a deck
- [x] Variable bonus XP reward reveal after topic completion (surprise element)

## XP & Sound Fixes (Mar 2026)
- [x] Fix XP counter in nav bar not updating live after flashcard reviews (invalidate gamification.stats)
- [x] Award XP for correct quiz answers (3 XP per correct answer + completion bonus)
- [x] Add sound effects: Got It chime, still learning buzz, card flip pop, quiz correct ding, quiz wrong thud, deck complete fanfare

## Content Upload (mcat_weeks9_11_master.md)
- [x] Parse and load 6 new topics from mcat_weeks9_11_master.md (2 already existed) — DB now at 55 topics, 4,903 FC, 3,944 Q

## Gamification Upgrade (All 10 Features — Mar 2026)

### Tier 1 — Core Addiction Loop
- [x] Streak flame that grows with streak length + dramatic "flame out" animation on miss
- [x] Streak freeze item earnable with XP (protects streak for 1 missed day) — buy in Profile page for 100 XP
- [x] Spaced Repetition System (SRS) — SM-2 algorithm tracking card difficulty, "Due Today" queue on Dashboard
- [x] Daily Challenge — locked 10-question quiz, resets every 24h, bonus XP multiplier shown on Dashboard
- [x] XP Combo Multiplier — 5 correct flashcard answers in a row triggers 2x XP "Hot Streak" overlay with fire effect

### Tier 2 — Social / Competitive
- [x] Weekly leaderboard with resets every Monday + Diamond/Gold/Silver/Bronze league tiers (Leaderboard page)
- [x] Meaningful badges: subject-specific, behavioral (Night Owl, Speed Demon), milestone — categorized in Profile
- [x] Study Battles — placeholder shown in nav (requires 2 users to be fully functional)

### Tier 3 — Depth / Mastery
- [x] Mastery Rating per topic (0–100 score, decays over time if not reviewed) — shown in Profile weak topics
- [x] Boss Battles — 30-question mega-quiz on SubjectPage (unlocks at 50% progress), 400+ XP reward
- [x] AI Tutor wired to weak spots — ChatPage now shows your lowest-scoring topics as quick-start prompts

## Study Battles (Direct User vs User)
- [x] Add battle_rooms and battle_answers tables to schema + migrate
- [x] Backend: create challenge, join battle, submit answers, compute result, transfer XP
- [x] BattlesPage: lobby showing open challenges + active battles
- [x] Challenge flow: pick topic, set XP wager, share invite link or challenge from leaderboard
- [x] Live battle UI: both users answer same 10 questions, see opponent progress in real-time (polling)
- [x] Result screen: winner/loser declared, XP transferred, rematch button
- [x] Add Battles nav link in AppLayout

## Battle Enhancements
- [x] Challenge button on Leaderboard row -> pre-fills BattlesPage create flow with opponent context
- [x] Owner notification when opponent joins a battle (notifyOwner call in join mutation)
- [x] Per-question countdown timer (30s) in live battle UI -- auto-submits on timeout

## Round 3 Improvements
- [x] Battle rematch shortcut -- pre-fills same topic and wager on result screen
- [x] Battle history on Profile page -- win/loss record and recent battles
- [x] 30-second countdown timer on Boss Battle questions

## Auto-Seeding & Decay
- [x] Daily Challenge auto-seeding -- picks 10 random questions each day, runs on server start + midnight cron
- [x] Admin page to view today's daily challenge questions and trigger manual reseed
- [x] Mastery XP decay -- reduces masteryScore by 5 pts/day for topics not reviewed in 7+ days
- [x] Decay runs on server start + nightly cron, visible on Profile mastery section

## Remove Streak Freeze Feature
- [x] Remove streakFreezes column from users schema + DB migration
- [x] Remove buyStreakFreeze and updateStreakWithFreeze helpers from db.ts
- [x] Remove buyStreakFreeze procedure from routers.ts
- [x] Remove freeze UI from Dashboard, ProfilePage, AppLayout

## Passages Feature
- [x] Parse all 3 passage files (bio_biochem, chem_phys, psych_soc_cars)
- [x] DB schema: passages, passage_questions, passage_attempts tables
- [x] Backend: getPassagesByTopic, getPassageWithQuestions, recordPassageAttempt helpers
- [x] tRPC procedures: passages.list, passages.get, passages.complete
- [x] TopicPage: Passages card as 3rd study path step (locked until Quiz ≥ 80%)
- [x] PassagesListPage: shows 3 passages with difficulty badges and completion status
- [x] PassageReaderPage: passage text + one-at-a-time questions + answer feedback + score summary + XP award
- [x] Routes: /passages and /passages/:passageIndex added to App.tsx
- [x] Seeded 128 passages with 906 questions across 34 topics
- [x] Zero TypeScript errors, 14 tests passing

## Passage Improvements
- [x] Passage progress bar on TopicPage Passages card (e.g. "2/3 passages completed")
- [x] Passages stats section on ProfilePage (total completed, avg score, perfect count)
- [x] Boss Battle unlock requires all 3 passages completed per topic in subject

## New Improvements (Mar 2026)
- [x] Admin role-gating: only users with role=admin can access /admin (backend procedures + frontend nav)
- [x] Passage retry: add Retry button on passage score summary to redo the same passage
- [x] Daily Challenge streak badge: award special badge for completing Daily Challenge 7 days in a row

## Instagram Profile Connect (Gen Z Feature)
- [x] Add instagramHandle column to users table + DB migration
- [x] Backend: updateProfile procedure to save instagramHandle
- [x] Backend: auth.me returns instagramHandle
- [x] ProfilePage: sleek Gen Z Instagram connect card (gradient border, IG icon, handle display + edit)
- [x] Show IG handle as clickable link to instagram.com/handle on profile

## Social Features Expansion
- [x] Add twitterHandle and linkedinHandle columns to users table + DB migration
- [x] Backend: updateSocialLinks procedure (twitter + linkedin)
- [x] Backend: public profile query (getPublicProfile by username/openId)
- [x] Backend: leaderboard returns instagramHandle per user
- [x] ProfilePage: Twitter/X and LinkedIn social cards (same gradient-border style)
- [x] LeaderboardPage: show IG icon + handle next to each student row
- [x] Public profile page at /u/:username (stats, badges, social links, share button)
- [x] Add Share Profile button on ProfilePage linking to /u/:username

## Social Features v2
- [x] Add username column to users table (unique, nullable) + DB migration
- [x] Backend: setUsername procedure (validate uniqueness, alphanumeric + hyphens)
- [x] Backend: getPublicProfile by username slug (fallback to numeric id)
- [x] ProfilePage: username editor card
- [x] ProfilePage: profile completion progress bar (avatar placeholder, username, IG, Twitter, LinkedIn, streak)
- [x] DB schema: user_follows table (followerId, followingId)
- [x] Backend: follow/unfollow procedures
- [x] Backend: getFollowing list, getFollowers count
- [x] Backend: friendsLeaderboard procedure (only users the current user follows)
- [x] LeaderboardPage: Friends tab (shows following leaderboard)
- [x] PublicProfilePage: Follow/Unfollow button
- [x] PublicProfilePage: use /u/:username slug (fallback to /u/:id)
- [x] Share Profile button uses username slug if set

## Social Features v3
- [x] Backend: getFollowerIds helper to check mutual follows
- [x] Backend: friendsLeaderboard includes isMutual flag per entry
- [x] Backend: publicProfile returns isMutual flag
- [x] Friends leaderboard: show "Mutual" badge on rows where follow is mutual
- [x] PublicProfilePage: show "Follows you back" badge when mutual
- [x] Backend: follow procedure notifies owner when the followed user is the owner
- [x] LeaderboardPage: search bar to filter by name or @username across all tabs
- [x] Backend: searchUsers procedure (name or username, returns top 10)

## Social Features v4
- [x] DB: study_groups table (id, name, description, creatorId, createdAt)
- [x] DB: group_members table (groupId, userId, joinedAt, role: owner/member)
- [x] DB: group_messages table (id, groupId, userId, content, createdAt)
- [x] DB: user_activity table (id, userId, type, payload JSON, createdAt)
- [x] Backend: createGroup, listMyGroups, getGroupDetail, inviteMember, leaveGroup procedures
- [x] Backend: sendGroupMessage, getGroupMessages procedures
- [x] Backend: getGroupLeaderboard procedure
- [x] Backend: logActivity helper (called on badge earn, level up, streak, topic pass)
- [x] Backend: getUserActivity procedure (public feed)
- [x] Backend: getFollowSuggestions procedure (users with shared topic progress)
- [x] StudyGroupsPage: group list, create group modal, group detail with chat + leaderboard tabs
- [x] ProfilePage: activity feed section (own profile)
- [x] PublicProfilePage: activity feed section
- [x] LeaderboardPage Friends tab: follow suggestions when friend list is sparse
- [x] App.tsx: /groups route + nav link

## Social Features v5
- [x] DB: add inviteToken, isPublic, maxMembers columns to study_groups + migration
- [x] Backend: generateInviteToken procedure (creates/refreshes token)
- [x] Backend: joinByToken procedure (validates token, enforces maxMembers cap)
- [x] Backend: browsePublicGroups procedure (lists public groups with member counts)
- [x] Backend: wire logActivity into checkAndAwardBadges (badge_earned events)
- [x] Backend: wire logActivity into addXPWithCombo level-up detection (level_up events)
- [x] Backend: wire logActivity into topic pass (topic_passed events)
- [x] Backend: wire logActivity into streak update (streak events)
- [x] StudyGroupsPage: Copy invite link button inside group detail header
- [x] StudyGroupsPage: Browse tab showing public groups with join button
- [x] StudyGroupsPage: /groups/join?token=... route that auto-joins and redirects
- [x] StudyGroupsPage: group settings (toggle public/private, set max members) for owner

## Group Features v2
- [x] DB: add pinnedMessage + pinnedAt columns to study_groups + migration
- [x] DB: add group_sessions table (groupId, startedAt, durationMinutes, startedBy) + migration
- [x] Backend: pinAnnouncement procedure (owner only — sets pinnedMessage on group)
- [x] Backend: unpinAnnouncement procedure (owner only)
- [x] Backend: startSession / endSession / getActiveSession procedures
- [x] StudyGroupsPage: pinned announcement banner at top of chat (dismissible for non-owners, editable for owner)
- [x] StudyGroupsPage: owner "Pin message" button in chat (pins any sent message or custom text)
- [x] StudyGroupsPage: Pomodoro timer in group header (25 min countdown, visible to all, start/stop for owner)
- [x] StudyGroupsPage: session timer auto-polls every 5s to stay in sync across members

## Group Features v3
- [x] DB: add topicOfWeekId (nullable FK to topics) to study_groups + migration
- [x] DB: add group_announcement_reactions table (groupId, userId, emoji) + migration
- [x] Backend: setTopicOfWeek procedure (owner only, nullable — can clear it)
- [x] Backend: getGroupSessionHistory procedure (list completed sessions for a group)
- [x] Backend: getWeeklySessionCount procedure (sessions this week per group)
- [x] Backend: addReaction / removeReaction procedures for pinned announcement
- [x] Backend: getAnnouncementReactions procedure
- [x] StudyGroupsPage: group card in My Groups list shows topic of week badge (optional)
- [x] StudyGroupsPage: Settings panel — optional topic of week picker (searchable dropdown, clearable)
- [x] StudyGroupsPage: leaderboard tab shows "Sessions this week: N" stat at top
- [x] StudyGroupsPage: pinned announcement banner shows emoji reaction row (👍❤️🔥💪) with counts
- [x] StudyGroupsPage: members can tap a reaction to toggle it on/off

## Group Features v4
- [x] DB: group_challenges table (id, groupId, topicId, createdBy, questionIds JSON, deadline, createdAt)
- [x] DB: group_challenge_answers table (id, challengeId, userId, answers JSON, score, completedAt)
- [x] DB: group_xp table (id, groupId, totalXp, updatedAt) + group_xp_log (groupId, userId, amount, reason, createdAt)
- [x] Backend: createGroupChallenge, getActiveGroupChallenge, submitGroupChallengeAnswer, getGroupChallengeResults procedures
- [x] Backend: addGroupXP helper (called when members earn XP), getGroupXP, getGroupXPMilestones procedures
- [x] Backend: weeklyRecapCron — runs every Monday, posts recap message to each group's chat
- [x] StudyGroupsPage: Challenge tab — shows active challenge quiz or launch panel (owner), results leaderboard after deadline
- [x] StudyGroupsPage: Group XP bar in group detail header (progress toward next milestone)
- [x] StudyGroupsPage: Milestone badge unlock notification in chat when group hits XP milestone
- [x] StudyGroupsPage: Weekly recap messages appear in chat as a special styled system message

## Big Feature Batch (17 Features)

### Group / Challenge
- [x] Challenge notifications: notify group members when owner creates a new challenge
- [x] Past challenges history tab in Challenge view (list of past challenges + results)
- [x] Challenge rematch: owner can clone a past challenge with a new deadline
- [x] Group milestone leaderboard: Groups tab on Leaderboard page ranking groups by total XP

### Gamification Badges
- [x] "On Fire" badge: win 3 study battles in a row
- [x] "Perfect Week" badge: complete Daily Challenge every day for 7 days straight
- [x] "Night Owl" badge: study (flashcard/quiz) after midnight
- [x] "Early Bird" badge: study before 7am
- [x] Boss Battle global leaderboard: top scores per subject on SubjectPage

### Profile / Social
- [x] Profile views counter: track + display how many times public profile was viewed
- [x] "Recently active" green dot: users active in last 24h shown on leaderboard + public profiles
- [x] Endorsements: friends can give a one-tap "Great study partner" endorsement on public profile
- [x] Profile bio / tagline: short free-text field (e.g. "MS3 at NYU, aiming for Cardiology")

### Study UX
- [x] Bookmarks: bookmark any flashcard or question; Bookmarks page accessible from Dashboard
- [x] Notes on flashcards: add personal text note to any card (visible only to you)
- [x] Weak topic digest: weekly notification listing user's 3 weakest topics
- [x] Passage difficulty rating: rate passage Easy/Medium/Hard after completing; show community badge

### Admin
- [x] Admin bulk question editor: edit/delete questions from Admin page without touching DB directly

## Trivia Crack / Strava-Inspired Features

### Social & Feed
- [x] Study Feed: social feed showing friends' study activity (flashcards, quizzes, badges, streaks)
- [x] Study Kudos: one-tap kudos (🔥💪🧠) on any feed item
- [x] Asymmetric follow: follow any user without requiring mutual follow-back (already partial — verify feed shows non-mutual follows)

### Leaderboards & Competition
- [x] Topic Segment Leaderboards: per-topic weekly accuracy leaderboard (auto-ranked when you study)
- [x] Two-tier leaderboard: "Top Score" (accuracy) + "Most Dedicated" (volume) per subject
- [x] Personal Best per topic: track and display best accuracy per topic, show delta each session

### Mastery & Progress
- [x] Subject Mastery Crowns: crown earned at ≥80% accuracy over ≥50 questions per subject; crown shelf on profile
- [x] Question Quality Ratings: thumbs up/down after answering; low-rated questions flagged for admin

### Discovery & Fun
- [x] Spin-the-Wheel Daily Challenge: random subject + 5-question set, small XP bonus
- [x] Community Question Submissions: users submit MCAT questions, others vote, top ones promoted to official bank

### Battles
- [x] Async Battle Mode: challenge a friend, they have 24h to complete their side, notification on result

### Reports
- [x] Monthly Report Card / Wrapped: beautiful monthly summary (questions, accuracy by subject, XP, badges, battles, streak)

## Bug Fixes (Mar 2026)
- [x] FlashcardsPage: deck shows 0 cards and Restart button does nothing
- [x] QuizPage: "No questions available" when navigating from flashcard completion screen

## SM-2 Spaced Repetition (Full Implementation)
- [x] Add getDueCards procedure to tRPC flashcards router (returns due cards across all topics for user)
- [x] Add getDueCardsForTopic procedure (due cards within a specific topic)
- [x] Add dueCount to gamification.stats response
- [x] Dashboard: show "Due Today" card with count and link to review queue
- [x] FlashcardsPage: add "Review Due Cards" mode (shows only SRS-due cards, sorted by urgency)
- [x] FlashcardsPage: show SRS metadata on each card (interval, next review, ease)
- [x] FlashcardsPage: quality rating buttons (Easy/Good/Hard/Again) instead of binary Know/Don't Know
- [x] SRS review page at /review (cross-topic due card queue)

## Weekly Email Digest
- [x] Add emailOptIn column to users table + DB migration
- [x] Backend: generateWeeklyDigest helper (compiles stats for a user)
- [x] Backend: weeklyDigestCron — runs every Monday, sends digest to opted-in users via notifyOwner
- [x] ProfilePage: email digest opt-in toggle card
- [x] Backend: updateEmailPrefs procedure (toggle opt-in)

## Streak Recovery Mechanic
- [x] DB: add streakBrokenAt (nullable timestamp) to users table + migration
- [x] Backend: updateStreak detects broken streak and sets streakBrokenAt instead of zeroing immediately
- [x] Backend: recoverStreak procedure — available within 24h of break, requires completing a double session (20+ flashcards or 2 quizzes)
- [x] Dashboard: show "Recover your streak!" banner when streakBrokenAt is within 24h
- [x] Dashboard: recovery progress indicator (e.g. "10/20 cards reviewed")
- [x] On recovery completion: restore streak, clear streakBrokenAt, award bonus XP

## SRS Progress Visualization
- [x] FlashcardsPage: show "Next review in X days" label after rating a card (computed from SM-2 interval)
- [x] SRSReviewPage: show "Next review in X days" label after rating each card
- [x] ProfilePage: review activity heatmap (last 12 weeks, colored by cards reviewed per day)
- [x] Backend: getReviewHeatmap procedure (daily review counts for last 84 days)

## Daily In-App Due-Card Badge + Push Notifications
- [x] AppLayout nav: show red badge count on "Study" link when dueCount > 0
- [x] DB: add pushSubscription (nullable JSON) to users table + migration
- [x] Backend: savePushSubscription procedure (stores Web Push subscription object)
- [x] ProfilePage: "Enable due-card reminders" toggle (requests browser Notification permission)
- [x] DueCardNotifier: fires in-app toast on app load when user has due cards + reminders enabled

## Step 2 CK Coming Soon + Exam Countdown Timer
- [x] Mark Step 2 CK as "Coming Soon" on Dashboard exam cards and ExamPage (locked/greyed with badge)
- [x] DB: add examDate (nullable date string) to users table + migration
- [x] Backend: setExamDate procedure (save/clear exam date)
- [x] Dashboard: exam countdown banner ("X days until your MCAT") when examDate is set
- [x] ProfilePage: exam date picker card (set/clear exam date)

## UI Fixes (Mar 5)
- [x] Flashcard rating: collapse 4 buttons (Again/Hard/Good/Easy) to 2 (Struggled / Got It)
- [x] Sidebar nav: redesign with grouped sections and submenus (Study, Community, Progress, Admin)
- [x] Spin & Study: fix white-on-white text (replaced all text-white with text-foreground)

## Mobile Layout Fixes
- [x] FlashcardsPage: fix card overflow on mobile (font size, card height, button visibility)
- [x] SRSReviewPage: same mobile fixes as FlashcardsPage
- [x] QuizPage: audit for mobile overflow issues (no issues found — already responsive)
- [x] App-wide: overflow-x-hidden on body, CSS grid layout for flashcard 3D flip (no more fixed heights)

## Peer Flashcard Deck Sharing
- [x] DB: shared_decks table (id, topicId, creatorId, shareToken, title, description, cardCount, createdAt)
- [x] Backend: createDeckShare procedure (generates share token for a topic's flashcards)
- [x] Backend: getDeckByToken procedure (public — returns deck metadata + cards)
- [x] Backend: importDeck procedure (protected — copies cards into user's SRS queue)
- [x] FlashcardsPage: "Share Deck" button that generates a shareable link
- [x] SharedDeckPage at /deck/:token (preview deck, import button)
- [ ] StudyGroupsPage: "Share Deck" button inside group detail to share to group chat (deferred)

## Daily Challenge Mobile Layout Fix
- [x] DailyChallengePage: audit and fix font sizes, padding, card overflow on mobile (already using p-4 sm:p-6 responsive padding)
- [x] DailyChallengePage: ensure question card and answer buttons stay on screen at 390px width (verified — no overflow)

## Share Deck to Group Chat
- [x] Backend: shareDeckToGroup procedure — posts a special "deck_share" message to a group's chat with the share token
- [x] StudyGroupsPage: "Share Deck" button in group detail header/chat area — opens topic picker modal
- [x] Group chat: render deck_share messages as a special card (deck title, card count, "Import" button)

## Weak-Area Diagnostic Engine
- [x] Backend: getWeakAreaStats procedure — accuracy per topic from existing quiz_attempts, sorted ascending
- [x] Backend: getFocusZone procedure — top 3 weakest topics
- [x] Backend: getWeakAreaDrillQuestions — returns 10 questions from weakest topics
- [x] Dashboard: Weak-Area card showing top 3 weak sub-topics with accuracy bars
- [x] Dashboard: "Fix My Weak Areas" button launching a targeted 10-question drill modal
- [x] Drill modal: full quiz UI with answer reveal, explanation, and results screen

## Score Predictor
- [x] Backend: getScorePrediction procedure — computes projected MCAT band from quiz accuracy, SRS retention, daily challenge trends, days to exam
- [x] Dashboard: Score Predictor widget showing projected band (e.g. "508–513") with confidence bar
- [x] Widget: section breakdown (B/B, C/P, P/S, CARS) with per-section accuracy
- [x] Widget: shown only when user has enough data (≥20 questions answered)

## Score Predictor History Graph
- [x] DB: score_prediction_snapshots table (userId, composite, bandLow, bandHigh, snapshotDate)
- [x] Backend: saveScoreSnapshot — called after quiz completion, stores today's composite if not already stored
- [x] Backend: getScoreHistory — returns last 30 daily snapshots for the user
- [x] Dashboard: replace static confidence bar with a 30-day trend line chart (Recharts AreaChart)
- [x] Chart: shows composite score over time with band shading, only visible when ≥3 snapshots exist; fallback bar shown otherwise

## Weak-Area Drop Notifications
- [x] Backend: after saveQuizAttempt, compute new topic accuracy; if it drops below 50%, return a warning flag in the quiz result
- [x] QuizPage / quiz completion handler: read the flag and fire a sonner toast with topic name, new accuracy, and "Drill Now" button
- [x] "Drill Now" toast action: navigates to /dashboard?drill=1 which auto-opens the WeakAreaDrillModal via useEffect

## Score Predictor Section Drill-Down
- [x] Backend: getSectionDrillQuestions(sectionName, count) — returns 10 random questions from topics mapped to the given MCAT section
- [x] Dashboard: section cards in Score Predictor widget become clickable buttons with hover "Drill →" hint
- [x] Dashboard: SectionDrillModal — per-section color theme, accuracy context in header, full quiz flow
- [x] Modal header shows section name and current accuracy

## Weekly Score Digest
- [x] Backend: generateWeeklyDigestForUser enriched with projected MCAT band via getScorePrediction
- [x] Server: cron job updated to run every Sunday at 8am UTC (was Monday 9am)
- [x] Notification content: projected MCAT band, top 3 weak areas, streak, due cards, days to exam

## Score Predictor Enhancements
- [x] Section drill history: save section drill scores as score_prediction_snapshots with sectionName tag
- [x] Score Predictor breakdown modal: clicking composite band opens full-screen modal with per-section trend lines
- [x] Score trajectory milestone alerts: toast when projected composite crosses 500, 505, 510, 515, 520 for first time

## Flashcard Enhancements
- [x] SRS difficulty override: "Too Easy" (quality=5) / "Too Hard" (quality=1) buttons on flashcard flip
- [x] Flashcard image support: frontImageUrl/backImageUrl columns added, rendered in flip UI
- [x] Custom deck builder: create/edit/delete personal decks with add card interface at /my-decks
- [x] Flashcard search: full-text search across all flashcards at /flashcard-search

## Quiz Enhancements
- [x] Timed quiz mode: optional 90s countdown per question with visual clock, auto-advance on timeout
- [x] Quiz review mode: "Review Mistakes" button after quiz replays wrong answers with explanations
- [x] Passage-based question support: passage text rendered above questions that have a passageId
- [x] Adaptive quiz difficulty: bias toward hard questions when topic accuracy > 80% after 3+ attempts

## Social Enhancements
- [x] Group leaderboard: weekly XP rankings tab inside study group detail
- [x] Group study challenges: admin posts challenge with target + shared progress bar for all members
- [x] Public profile page: /u/:username showing XP, level, badges, streak, exam countdown (opt-in)

## Engagement Enhancements
- [x] Streak rescue reminder: in-app toast at 8pm if no SRS/quiz activity that day
- [x] Badge unlock celebration: full-screen confetti animation on badge earn

## Admin Enhancements
- [x] Admin panel tabs: System, Questions, Flashcards, CSV Import
- [x] Admin question editor: add/edit/delete quiz questions per topic
- [x] Admin flashcard editor: add/edit/delete flashcards per topic with image URL support
- [x] Content import via CSV: bulk-upload questions or flashcards from CSV file or paste

## Exam Countdown Redesign
- [x] Move exam countdown to the very top of the Dashboard (above the welcome banner)
- [x] Redesign as a live D:H:M:S ticker using setInterval, updating every second
- [x] Show days, hours, minutes, seconds in individual labeled boxes
- [x] Teal gradient background (>30 days), amber (≤30 days), red (≤7 days), red-orange (exam day)

## Practice Exams Feature
- [x] DB: practice_exam_attempts table (userId, examId, status, answers JSON, flaggedQuestions JSON, sectionTimeRemaining JSON, startedAt, completedAt, scoreReport JSON, pausedAt)
- [x] 15 exam JSON files served from server/data/exams/
- [x] Backend: startExam / resumeExam procedure
- [x] Backend: autoSaveAnswers procedure (auto-save every 30s)
- [x] Backend: completeExam procedure (compute score report, award XP + badges)
- [x] Backend: getExamAttempt procedure
- [x] Backend: getAllAttempts procedure (for landing page grid)
- [x] /practice-exams landing page — 15 exam cards grid with status, best score, score trend chart
- [x] /practice-exams/:examId/take — full timed exam UI (section timer, question navigator, passage rendering, auto-save, pause, section break screens)
- [x] /practice-exams/:examId/results — score report (composite, section breakdown, topic accuracy, question review with explanations, weak-area CTA)
- [x] Nav: Practice Exams added to Study group in AppLayout
- [x] Dashboard: dark Practice Exams CTA card between Daily Challenge/AI Tutor and Weak-Area Diagnostic
- [x] XP: 500 XP for first exam, 250 XP for subsequent
- [x] Badges: "Test Day Ready" (1st exam), "Exam Warrior" (5 exams), "Exam Master" (15 exams)

## Onboarding Wizard & Adaptive Study Plan

### DB Schema
- [ ] study_plans table (id, userId, examDate, targetScore, diagnosticResults JSON, userAvailability JSON, isActive, createdAt)
- [ ] study_plan_tasks table (id, planId, scheduledDate, taskType, contentId, status, completedAt, sortOrder)
- [ ] Add onboardingCompleted boolean column to users table
- [ ] Add diagnosticResults JSON column to users table

### Backend
- [ ] loadDiagnosticQuestions helper — reads diagnostic_questions.json
- [ ] generateStudyPlan helper — prioritizes topics by diagnostic weakness, distributes across weeks, anchors practice exams
- [ ] savePlan / getActivePlan / recalculatePlan / markTaskComplete helpers
- [ ] tRPC: onboarding.getDiagnosticQuestions, onboarding.completeOnboarding
- [ ] tRPC: studyPlan.getActivePlan, studyPlan.recalculate, studyPlan.moveTask, studyPlan.getWeeklyView

### Onboarding UI (5-screen modal wizard)
- [ ] Screen 1: Exam date picker + "Haven't scheduled yet" checkbox
- [ ] Screen 2: Target score slider (472–528) with milestone markers
- [ ] Screen 3: 20-question diagnostic exam (no timer, passage-based CARS)
- [ ] Screen 4: Diagnostic results (4 section progress bars) + study availability (hours/day + days/week toggles)
- [ ] Screen 5: Study plan preview (4-week timeline + key stats + "Start Studying" CTA)
- [ ] Gate: show onboarding modal on first login (onboardingCompleted = false)

### Study Plan Page (/study-plan)
- [ ] Calendar/timeline view showing tasks by week
- [ ] Drag-and-drop rescheduling
- [ ] Behind/ahead schedule status banner
- [ ] At-risk topics highlighted in amber
- [ ] Nav link: Study → Study Plan

### Dashboard Integration
- [ ] "Today's Tasks" widget on Dashboard showing today's scheduled tasks
- [ ] Mark task as done button on each task card

## Onboarding Wizard & Adaptive Study Plan

### DB Schema
- [ ] study_plans table (id, userId, examDate, targetScore, diagnosticResults JSON, userAvailability JSON, isActive, createdAt)
- [ ] study_plan_tasks table (id, planId, scheduledDate, taskType, contentId, status, completedAt, sortOrder)
- [ ] Add onboardingCompleted boolean column to users table

### Backend
- [ ] loadDiagnosticQuestions helper
- [ ] generateStudyPlan helper (prioritize by diagnostic weakness, distribute topics, anchor exams)
- [ ] savePlan / getActivePlan / recalculatePlan / markTaskComplete helpers
- [ ] tRPC: onboarding.getDiagnosticQuestions, onboarding.completeOnboarding
- [ ] tRPC: studyPlan.getActivePlan, studyPlan.recalculate, studyPlan.moveTask, studyPlan.getWeeklyView

### Onboarding UI (5-screen modal wizard)
- [ ] Screen 1: Exam date picker + checkbox
- [ ] Screen 2: Target score slider (472-528) with milestones
- [ ] Screen 3: 20-question diagnostic exam (no timer, passage-based CARS)
- [ ] Screen 4: Diagnostic results + study availability (hours/day + days/week)
- [ ] Screen 5: Study plan preview (4-week timeline + Start Studying CTA)
- [ ] Gate: show onboarding modal on first login (onboardingCompleted = false)

### Study Plan Page (/study-plan)
- [ ] Calendar/timeline view showing tasks by week
- [ ] Drag-and-drop rescheduling
- [ ] Behind/ahead schedule status banner
- [ ] Nav link: Study -> Study Plan

### Dashboard Integration
- [ ] Today Tasks widget showing today scheduled tasks from plan
- [ ] Mark task as done button on each task card

## Study Plan Enhancements
- [x] Drag-and-drop rescheduling on weekly calendar view
- [x] Score trend chart (Recharts) on Study Plan page
- [x] Regenerate Plan button with confirmation modal and backend support

## Master New Features (Mar 2026 — All Suggestions)

### Practice Exam Enhancements
- [x] Pause/resume mid-exam (timer persists, answers saved, resume button on dashboard)
- [x] Section radar chart on exam results page (CP/CARS/BB/PS vs national average)
- [x] Score trend line chart on Practice Exams landing page (composite score across all attempts)
- [x] Exam comparison view on results page (side-by-side vs previous attempt: improved/regressed questions)

### Study Plan Improvements
- [x] Topic deep-link from calendar tasks (navigate to /exam/:slug/subject/:slug/topic/:id/flashcards)
- [x] Adaptive overdue rescheduling in recalculatePlan (push overdue tasks to nearest future free day)
- [x] Study plan milestone notifications at 25%, 50%, 75%, 100% completion

### Dashboard Additions
- [x] Weekly study hours bar chart (sessions tracked per day, displayed as bar chart on Dashboard)
- [x] Study session tracking (log session start/end per topic/exam action for hours chart)

### Gamification
- [x] XP Shop: cosmetic profile themes and avatar frames purchasable with XP
- [x] Referral badge system (unique badge when invited friend completes onboarding)
- [x] Monthly leaderboard reset ceremony (animated season-end screen with rank + league promotion/demotion)

### Content Tools
- [x] Content flagging: students flag flashcards/questions as incorrect from study/quiz UI
- [x] Admin flag review queue: admin sees flagged items, can dismiss or edit+resolve

## Launch Readiness Checklist (Mar 2026)

### A — Automated Tests
- [x] Onboarding: full 5-step flow test
- [x] Practice exam: start → pause → resume → submit → score accuracy
- [x] Study plan: task completion → milestone trigger → adaptive reschedule
- [x] XP shop: purchase with sufficient XP, insufficient XP, equip item
- [x] Content flagging: flag flashcard, flag question, admin resolve
- [x] Auth: unauthenticated access rejected, admin-only gate enforced

### B — Load Testing
- [x] autocannon load test script at scripts/load-test.mjs (7 endpoints, p95 ≤ 500ms threshold)
- [x] All p95 response times under 500ms (or cache applied)

### C — DB Index Audit
- [x] Index on study_plan_tasks(planId, scheduledDate) + (planId, status)
- [x] Index on content_flags(status) + (userId, contentType, contentId)
- [x] Index on practice_exam_attempts(userId, examId) + (userId, status)
- [x] Migration 0031 applied successfully
- [x] Schema and DB in sync

### D — Empty State Audit
- [x] Dashboard: zero-data welcome banner with 3 CTAs
- [x] Practice Exams: first-attempt encouragement banner
- [x] Study Plan: empty state with Refresh + Dashboard CTAs and stat cards
- [x] Leaderboard: empty states with Start Studying and Browse Groups CTAs
- [x] Profile: badges empty state with Start a Quiz CTA
- [x] XP Shop: "Shop items coming soon!" placeholder when no items
- [x] Admin Flags: table shows empty state when no open flags

### E — Mobile Responsiveness (375px)
- [x] Dashboard (countdown banner, welcome heading, continue banner)
- [x] Weekly calendar (Study Plan) — overflow-x-auto with min-w-[560px]
- [x] Practice exam take page — passage panel capped to max-h-[40vh]
- [x] Exam comparison page — responsive grid
- [x] Radar chart on results page — recharts responsive container
- [x] Profile / XP Shop — grid-cols-2 sm:grid-cols-3 for shop items
- [x] Leaderboard — tier legend grid-cols-2 sm:grid-cols-4

### F — Security Audit
- [x] All protectedProcedures reject unauthenticated (401) — verified in security test suite
- [x] Admin procedures reject role:user (403) — adminProcedure in tRPC core
- [x] Content flagging dedup — CONFLICT thrown on duplicate flag
- [x] XP shop server-side balance guard — purchaseXpShopItem checks xp < item.cost
- [x] No secrets in client bundle — 0 server-only secrets in dist/public/

### G — Manual E2E Walkthrough
- [ ] New user → onboarding → study plan generates
- [ ] Diagnostic questions load (no __dirname error)
- [ ] Practice exam pause/resume across tab close
- [ ] Task complete → XP → milestone toast at 25%
- [ ] XP shop purchase → equipped on profile
- [ ] Flag flashcard → admin sees it → resolve clears it
- [ ] Referral link → friend onboards → badge appears

### H — Pre-Launch Polish
- [x] Page titles on all 32 routes via usePageTitle hook
- [x] 404 page exists with link back to dashboard (NotFound.tsx)
- [x] All placeholder toasts labeled "Feature coming soon"
- [x] pnpm build runs clean — ✓ built in 34.71s, 0 errors

## Audit Fixes (Mar 2026 — Full App Audit)
- [x] Fix __dirname ESM bug in db.ts (loadExamData/loadDiagnosticQuestions)
- [x] Fix /daily-challenge nav link (was pointing to /review, now dedicated DailyChallengePage)
- [x] Create dedicated DailyChallengePage at /daily-challenge route
- [x] Fix "Start Studying" badge button (was navigating to /dashboard, now /exam/mcat)
- [x] Fix XP shop price vs cost field name mismatch in ProfilePage
- [x] Add referral ?ref= URL parameter handling in App.tsx
- [x] Add sound effects to BattlesPage (correct/wrong on answer selection)
- [x] Add sound effects to BossBattlePage (correct/wrong on answer selection)
- [x] Add sound effects to DailyChallengePage (correct/wrong on answer selection)
- [x] Add sound effects to Dashboard DailyChallengeModal (correct/wrong on answer selection)
- [x] Update Home page: scroll-triggered fade-in animations on all 5 sections
- [x] Update Home page: accurate stats (5,473 flashcards, 5,304 questions, 15 practice exams)
- [x] Update Home page: expanded features grid (9 features)
- [x] Update Home page: hover micro-interactions on cards and CTA

## Phase 1 Security Fixes (Mar 2026)
- [x] Server-side XP balance guard: xpShop.purchase now throws BAD_REQUEST (not silent ok:false) on insufficient XP
- [x] Server-side equip guard: xpShop.equip now throws FORBIDDEN (not silent ok:false) on not_owned
- [x] Content flagging dedup: contentFlags.flag now throws CONFLICT (not silent ok:false) on duplicate flag
- [x] Client bundle secret audit: 0 server-only secrets found in dist/public/ bundle
- [x] Security vitest suite: 15 new security tests added (unauthenticated access, balance guard, dedup, admin gate)
- [x] All 79 tests passing, 0 TypeScript errors

## Phase 2 Missing Tests (Mar 2026)
- [x] computeScoreReport: 5 tests (structure, 0% correct range, 100% correct ≥524, section bounds, topic accuracy)
- [x] practiceExamEnhanced pause/resume: 7 tests (auth gates, graceful null on missing attempt, getInProgress, getScoreTrend)
- [x] XP shop full flow: 6 tests (cost field not price, sorted by cost, getMyPurchases, getEquipped, NOT_FOUND on bad itemId, FORBIDDEN on unowned equip)
- [x] loadExamData: all 15 exams load test
- [x] Total tests: 98 passing, 0 TypeScript errors

## Phase 2 Missing Tests (Mar 2026)
- [x] computeScoreReport: 5 tests (structure, 0% range, 100% perfect score, section bounds, topic accuracy)
- [x] practiceExamEnhanced pause/resume: 7 tests (auth gates, graceful null, getInProgress, getScoreTrend)
- [x] XP shop full flow: 6 tests (cost field, sorted, getMyPurchases, getEquipped, NOT_FOUND, FORBIDDEN)
- [x] loadExamData: all 15 exams load test
- [x] Total: 98 tests passing, 0 TypeScript errors

## Phase 3 Empty States (Mar 2026)
- [x] Dashboard: zero-data welcome banner with 3 CTAs (Start MCAT, Flashcards, Practice Exam)
- [x] PracticeExamsPage: first-attempt encouragement banner with Start Exam 1 CTA
- [x] StudyPlanPage: improved empty state with Refresh + Dashboard CTAs and 3 stat cards
- [x] LeaderboardPage: improved empty states with Start Studying and Browse Groups CTAs
- [x] ProfilePage: improved badges empty state with Start a Quiz CTA + navigate import added

## Phase 4 — Mobile Responsiveness (Completed Mar 2026)
- [x] Dashboard countdown banner - reduce font size and padding on mobile (text-4xl sm:text-6xl)
- [x] Dashboard welcome heading - text-2xl sm:text-3xl
- [x] Dashboard continue banner - reduced padding and truncated topic name on mobile
- [x] PracticeExamTakePage passage panel - capped to max-h-[40vh] on mobile so question is visible
- [x] StudyPlanPage weekly calendar - wrapped in overflow-x-auto with min-w-[560px] for horizontal scroll
- [x] AdminPage tab bar - wrapped in overflow-x-auto with min-w-[420px] for horizontal scroll
- [x] ProfilePage passages/battles grid-cols-3 - reduced padding and font size on mobile
- [x] LeaderboardPage tier legend grid-cols-4 - changed to grid-cols-2 sm:grid-cols-4
- [x] AppLayout mobile drawer - already has hamburger menu and full mobile nav

## Phase 5 — Page Titles (Completed Mar 2026)
- [x] Created usePageTitle hook at client/src/hooks/usePageTitle.ts
- [x] Added page titles to all 32 pages (Dashboard, Flashcards, Quiz, Practice Exams, etc.)
- [x] Landing page uses raw title: "MedPass — Ace the MCAT"
- [x] All other pages append " · MedPass" suffix automatically

## Phase 6 — Performance Caching (Completed Mar 2026)
- [x] Added global default staleTime: 2min, gcTime: 5min, refetchOnWindowFocus: false to QueryClient
- [x] Added staleTime: 0 to real-time queries (feed, messages, leaderboard, SRS due cards, spin wheel, today tasks)
- [x] Added staleTime: 10min to slow-changing queries (exams, subjects, topics, flashcards, quiz questions, passages, badges)
- [x] Reduced retry from 3 to 1 for faster error surfacing

## Phase 7 — Content (Mar 2026)
- [x] Audit CARS passages - found 8 topics with only 11 total passages
- [x] Seed 43 new CARS passages across all 8 CARS topics (avg 5-6 per topic)
- [x] Audit USMLE Step 2 CK - found 7 topics with 0 flashcards and 0 questions
- [x] Seed 280 USMLE Step 2 CK flashcards (40 per topic x 7 topics)
- [x] Seed 135 USMLE Step 2 CK quiz questions (15-30 per topic x 7 topics)
- [x] Fix schema mismatch in seed scripts (optionA/B/C/D vs options[] array)

## 8 Missing Features Build (Mar 2026)

### Feature 3 - Test Day Mode
- [x] Add testDayMode column to practice_exam_attempts schema + migration
- [x] Create TestDayModePage.tsx
- [x] Add testDayMode prop to PracticeExamTakePage
- [x] Add pressureReport to completeExamAttempt
- [x] Create TestDayResultsPage.tsx
- [x] Register /test-day routes in App.tsx

### Feature 6 - Explain This to Me
- [x] Add conceptDeepDive tRPC procedure
- [x] Add Why was I wrong button to QuizPage.tsx
- [x] Build ConceptDeepDiveModal component
- [x] Add Why was I wrong to SRSReviewPage and DailyChallengePage
- [x] Add deepDiveCount stat to ProfilePage.tsx

### Feature 7 - Rest Day + Mental Health
- [x] Add rest_days and mental_health_checkins tables + migration
- [x] Add restDay tRPC procedures
- [x] Add mentalHealth tRPC procedures
- [x] Add Rest Day button to Dashboard
- [x] Add weekly Mental Health Check-In card to Dashboard

### Feature 9 - High-Yield Filter
- [x] Add yieldTier column to flashcards and quiz_questions + migration
- [x] Write tag-high-yield-content.mjs script
- [x] Add highYieldOnly param to flashcards, quiz, srs procedures
- [x] Add High-Yield toggle to FlashcardsPage, QuizPage, SRSReviewPage
- [x] Add yield badge to cards and reorder topic list

### Feature 8 - Peer Study Rooms
- [x] Add study_rooms and study_room_members tables + migration
- [x] Add studyRooms tRPC procedures
- [x] Create StudyRoomsPage.tsx
- [x] Add Study Rooms link to AppLayout nav
- [x] Register /study-rooms route in App.tsx

### Feature 11 - Feynman Mode
- [x] Add feynman_attempts table + migration
- [x] Add feynman.submit + feynman.history tRPC procedures
- [x] Create FeynmanPage.tsx with AI scoring
- [x] Add Feynman Mode CTA to TopicPage.tsx

### Feature 12 - My Why Anchor
- [x] myWhy column already in users table
- [x] Add myWhy.get + myWhy.set tRPC procedures
- [x] Create MyWhyPage.tsx with motivational anchor UI
- [x] Add My Why link to AppLayout Progress nav group

### Feature 13 - Retake Prediction Alert
- [x] Add retakePrediction.get tRPC procedure (gap, atRisk, daysToExam, weakestSection)
- [x] Surface Retake Alert on MyWhyPage with goal gap and CTA
- [x] Show score prediction summary on MyWhyPage

### Final Steps
- [x] Write vitest tests for all new procedures (16 new tests, 114 total passing)
- [x] Mobile-responsive design on all new pages
- [x] Save final checkpoint

## 3 New Features (Mar 2026 — Round 2)

### Feature A — Feynman Task Type in Study Plan
- [x] Add "feynman" as a valid taskType in study_plan_tasks schema + migration applied
- [x] Update generateStudyPlan to schedule Feynman tasks for weak topics (diagnostic < 0.6)
- [x] Add feynman task card to StudyPlanPage weekly calendar (violet, Sparkles icon)
- [x] Clicking feynman task navigates to /feynman/:topicId
- [x] markTaskComplete works for feynman task type

### Feature B — Real-Time Peer Study Room Sync
- [x] Add pomodoroEndsAt, currentPhase, breakMinutes, pomodoroRound columns to study_rooms + migration
- [x] Add studyRooms.syncTimer procedure (returns pomodoroEndsAt, currentPhase, memberCount, members)
- [x] Add studyRooms.startBreak procedure (host-only, starts break phase)
- [x] StudyRoomsPage polls syncTimer every 3s when inside a room
- [x] Pomodoro countdown derived from server pomodoroEndsAt (not local state)
- [x] Phase transitions (work → break → idle) auto-advance on server, notified via polling
- [x] Member list and count updates in real-time from syncTimer polling

### Feature C — My Why in Onboarding Wizard
- [x] Add Step 5 "What's Your Why?" screen to OnboardingWizard.tsx (before plan preview)
- [x] Step 5: motivational prompt + textarea + 4 preset why chips + Skip option
- [x] Save myWhy via trpc.myWhy.set mutation (non-blocking, skip allowed)
- [x] totalSteps updated to 6 (progress bar shows correct fraction)

### Final Steps
- [x] Write vitest tests for all 3 new features (16 new tests, 130 total passing)
- [x] Save checkpoint

## 6 High-Impact Improvements (Mar 2026)

### 1 — Score Predictor Dedicated Page
- [x] Create /score-predictor route and ScorePredictorPage.tsx
- [x] Section breakdown: 4 cards (CP, CARS, BB, PS) with predicted score range per section
- [x] History line chart using recharts LineChart + ResponsiveContainer
- [x] Section drill CTA: "Practice [Section]" button per card
- [x] Add "Score Predictor" link to Progress nav group in AppLayout
- [x] Register route in App.tsx

### 2 — Feynman Mode Nav Link
- [x] Add "Feynman Mode" entry to Study nav group in AppLayout (links to /feynman)
- [x] Create FeynmanHomePage.tsx listing topics sorted by lowest avg Feynman score

### 3 — My Why Quote on Dashboard
- [x] Fetch myWhy via trpc.myWhy.get on Dashboard
- [x] Show motivational quote beneath the daily greeting card (italic, teal accent, only if set)
- [x] Add "Edit" link that navigates to /my-why

### 4 — Study Room Invite Links
- [x] Add inviteCode column to study_rooms table + migration applied
- [x] createStudyRoom generates a random 6-char alphanumeric inviteCode
- [x] Add studyRooms.joinByCode tRPC procedure
- [x] Show invite code in active room panel with copy-to-clipboard button
- [x] Add "Enter code" input + Join button to StudyRoomsPage header

### 5 — Weekly Email Digest Polish
- [x] Digest already includes score prediction, streak, weak topics, due cards, exam countdown
- [x] Transport is Manus notification (plain text only) — content is well-structured with emoji sections
- [x] No further changes needed — digest is as rich as the transport allows

### 6 — Score Predictor History Graph
- [x] LineChart added to ScorePredictorPage using recharts
- [x] X-axis: date, Y-axis: predicted composite score
- [x] Shows empty state when < 2 data points with CTA to take a practice exam

## Batch: Four New Features (Mar 2026)
- [x] Dark/Light theme toggle in AppLayout nav (Moon/Sun icon)
- [x] Feynman leaderboard tab on LeaderboardPage
- [x] SRS and exam countdown notifications (toast on Dashboard mount)
- [x] LLM auto-tagger for question difficulty in AdminPage
- [x] vitest: server/four-new-features.test.ts (9 tests passing)

## Feynman Master Badge
- [x] Insert feynman-master badge row into DB (Brain icon, purple, slug: feynman-master)
- [x] Add checkFeynmanMasterBadge helper to server/db.ts (checks avg score >=85 across 10+ attempts)
- [x] Wire checkFeynmanMasterBadge into feynman.submit tRPC procedure
- [x] Return feynmanBadgeEarned flag from feynman.submit
- [x] Show badge unlock toast on FeynmanPage when feynmanBadgeEarned=true
- [x] Add brain emoji (🧠) for feynman slug in ProfilePage getBadgeEmoji
- [x] 3 new vitest tests for badge (12 total in four-new-features.test.ts, 157 total)

## Study Calendar
- [x] Backend: getCalendarEvents tRPC procedure (exam date, daily challenge completions, SRS due days, quiz/flashcard activity per day)
- [x] CalendarPage: monthly grid with colored event dots per day
- [x] CalendarPage: sidebar/panel showing events for selected day
- [x] CalendarPage: exam date highlighted with countdown
- [x] Register /calendar route in App.tsx
- [x] Add Calendar nav link in AppLayout
- [x] vitest tests for calendar procedure

## Study Plan → Calendar Integration
- [x] Add studyPlanTasks query to getCalendarEvents (pending=green dot, completed=teal, overdue=orange)
- [x] Add studyPlanTasks import to db.ts
- [x] Update CalendarPage EVENT_CONFIG with plan_task type
- [x] Render plan task events in day detail panel with status badge
- [x] Add "View Calendar" shortcut button on StudyPlanPage
- [x] vitest tests for plan tasks in calendar

## 13 Features Batch
- [x] Rest day markers on calendar (grey "Rest" label on calendar cells)
- [x] Mental health trend chart on Dashboard (sparkline for energy/motivation/anxiety)
- [x] Boss Battle full history tab on Profile page
- [x] Passage difficulty leaderboard tab on Leaderboard page
- [ ] Study session heatmap on Calendar page (minutes per day from studySessions)
- [ ] Mark plan tasks done directly from Calendar day detail panel
- [ ] Feynman attempts history tab on Profile page
- [x] Notification preferences page (toggle SRS/exam alerts, set thresholds)
- [x] Spin Wheel history log page
- [ ] XP Shop UI (browse items, purchase with XP)
- [x] Streak freeze / grace day (spend XP to protect streak)
- [x] Topic weakness radar chart on Profile page
- [x] Shared study plan templates (admin publish, user clone)

## Batch: 13 Remaining Features (Mar 2026)
- [x] Rest day markers on calendar
- [x] Mental health trend chart (proper line chart on Dashboard)
- [x] Boss Battle full history tab on BattlesPage
- [x] Passage difficulty leaderboard tab on LeaderboardPage
- [x] Study session heatmap on calendar
- [x] Spin Wheel history section on SpinWheelPage
- [x] Mark plan tasks done from calendar detail panel
- [ ] Feynman history on ProfilePage (cross-topic)
- [x] Notification preferences (opt-out + threshold) in Profile
- [x] Streak freeze (spend XP to freeze) mechanic + UI
- [x] Topic weakness radar chart on ProfilePage
- [x] Shared study plan templates (admin publish + user clone)
- [ ] XP Shop streak_freeze item type + seed + use logic

#### Claude AI Study Hub (claude-3-5-sonnet-20241022)
- [x] Install @anthropic-ai/sdk and store ANTHROPIC_API_KEY
- [x] claudeService.ts with generateNotes, generateFlashcards, generateQuiz, chatWithTutor (prompt caching)
- [x] tRPC procedures: ai.generateNotes, ai.generateFlashcards, ai.generateQuiz, ai.chat
- [x] AI Study Hub page: upload/paste text, generate notes, flashcards, quiz, chat with tutor
- [x] Nav link under Study group
- [x] Vitest tests for all four procedures
## AI Study Hub — File Upload & Save Features
- [x] Multi-format file upload (PDF, audio, images, video, Word, txt)
- [x] YouTube/video link ingestion (transcript extraction)
- [x] Save generated flashcards to a custom deck
- [x] Save generated quiz questions to the question bank (admin approval)
## AI Study Hub — File Upload & Save Features (duplicate, completed)
- [x] Multi-format file upload (PDF, audio, images, video, Word, txt)
- [x] YouTube/video link ingestion (transcript extraction)
- [x] Save generated flashcards to a custom deck
- [x] Save generated quiz questions to the question bank

## Today View Dashboard Redesign + Spotlight Tour
- [x] Server: getNextAction procedure — computes single best study action (SRS due > daily challenge > continue topic > start plan task)
- [x] Dashboard: Replace top section with full-width primary action card (computed by getNextAction)
- [x] Dashboard: Slim stat row (streak, XP, exam countdown, due cards) beneath primary card
- [x] Dashboard: Collapse secondary widgets (weak area, score predictor, mental health, study hours) into a "More" expandable section or move below the fold
- [x] SpotlightTour component: dimmed overlay + highlighted element + tooltip + Next/Skip buttons
- [x] SpotlightTour: 5 stops (primary action card, stat row, Daily Challenge, Weak-Area Diagnostic, AI Study Hub)
- [x] First-login detection: tourSeen column in users table (DB migration applied)
- [x] Wire tour to fire once after onboarding wizard completes (or on first Dashboard load if no tour seen)
- [x] Vitest tests for getNextAction procedure and markTourSeen (190 tests passing)

## Full Dashboard & Nav Redesign (Desktop + Mobile)
- [x] AppLayout: cleaner top nav with grouped dropdowns replaced by flat icon+label nav items
- [x] AppLayout: mobile bottom nav with 5 clear labeled tabs (Home, Study, Community, Progress, Profile)
- [x] Dashboard: two-column desktop layout (Today View hero + stat row left, secondary widgets right)
- [x] Dashboard: mobile hero card full-width, horizontal scrollable stat strip, secondary widgets collapsed
- [x] Dashboard: clear visual hierarchy — one obvious primary action at all times
- [x] Inner pages: consistent spacing and card system
- [x] 190 Vitest tests passing, zero TypeScript errors

## Beta Feature Sprint — All 20 Remaining Features

### UX Polish
- [x] Breadcrumb trail wired to all inner pages (ExamPage, SubjectPage, TopicPage, PassagesListPage, PassageReaderPage)
- [x] Day 1 checklist card on Dashboard for first 7 days (complete first deck, take daily challenge, set exam date)
- [x] Swipe left/right between topics on mobile (TopicPage prev/next navigation)
- [x] Replay Tour button in Profile settings

### Study Modes
- [x] Timed flashcard mode (10-second countdown per card, auto-flip on timeout)
- [x] Interleaved study mode (mix cards from multiple topics in one session — select topics, shuffle together)
- [x] Image-based flashcards (admin can attach image URL to a flashcard, displayed on front or back)

### AI Features
- [x] AI-generated mnemonics on flashcards (Generate Mnemonic button → Claude returns a memorable device)
- [x] Voice-to-answer on flashcards (record answer, Whisper transcribes, Claude grades vs. correct answer)

### Analytics
- [x] Topic mastery heatmap (visual grid of all topics color-coded by mastery score)
- [x] Predicted readiness date ("At your current pace, you'll be ready by X date")

### Content Tools
- [x] Admin rich-text content editor (create/edit flashcards and questions in-app with a form UI)
- [x] Bulk CSV import for flashcards and questions (admin uploads CSV, maps to topic)
- [x] Report an Error button on flashcards and quiz questions (goes to admin review queue)

### Engagement
- [x] Push notification opt-in prompt after first quiz completion
- [x] Weekly email digest (Sunday evening: study hours, XP, streak, top 3 weak areas)
- [x] Referral invite link with XP bonus (500 XP for referrer + new user on signup)

### Infrastructure
- [x] Offline / PWA mode (service worker + manifest for offline flashcard review)
- [x] Cohort / institutional mode (school creates cohort, enrolls students, sees aggregate analytics)

## Three New Features (Feedback, Changelog, Heatmap→Plan)
- [x] Beta feedback widget: floating button on every page, rating + comment form, DB table, admin panel tab
- [x] What's New changelog modal: bell icon in nav with unread badge, admin posts updates, users see history
- [x] Mastery Heatmap → Study Plan: clicking a red topic offers to add it to the current week's study plan
- [x] Admin Feedback tab: view all beta feedback, update status (new/reviewed/resolved), add admin notes
- [x] Admin Changelog tab: view all changelog entries, create new entries with type/title/body
- [x] Seed 8 initial changelog entries for beta users to see in What's New modal

## Test Account — Alex Chen
- [x] Insert Alex Chen (Alex@test.com) test user into DB with openId=test-alex-chen-001
- [x] Add /api/dev-login?openId=test-alex-chen-001 bypass endpoint (no OAuth required)

## Bug Fixes (Mar 7, 2026)
- [x] Fix OnboardingWizard modal overlaying login page (was blocking login form on new registrations)
- [x] Fix TopicPage breadcrumb showing hardcoded "Topic" instead of dynamic topic name
- [x] Fix practice exams showing only 1 exam (build script now copies server/data to dist/)
- [x] Add startup migration to fix missing topic descriptions for topics 30040-30045 (Sensation & Perception, CARS timed practice, Organ Systems II, etc.)
- [x] Add updateTopicDescription function to db.ts
- [x] Add admin.bulkUpdateTopicDescs procedure to routers.ts
## Bug Fixes (Mar 7, 2026 — Round 2)
- [x] Fix Feynman page Back button navigating to /feynman/-1 (enhanced topics.byId to return topicPageUrl)
- [x] Fix practice exam data loading (search by exam_id field instead of filename pattern)
- [x] Fix copy: '230 questions each' → '290-320 questions each' in Dashboard, Home, PracticeExamsPage
- [x] Fix LeaderboardPage "Browse Study Groups" button navigating to /study-groups (non-existent route) → /groups
- [x] Fix Dashboard TodayTasksWidget: "Start →" button now appears for ALL task types (topic, feynman, review), not just practice_exam
- [x] Enrich getTodayTasks router to return topicUrl for topic/review/feynman tasks (enables Dashboard navigation)
- [x] Add password to Alex Chen test account (Alex@test.com / MedPass2026!) via startup migration

## Bug Fixes (Mar 7, 2026 — Session 6)
- [x] AI Study Hub: handle "Transcript is disabled" YouTube error with user-friendly message

## Bug Fixes (Mar 7, 2026 — Session 2)
- [x] Fix OnboardingWizard step 1: selecting a date should deselect "I haven't scheduled my exam yet" and vice versa (mutual exclusion)

## Big Cleanup + AI Fix + Onboarding Overhaul (Mar 7, 2026)
- [x] Fix AI Study Hub file upload + generation (pdf-parse v2 API fix: new PDFParse({data:buffer}).getText())
- [x] Update Claude system prompts: cool med student friend personality
- [x] Delete Spinning Wheel page and nav entry
- [x] Delete XP Shop page and nav entry
- [x] Delete Pomodoro Timer
- [x] Delete Study Plan Templates section
- [x] Delete Study Feed page and nav entry
- [x] Delete Cohorts page and nav entry
- [x] Delete Community Q&A page and nav entry
- [x] Fix dark mode toggle (added .dark CSS variable block to index.css)
- [x] Onboarding overhaul: Step 0 goal selector (Premed Classes / MCAT / Med Student Classes / Step 2)
- [x] MCAT + Step 2 track: existing exam-prep flow (steps 1-6)
- [x] Class-studying track: skips diagnostic/plan, goes to My Why then dashboard
- [x] studyGoal field added to users table and saved on onboarding
- [x] Class-studying dashboard: AI Study Hub as primary feature
- [x] Goal changeable from Profile/Settings
- [x] Study Group Leaderboard (already built-in to Groups page leaderboard tab)
- [x] Live Arena vs Battles: already distinct (Live Arena = real-time multiplayer, Battles = async 1v1)

## Full Backlog Sweep (Mar 7, 2026 — Session 3)
- [x] Fix explainConcept system prompt to use cool med student personality
- [x] Class-studying onboarding: add exam step (class name + exam date)
- [x] Class-studying dashboard: AI Study Hub as primary feature for class-track users
- [x] Goal switcher in Profile/Settings: UI wired to updateStudyGoal procedure
- [x] AI Hub: Save to My Decks one-click button (already existed — confirmed)
- [x] Dark mode audit: added dark:bg-card to 100+ hardcoded bg-white across all key pages

## 10 Improvements Pass (Mar 7, 2026 — Session 4)
- [ ] Study Plan for class-track users: AI-generated weekly plan from class name + exam date
- [ ] File upload UX: add visible "Click to browse" button alongside drag-and-drop
- [ ] Onboarding exam date nudge: dashboard reminder card until exam date is set
- [ ] Mnemonic generator: add visible entry point in UI (it exists in backend)
- [ ] Recent Activity: filter out "Spun the Wheel" entries from deleted feature
- [ ] Dark mode quiz explanation contrast: fix low-contrast text in explanation box
- [ ] Empty My Decks state: add direct "Create from AI Hub" button with link
- [ ] Battles empty state: add "Challenge random opponent" or "Challenge from Leaderboard" shortcut
- [ ] Score Predictor empty state: add explainer text for new users with no quiz data
- [ ] Live Arena: test real-time multiplayer with two accounts, fix any WebSocket issues

## 7-Step Feature Reorganization Plan (Mar 7, 2026 — Session 5)

### Step 7: Polish
- [x] Onboarding: change "Welcome back" on Create Account tab to "Create your account"
- [x] Onboarding: fix progress bar to reach 100% on final step
- [x] Onboarding: change "honour" to "honor" in motivation placeholder
- [x] Onboarding: make it full-screen instead of modal overlay on blurred dashboard
- [x] Leaderboard: add "You" badge/highlight on current user's row (already existed)
- [x] Leaderboard: fix duplicate entries
- [x] Badges: rename battle "On Fire" badge to "Battle Blaze"
- [x] Dark mode: add smooth CSS transition animation when toggling
- [x] Dark mode: auto-detect system preference on first load
- [x] Flashcard session: replace "1/97" counter with visual progress bar + estimated time

### Step 5: Empty States
- [x] Dashboard Stats Row: replace "0 XP, Lv.1, 0 Streak" with action-oriented text
- [x] Study Page: add "Start here →" badge on first recommended subject
- [ ] Profile Heatmap: add "Your first study session will appear here" message
- [ ] Profile Mastery Radar: hide until user has data in at least 2 subjects
- [ ] My Decks: update empty state to mention Community Decks

### Step 6: Color System Unification
- [x] Login/Registration button: blue gradient → teal
- [x] Daily Challenge button: purple/violet → teal
- [x] AI Study Hub "Generate" button: purple → teal
- [x] Practice Exam "Start" button: simplify to solid teal
- [x] XP/gamification badges: unify to gold/amber
- [x] BattlesPage, CommunityQuestionsPage, ProfilePage: purple → teal

### Step 1: Navigation (21 → 5 tabs)
- [x] Collapse nav to 5 primary tabs: Home, Study, Practice, Community, Profile (desktop sidebar restructured)
- [ ] Study tab: sub-tabs (MCAT Topics, My Decks, AI Hub) + Feynman as per-subject toggle
- [ ] Practice tab: primary = Practice Exams + sub-tabs (Exams, My Plan)
- [ ] Community tab: sub-tabs (Leaderboard, Arena, Battles, Groups, Rooms)
- [x] Profile tab: sub-tabs (Overview, Badges, Settings)
- [ ] Move AI Tutor to floating chat bubble in Study tab
- [ ] Move Score Predictor to Home sidebar widget

### Step 2: Dashboard Redesign
- [x] Zone 1: Today's Focus header added (Up Next + Day 1 Checklist)
- [x] Zone 2: Progress Snapshot header added (Stats Row + XP Bar + Streak Recovery + Study Plan)
- [x] Zone 3: Quick Actions header added (Daily Challenge + AI Tutor + Subject Progress)
- [ ] Sidebar: Score Predictor widget at top, compact Mental Health widget
- [ ] Remove Recent Badges from dashboard sidebar → Profile > Achievements
- [ ] Remove Choose Your Exam from dashboard → Profile > Settings

### Step 3: Flat List Restructuring
- [ ] Feynman: integrate per-subject as toggle in Study > Subject page
- [ ] Feynman: add Feynman Progress section to Profile > Overview
- [ ] Practice Exams: group into 3 phases (Foundation 1-5, Speed 6-10, Simulation 11-15)
- [x] Profile: split into 3 sub-tabs (Overview, Badges, Settings)
- [x] Feynman: grouped by subject with search, progress indicators per group

### Step 4: Flashcard Improvements
- [ ] Label toolbar icons with text (Timer, Mnemonic, Speak, Note, Save, Flag, Share)
- [ ] Format long questions: separate clinical stem from question + bold key terms
- [ ] Add "Explain Why" AI button on answer side
- [ ] Add "Next review in: ~X days" indicator below SRS rating buttons
- [x] Flip hint nudge for first-time users (animated pulse on card 1)
- [x] Estimated time remaining in session header

## Bug Fixes (Mar 7, 2026 — Session 6)
- [x] AI Study Hub: handle "Transcript is disabled" YouTube error with user-friendly message
- [x] AI Study Hub: fix "Unexpected token '<'" error (server returning HTML instead of JSON on file upload/mutation)
  - Root cause: httpBatchLink was batching large file uploads with other requests, causing body parser issues
  - Fix 1: splitLink routes ai.extractFile and ai.extractVideoLink through a non-batched httpLink
  - Fix 2: Added Express JSON error handler on /api routes to prevent HTML fallback on server errors

## Bug Fixes (Mar 7, 2026 — Session 7)
- [x] AI Study Hub: YouTube transcript extraction moved to client-side to bypass server IP bot-detection block
  - Root cause: YouTube blocks all transcript requests from data-center IPs (LOGIN_REQUIRED for all videos)
  - Fix: browser fetches transcript directly via YouTube innertube API (user's residential IP is not blocked)
  - Server procedure updated to accept optional clientTranscript input; non-YouTube URLs still use server-side Whisper

## AI Study Hub Redesign (Mar 7, 2026 — Session 8)
- [x] Raise transcript/content limit to 1M characters (effectively unlimited for users)
- [x] Redesign AI Study Hub interface applying design principles from pasted_content_2.txt
  - Replaced tab-based layout with progressive disclosure (input → output flow)
  - Added gradient Brain icon header with clear subtitle
  - Three distinct input cards: Upload Files, Video Link, Paste Text
  - "Generate from your content" action panel with 3 styled CTA buttons (Study Notes, Flashcards, Quiz)
  - Output views with "Back to Input" navigation and output selector bar
  - Improved flashcard UI: cleaner cards with question/answer labels, hover reveal hint, dot indicators
  - Improved quiz UI: numbered question circles, indented options with letter badges, blue explanation boxes
  - End-of-quiz summary card with score, feedback message, and Retake button (Peak-End Rule)
  - Animated loading overlay with spinning Sparkles icon and cycling messages
  - Content-ready indicator (green checkmark banner when content is loaded)
  - Calming blue/teal color palette (blues for primary actions, teal for save actions, violet for quiz bank)
  - Tutor Chat: typing indicator with bouncing dots, blue suggestion chips on hover
  - All 207 tests passing

## AI Study Hub UX Fix (Mar 7, 2026 — Session 9)
- [x] Store video transcript internally (not in the text box) — never show raw transcript to user
- [x] After extraction, show a clean "Video ready" pill/badge instead of dumping text
- [x] Generation buttons become enabled immediately after extraction completes

## AI Study Hub Overhaul (Mar 7, 2026 — Session 10)
- [x] Backend: remove 5-question and 20-card limits — generate as many as content warrants
- [x] Backend: add generateAll procedure that runs notes + flashcards + quiz in one call
- [x] Frontend: replace 3 generate buttons with a single "Generate Study Set" button
- [x] Frontend: auto-show all 4 output tabs (Notes, Flashcards, Quiz, Learn) after generation
- [x] Frontend: build Quizlet-style "Learn" mode — adaptive SRS session
  - Start with multiple choice questions from flashcard fronts
  - Escalate to written recall for cards answered correctly
  - Re-queue missed cards immediately (Leitner box logic)
  - Session ends only when all cards are mastered (answered correctly)
  - Show mastery progress bar and per-card status

## Speed + File Upload Improvements (Mar 7, 2026 — Session 11)
- [x] Backend: run notes, flashcards, and quiz generation in parallel (Promise.all) instead of one sequential call
- [ ] Backend: stream partial results back as each parallel call completes (notes first, then flashcards, then quiz)
- [ ] Frontend: show progressive tab unlock as each section arrives
- [x] Frontend: improve multi-file drop zone UX — show file count badge, accept more files at once

## AI Study Hub UX Improvements (Mar 7, 2026 — Session 12)
- [x] Progressive tab unlock: show tabs as each parallel call completes instead of waiting for all three
- [x] Paste from clipboard button in the text input section
- [x] File deduplication: skip files already added (same name + size)

## Generation Hang Fix (Mar 7, 2026 — Session 13)
- [x] Fix: route generateNotesPart/generateFlashcardsPart/generateQuizPart through non-batched httpLink so they fire as independent HTTP requests and truly run in parallel (previously batched = sequential = hung for 60+ seconds)

## AI Study Hub Bug Fixes (Mar 7, 2026 — Session 14)
- [x] Fix: flashcards and quiz keep loading indefinitely after notes complete
- [x] Fix: notes prompt should generate comprehensive notes (not a quick summary) — cover every concept, mechanism, and fact in the source material

## Learn Mode Fix + Quiz Improvement (Mar 7, 2026 — Session 15)
- [x] Fix Learn mode: implement proper Leitner box SRS — wrong answers re-queue immediately, session only ends when ALL cards mastered
- [x] Fix Learn mode: start with multiple choice, escalate to written recall after first correct answer
- [x] Fix Learn mode: never end session after one wrong answer — keep going until mastery
- [x] Add Learn mode explainer at the top of the Learn tab so students know what it is
- [ ] Make quiz questions generate from flashcards (not independently from raw content)

## Rate Limit Fix (Mar 7, 2026 — Session 16)
- [x] Stagger the three generation calls (notes → flashcards → quiz) with delays to avoid hitting 8k token/min rate limit
- [x] Add retry logic with exponential backoff for 429 errors
- [x] Show user-friendly error message when rate limited (not raw JSON)

## Rate Limit Fix Round 2 (Mar 7, 2026 — Session 17)
- [x] Reduce MAX_TOKENS per Claude call from 8192 to 4096 so each call uses half the per-minute budget
- [x] Increase stagger delays from 3s/6s to 10s/20s to give the rate limit window time to reset
- [x] Reduce CHUNK_SIZE so fewer tokens are generated per chunk
- [x] Add countdown timers on Flashcards/Quiz tabs so users see "Starting in Xs" instead of a blank spinner

## Rate Limit Fix Round 3 (Mar 7, 2026 — Session 18)
- [x] Switch generation model (notes, flashcards, quiz) from claude-sonnet-4-6 to claude-haiku-4-5 for higher rate limits
- [x] Keep claude-sonnet-4-6 for AI tutor chat where quality matters more

## Speed Optimization (Mar 7, 2026 — Session 19)
- [x] Cap input to 8,000 chars max before sending to Claude (truncate with smart sentence boundary)
- [x] Reduce max_tokens to 2048 — enough for quality output, half the current ceiling
- [x] Remove chunking entirely — single fast call for all inputs
- [x] Show a "Content truncated for speed" notice when content is capped

## Switch to Gemini (Mar 7, 2026 — Session 20)
- [x] Install @google/generative-ai package (installed but not used — free tier quota exhausted)
- [x] Rewrite claudeService.ts to use Manus built-in invokeLLM (Gemini 2.5 Flash via Manus)
- [x] Keep AI tutor chat on Manus LLM as well (no more Claude dependency)
- [x] Validate Manus LLM works for generation

## Emoji → Lucide Icon Cleanup (Mar 7, 2026 — Session 21)
- [x] Replace decorative emoji with Lucide icons across all high-visibility pages
- [x] Dashboard: replaced toast emoji, empty state emoji, section header emoji with Lucide icons
- [x] ChatPage: replaced tab emoji with Lucide icons (MessageCircle, Sparkles, Clock, BookOpen)
- [x] LeaderboardPage: replaced tab emoji and empty state emoji with Lucide icons
- [x] ProfilePage: replaced activity feed emoji with typed Lucide icon map, badge empty state, Feynman section
- [x] PublicProfilePage: replaced activity feed emoji, endorsement toast, mutual follow indicator
- [x] FeynmanHomePage, FlashcardsPage, DailyChallengePage: replaced toast and UI emoji
- [x] ExamPage, PracticeExamsPage, PracticeExamTakePage, PassageReaderPage, PassagesListPage: replaced toast emoji
- [x] QuizPage: replaced toast emoji (badge unlock, score milestone)
- [x] StudyPlanPage: replaced toast emoji, empty state emoji, milestone messages
- [x] StudyGroupsPage: replaced toast emoji, milestone badges, topic-of-week indicator, top scorer label
- [x] BattlesPage, BossBattlePage, CalendarPage, InterleavedStudyPage, SubjectPage, TopicPage: batch-processed emoji removal
- [x] LiveArenaPage: replaced streak badge emoji
- [x] SpotlightTour: removed rocket emoji from CTA button
- [x] AdminPage: replaced rating emoji with text labels (1/5 through 5/5)
- [x] Fixed BossBattlePage typo (Pil → Pill import)
- [x] Fixed QuizPage JSX structure after batch processing (restored from git, applied targeted edits)
- [x] Fixed StudyPlanPage broken quotes from batch processing (restored from git, applied targeted edits)
- [x] Updated backlog-sweep tests: bg-card check (batch processing consolidated bg-white dark:bg-card → bg-card)
- [x] Kept intentional emoji: MentalHealthWidget mood sliders, FeedPage/StudyGroupsPage social reactions
- [x] All 207 tests passing, 0 TypeScript errors

## Comprehensive UI/UX & Visual Beauty Audit (Mar 7, 2026 — Session 22)
- [x] Visit every page in the browser and audit against Jony Ive / Stripe / Duolingo / Apple / ChatGPT design standards
- [x] Document visual beauty failures (color vomit, inconsistent spacing, typography hierarchy, container/border overuse)
- [x] Document navigation & language incongruences (duplicate names, confusing labels)
- [x] Document UX debt & clutter (cognitive load, competing CTAs, Hick's Law violations)
- [x] Compile full diagnostic report — no code fixes, pure diagnosis only

## Phase 4: Micro-Interactions & Polish (Mar 7, 2026 — Session 23)
- [x] Create PageTransition component (150ms fade + translateY on route changes)
- [x] Wrap all routes in App.tsx with PageTransition
- [x] Create useCountUp hook (cubic ease-out, configurable duration)
- [x] Apply count-up to Dashboard XP, Streak, Topics, Weekly XP stats
- [x] Verify button active:scale-[0.97] press feedback (Phase 0 baseline)
- [x] Verify card-hover lift (translateY -2px + shadow-md) on interactive cards
- [x] Verify progress bar width transition (600ms cubic-bezier ease-out)
- [x] Redesign toast: minimal single-line, left accent bar (3px, color-coded), bottom-right
- [x] Add skeleton loading state to Dashboard (full layout skeleton while stats load)
- [x] All 207 tests passing, 0 TypeScript errors
## Phase 5: Copy Cleanup (Mar 8, 2026 — Session 24)
- [x] Fix battle win badge slug: "on-fire" → "on_fire" (Battle Blaze) in db.ts
- [x] Rename "AI Chat" → "AI Assistant" in AppLayout sub-nav
- [x] Rename "AI Tutor" → "AI Assistant" in ChatPage (title, heading, empty state)
- [x] Rename "AI Tutor" → "AI Assistant" in AIStudyHubPage (tab label, card header, empty state)
- [x] Rename "AI Tutor" → "AI Assistant" in Dashboard quick-access cards
- [x] Rename "AI Tutor" → "AI Assistant" in ProfilePage weak topics section
- [x] Rename "AI Tutor" → "AI Assistant" in ConceptDeepDiveModal badge
- [x] Rename "Interleaved Study" → "Mixed Review" in InterleavedStudyPage (title, heading, empty state)
- [x] Fix "My Year in Review" page title → "Monthly Wrapped" in WrappedPage
- [x] Admin nav already correctly gated behind user?.role === "admin" (no change needed)
- [x] All 207 tests passing, 0 TypeScript errors
## Phase 6: Onboarding Refinement (Mar 8, 2026 — Session 24)
- [x] 6.1 — Shorten diagnostic quiz from 20 to 12 questions (3 per MCAT section)
- [x] 6.2 — Fix progress bar math: exam track 14%→28%→42%→57%→71%→85%→100%, class track 25%→50%→75%→100%
- [x] 6.3 — Full-screen onboarding already implemented (fixed inset-0 z-50 bg-background) — verified no change needed
- [x] 6.4 — Post-onboarding first win: add getFirstWinCards procedure, create FirstWinFlow component (5-card mini-session + celebration with confetti)
- [x] Update test: "each section has exactly 3 questions" (was 5)
- [x] All 207 tests passing, 0 TypeScript errors

## AI Study Hub Chat UI Redesign (Mar 8 2026)
- [x] Redesign AI Study Hub as chat-first UI: inline input bar with Upload Files / Video Link / Paste Text chips
- [x] Source pills shown above input bar (files, video transcript, pasted text with remove buttons)
- [x] Attach panels expand inline (no separate card sections) — file drop zone, video URL input, text textarea
- [x] Generate Study Set button embedded in the bottom bar of the input card
- [x] All output tabs (Notes, Flashcards, Quiz, Learn, AI Assistant) preserved exactly as-is
- [x] "New Material" button in tab bar to go back to input view
- [x] 207 tests passing, 0 TypeScript errors

## Study Mode — Adaptive Algorithm (Mar 8 2026)
- [ ] Add cardStatus enum (NEW, LEARNING, REVIEW, MASTERED) to spaced_repetition_cards schema + migrate
- [ ] Backend: getStudySessionCards procedure — returns batch of 10 NEW+REVIEW cards for a topic
- [ ] Backend: completeStudySession procedure — applies SM-2 update per card based on session performance
- [ ] Backend: getCardStatus helper — returns per-card status for a user+topic
- [ ] Frontend: StudyModePage — Introduction phase (show front+back for NEW cards)
- [ ] Frontend: StudyModePage — Quiz phase (show front, user recalls answer, self-grade)
- [ ] Frontend: StudyModePage — Penalty Box (wrong cards shown after 2-3 others, loop until all mastered)
- [ ] Frontend: StudyModePage — Session Complete screen with SM-2 next review dates
- [ ] TopicPage: "Study" as primary CTA (large button), Flashcards and Quiz as secondary options
- [ ] Route: /exam/:examSlug/subject/:subjectSlug/topic/:topicId/study

## Study Mode (Adaptive Algorithm)
- [x] Add cardStatus enum (NEW/LEARNING/REVIEW/MASTERED) to spaced_repetition_cards schema
- [x] Apply migration: ALTER TABLE spaced_repetition_cards ADD cardStatus
- [x] Add getStudySessionCards helper in db.ts (priority: LEARNING > NEW > REVIEW due)
- [x] Add updateStudyModeCard helper in db.ts (SM-2 update + cardStatus transition)
- [x] Add studyMode router to routers.ts (getCards + answerCard procedures)
- [x] Build StudyModePage with Introduction -> Quiz -> Penalty Box -> Mastery loop
- [x] Add /study route in App.tsx
- [x] Make Study Mode primary CTA on TopicPage (large featured card)
- [x] Demote Flashcards and Quiz to secondary 2-column grid on TopicPage

## Auth Persistence Fixes (Mar 08, 2026)
- [x] Add `app.set("trust proxy", 1)` to Express so X-Forwarded-Proto is respected and cookies get Secure=true behind the Manus reverse proxy
- [x] Fix useAuth: add retry:1, staleTime:5min, gcTime:10min, refetchOnWindowFocus:false, refetchOnReconnect:false
- [x] Fix useAuth: only redirect when server explicitly returns null (confirmedUnauthenticated ref), not on transient errors
- [x] Fix AppLayout: use redirectOnUnauthenticated:true instead of imperative window.location.href in render
- [x] Fix AppLayout: show neutral "Redirecting..." screen instead of null during redirect
- [x] Fix main.tsx: skip auth.me errors in redirectToLoginIfUnauthorized (useAuth handles those)
- [x] Fix main.tsx: add 3-second debounce to prevent redirect storms

## Mobile & Study Track Fixes (Mar 08, 2026)
- [ ] Fix AI Study Hub mobile discoverability: add it to mobile bottom tab bar or as a prominent Dashboard card
- [ ] Fix study track change: invalidate auth.me cache after updateStudyGoal mutation so UI updates

## Mobile & Study Track Fixes (Mar 08, 2026)
- [x] Fix AI Study Hub mobile discoverability: moved to primary mobile bottom tab bar as "AI Hub" (replaces Community which is desktop-only)
- [x] Fix study track change: added optimistic update + onSettled invalidate so UI updates instantly
- [x] AI Study Hub sub-nav now shows "AI Study Hub" and "AI Assistant" links
- [x] Community tab remains on desktop nav via DESKTOP_EXTRA_NAV

## Study Goal Scoping Fixes (Mar 07, 2026)
- [x] AppLayout: compute examSlug from user's studyGoal (mcat vs usmle-step-2-ck)
- [x] AppLayout: Study tab in desktop nav and mobile bottom bar routes to correct exam slug
- [x] AppLayout: SubNav Study items use dynamic exam slug
- [x] AppLayout: getActiveTab handles both /exam/mcat and /exam/usmle-step-2-ck
- [x] AppLayout: Practice sub-nav hides "Practice Exams" for class-track users (premed_classes, med_student_classes)
- [x] Dashboard: countdown chip shows dynamic exam label (MCAT vs Step 2 CK)
- [x] Dashboard: Score Predictor Y-axis uses correct scale (472-528 for MCAT, 1-300 for Step 2)
- [x] Dashboard: Score Predictor progress bar uses correct scale
- [x] Dashboard: Quick Access "Practice Exam" card routes to exam subjects for Step 2 users
- [x] ScorePredictorPage: description, navigation, Y-axis, and reference line all use dynamic exam label/slug
- [x] All 207 tests passing, 0 TypeScript errors

## Re-Onboarding on Track Change (Mar 07, 2026)
- [x] Audit current onboarding flow and track-change mutation
- [x] Add `needsReOnboarding` flag to users table (set to true when studyGoal changes)
- [x] Build TrackSwitchModal component: 2-3 contextual slides per track (MCAT, Step 2, Pre-med, Med School)
- [x] Trigger TrackSwitchModal in OnboardingGate when needsReOnboarding=true (same layer as initial onboarding)
- [x] Clear needsReOnboarding flag via clearReOnboarding mutation after user completes/dismisses modal
- [x] Wire flag to updateStudyGoal mutation in routers.ts (only triggers when track actually changes)
- [x] All 207 tests passing, 0 TypeScript errors

## Critical UX Fixes (Mar 07, 2026 — Session 26)
- [x] Fix Study Mode for custom/AI-generated decks: when no SRS cards are due, offer "Study All" mode (Browse All) instead of dead end
- [x] Fix Browse All on custom decks: show flashcard flip UI with Study option
- [x] Fix Feynman Mode for class-track users: show user's custom decks as topics; add feynman.submitFreeform procedure; filter topics.listAll by user's exam
- [x] Fix AI-generated deck discovery: after saving deck, navigate to /my-decks?deckId=X to open it directly
- [x] Fix Study Plan: replace hardcoded "MCAT" with dynamic examLabel for class-track users; fix empty-state copy
- [x] Fix Study Plan Score Progression: use dynamic examLabel instead of hardcoded "MCAT"
- [x] Redesign AI Study Hub input: all three inputs (notes/text, files, video link) always visible simultaneously — no toggling required

## MCAT Bleed Fixes + AI Hub Redesign (Mar 08, 2026 — Session 27)
- [x] Redesign AI Study Hub input as a single ChatGPT-style box (one input, + button to attach files/video, CTA: "Add your material to generate a complete study set")
- [x] Fix Subjects page: class-track subnav now shows "My Materials" → /my-decks instead of /exam/mcat
- [x] Fix Flashcards page: class-track subnav now shows "My Materials" → /my-decks; AI-generated decks navigate there after save
- [x] Fix Study Plan: remove "Target: 510" MCAT target score for class-track users; use dynamic examLabel
- [x] Fix Study Plan: hide Practice Exams section for class-track users
- [x] Fix Daily Challenge: class-track users get flashcard recall mode using their own custom deck cards
- [x] Fix Custom Tests: class-track users get DeckRecallQuiz (select decks → recall mode) instead of MCAT question bank
- [x] Fix Dashboard ClassStudyingDashboard: "My Decks" card replaces "Study Subjects" → /exam/mcat; AI Assistant label fixed; deadline nudge text updated

## Deck-as-Exam Redesign + Quizlet-Style Study Modes (Mar 08, 2026)
- [x] Add examDate + examName fields to custom_decks schema; migrate DB
- [x] Prompt user for exam name + date when creating a deck (CreateDeckForm with exam details section)
- [x] Build Learn Mode: adaptive loop — flashcard flip → MC question from same card; re-queues wrong cards; ends when all mastered
- [x] Build Flashcard Mode: simple flip loop through all cards, keyboard shortcuts (Space=flip, ←→=navigate)
- [x] Build Quiz Mode: AI-generated MC questions from deck cards, scored, shows results + wrong answer review
- [x] Build Exam Mode (inside Quiz): countdown timer (90s/question), no going back, auto-submit on timeout
- [x] Replace "Browse All" and "Study" buttons with three mode cards: Learn, Flashcards, Quiz (+ Exam Mode)
- [x] Build per-deck Stats tab: mastery %, score trend chart, predicted next score, session history
- [x] Save quiz/learn/flashcard results to deck_quiz_results table for stats
- [x] Wire exam date to updateExamMeta mutation on deck creation (study plan note shown in form)
- [x] Fix "You're all caught up" dead-end in SRS Study mode — now shows "Study All" button to switch to Browse mode

## Nav + Deck Flow Fixes (Mar 08, 2026)
- [x] Fix desktop profile dropdown logout bug — avatar now opens DropdownMenu with Profile + Sign out options
- [x] Rename "AI Hub" → "Review Builder" across nav, pages, routes, and all button labels
- [x] Redesign new deck creation as 2-step wizard: Step 1 = "What's your next exam?" (name + date), Step 2 = deck name (pre-filled from exam name)

## Per-Deck Exam Dashboard + Practice Fixes (Mar 08, 2026)
- [x] Fix Practice section: hide MCAT practice exams for class-track users; replace with deck-generated quiz exams
- [x] Fix Add Deck button: redirect to Review Builder instead of showing inline form
- [x] Fix Study Calendar: hide MCAT-specific events for class-track users; show deck exam dates instead
- [x] Build per-deck exam dashboard: Projected Grade, Exam Countdown, Mastery %, Session Streak, Score Trend
- [x] Add gamification elements to deck dashboard: progress ring, "X days to exam" banner, "You're ready" threshold indicator
- [x] Dashboard class-track: show next deck exam countdown in stats row; deck list shows exam name + days left + mastery bar
- [x] Deck list cards: show exam name, countdown badge, mastery %, mastery progress bar
- [x] Deck detail header: show exam name, countdown badge; Stats tab shows full per-deck dashboard
- [x] DeckStats: mastery ring, readiness score, projected grade, exam countdown banner, exam date editor

## Premium Exam Dashboard Redesign (Mar 08, 2026)
- [x] Backend: extended getDeckStats with card-level mastery (mastered/learning/new), weak spots, velocity, retention rate, predicted score with confidence interval, 14-day heatmap, composite readiness score, letter grade
- [x] DeckStats: full premium redesign — hero countdown banner, animated donut ring, score sparkline, heatmap, weak spots, session summary, exam-ready threshold banner
- [x] Exam Readiness Score hero section with letter grade (A/B/C/D/F) + confidence label + urgency color coding
- [x] Cards Mastered vs Remaining breakdown with animated SVG donut chart
- [x] Weak Spots section: top 5 cards with lowest mastery scores
- [x] Study Velocity metric: cards mastered per day, projected completion date
- [x] Retention Rate metric: % of previously mastered cards still retained
- [x] Predicted Score with confidence interval (e.g. "78% ± 8%")
- [x] Study Consistency heatmap: last 14 days of activity on this deck
- [x] Time to Exam hero countdown with urgency color coding (green/yellow/orange/red)
- [x] Deck list cards: premium glassmorphism style, grade badge, countdown number, gradient mastery bar, hover glow
- [x] Global CSS: upgraded to near-black premium dark theme (Linear/Vercel/Stripe inspired), refined borders, glass effects
- [x] AppLayout header: premium dark style — teal glow logo, dark XP/streak chips, refined nav active states, 1px XP bar

## Premium Design Overhaul v2 (Mar 08, 2026)
- [x] Fix broken index.css (missing closing brace in @layer components)
- [x] Rebuild CSS foundation: near-black bg (oklch 0.088), elevated card bg (oklch 0.118), border system (oklch 0.255), glass-card utility, progress-bar-track/fill utilities
- [x] Dashboard welcome row: gradient name text (teal), larger heading (38px font-black), exam countdown pill
- [x] Dashboard section dividers: teal-colored "TODAY'S FOCUS" with gradient line, muted "PROGRESS" / "QUICK ACCESS"
- [x] Dashboard stat row: 4 cards with 3xl font-black numbers, icon containers, per-card accent top lines
- [x] Dashboard Next Action card: glass-card with teal top accent, gradient Start button with glow
- [x] Dashboard Continue Banner: glass-card with teal icon container
- [x] Dashboard XP card: glass-card with teal top accent, refined chips
- [x] Dashboard right column: glass-card for weak area, score predictor, badges, bookmarks
- [x] AppLayout header: darker background (oklch 0.088), glowing teal logo, active nav = text-primary only (no bg pill), 2px XP bar with glow
- [x] AppLayout sub-nav: darker background, active tab = bottom 2px teal line (no border-b)
- [x] AppLayout mobile bottom bar: darker background matching header
- [x] Deck list cards: premium dark card (oklch 0.118 bg), urgency-coded border + top accent line, hover glow, larger grade badge (12px)

## Adaptive Study Algorithm — Quizlet Learn Mode (Mar 08, 2026)
- [x] Schema already had all SM-2 fields (easeFactor, interval, repetitions, nextReviewAt, cardStatus)
- [x] Backend: getLearnSessionBatch — smart card selection (overdue > struggling > new, batchSize=10)
- [x] Backend: updateLearnModeCard — SM-2 scheduling (ease factor, interval, repetitions, cardStatus)
- [x] Backend: getLearnDeckStats — dueCount, newCount, masteredCount, learningCount, totalCards
- [x] Backend: learnMode router — startSession, answerCard (SM-2 + XP), completeSession (bonus XP), deckStats
- [x] Frontend: LearnModePage at /decks/:deckId/learn — full-page adaptive session
- [x] Frontend: IntroScreen — session breakdown (new vs review), how-it-works steps
- [x] Frontend: QuizCard — 3 quiz modes (show_answer, multiple_choice, typed); auto-selected by card status/length
- [x] Frontend: CompleteScreen — mastered/missed/score stats, XP earned, restart missed cards
- [x] Frontend: session queue — correct removes card, incorrect recycles to back half of queue
- [x] Frontend: Learn button in deck detail → navigates to /decks/:deckId/learn
- [x] Route: /decks/:deckId/learn added to App.tsx
- [x] Tests: 12 SM-2 + session queue unit tests (all passing); all 219 tests pass, 0 TS errors

## Learn Mode Improvements (Mar 08, 2026)
- [x] Celebratory session-complete screen: streak flame badge on trophy, confetti burst (24 particles, 3.5s), XP breakdown card (per-card + session bonus + total), gradient heading, animated XP fade-in
- [x] "Due today" badge on deck list cards: teal pill showing count of cards due for review, fetched via learnMode.allDeckDueCounts (single batch query for all decks)
- [x] Fuzzy matching for typed answers: Levenshtein distance ≤ 1 for answers ≤ 10 chars, ≤ 2 for longer; normalizes case, punctuation, and whitespace before comparison

## Five New Features (Mar 08, 2026)
- [x] Daily study goal: user can set daily card target (default 20); stored in users.dailyCardGoal (DB migrated)
- [x] Daily study goal progress ring on Dashboard: animated SVG ring, fills as cards studied today, completion animation + XP bonus claim button
- [x] Predicted score trend chart in DeckStats: recharts AreaChart with gradient fill showing 14-day score trajectory
- [x] Readiness threshold alert: green banner ≥80% ("You're ready!"), amber nudge ≤40% in DeckStats
- [x] AI-generated study plan from deck: "Generate Plan" button in Stats tab → LLM creates day-by-day schedule to exam date, prioritizing weak spots
- [x] Timed quiz mode: configurable countdown (10/15/20/30s) in IntroScreen toggle; countdown bar in QuizCard header (amber→red urgency); auto-submit on timeout; +2 XP bonus per card answered under pressure; pressure XP shown in CompleteScreen

## Phase 2 — Vacation / Break Mode

### Schema & Migration
- [x] P2-SM1: Added `breakModeActive` boolean DEFAULT false NOT NULL to users table in schema.ts
- [x] P2-SM2: Added `breakEndDate` bigint (nullable) to users table in schema.ts
- [x] P2-SM3: Generated migration 0045_happy_zarek.sql — two safe ALTER TABLE ADD COLUMN statements
- [x] P2-SM4: Applied migration via webdev_execute_sql — 627ms, no errors
- [x] P2-SM5: SHOW COLUMNS FROM users LIKE 'break%' returned 2 rows — both columns confirmed

### Server — Procedures
- [x] P2-SV1: Add `srs.breakStatus` query — returns `{ active: boolean, endDate: number | null, daysRemaining: number | null }` for the current user
- [x] P2-SV2: Add `srs.startBreak` mutation — input: `{ days: number }` (1–30), sets `breakModeActive = true`, `breakEndDate = now + days * 86400000`, returns `{ success: true, endDate: number }`
- [x] P2-SV3: Add `srs.endBreak` mutation — no input, calls `redistributeOverdueCards(userId, spreadDays)` then sets `breakModeActive = false`, `breakEndDate = null`, returns `{ success: true, redistributed: number }`
- [x] P2-SV4: Add `redistributeOverdueCards(userId, spreadDays)` helper in `db.ts` — queries all `spaced_repetition_cards` where `nextReviewAt < NOW()` for the user, distributes them evenly across the next `spreadDays` days by updating `nextReviewAt`, returns count of redistributed cards
- [x] P2-SV5: `redistributeOverdueCards` must NOT touch cards that are not yet due (nextReviewAt >= NOW()) — only overdue cards are redistributed
- [x] P2-SV6: `redistributeOverdueCards` distributes cards evenly: if 60 cards over 7 days → ~8-9 per day, using `Math.floor(i / cardsPerDay) * dayMs` offset from now
- [x] P2-SV7: Add auto-end logic: in `srs.dueCount` and `srs.dueCards` procedures, check if `breakEndDate < NOW()` and if so, call `redistributeOverdueCards` and clear break mode automatically (so returning students get redistribution even if they don't click "End Break")
- [x] P2-SV8: Verify `srs.dueCount` still returns 0 during active break (no cards due while on break) — add `breakModeActive` check to `getDueCount` query
- [x] P2-SV9: Add `breakModeActive` filter to `getDueCount(userId)` in `db.ts` — when user is on break, return 0
- [x] P2-SV10: Add `breakModeActive` filter to `getDueCustomDeckCount(userId)` in `db.ts` — when user is on break, return 0

### Server — Tests
- [x] P2-T1: Write vitest: `srs.startBreak` sets breakModeActive=true and breakEndDate correctly
- [x] P2-T2: Write vitest: `srs.startBreak` rejects days < 1 or days > 30 (zod validation)
- [x] P2-T3: Write vitest: `srs.breakStatus` returns active=false for a user not on break
- [x] P2-T4: Write vitest: `srs.breakStatus` returns active=true with correct daysRemaining for a user on break
- [x] P2-T5: Write vitest: `srs.endBreak` calls redistributeOverdueCards and clears break mode
- [x] P2-T6: Write vitest: `redistributeOverdueCards` returns 0 when no overdue cards exist
- [x] P2-T7: Run `pnpm test` — all existing 234 tests pass, new break mode tests pass
- [x] P2-T8: Run `npx tsc --noEmit` — 0 errors after server changes

### Frontend — UI
- [x] P2-FE1: Add "Take a Break" button to `SRSReviewPage.tsx` — shown in the header area, opens a break mode dialog
- [x] P2-FE2: Break mode dialog: slider or input for days (1–30), shows "Your cards will be paused. When you return, overdue cards will be spread over X days.", confirm button
- [x] P2-FE3: On confirm: call `trpc.srs.startBreak.useMutation()`, invalidate `srs.dueCount` and `gamification.stats` on success
- [x] P2-FE4: When break is active: `SRSReviewPage` shows a "You're on break until [date]" banner instead of cards, with an "End Break Early" button
- [x] P2-FE5: "End Break Early" calls `trpc.srs.endBreak.useMutation()`, shows "X cards redistributed across Y days" toast, invalidates queries
- [x] P2-FE6: Add break mode awareness to `ClassStudyingDashboard` — when `breakStatus.active`, replace the SRS due banner with a "On break until [date]" info card with "End Break Early" button
- [x] P2-FE7: Add break mode awareness to `ExamPrepDashboard` — same "On break until [date]" info card replaces the SRS banner when break is active
- [x] P2-FE8: Auto-end: when user returns after break end date has passed, the first query to `srs.dueCount` triggers redistribution server-side (P2-SV7) — verify the dashboard shows the redistributed count correctly
- [x] P2-FE9: Verify dark mode — break banner and dialog are readable in dark theme
- [x] P2-FE10: Verify mobile viewport — dialog and banner do not overflow on small screens
- [x] P2-FE11: Verify ExamPrepDashboard SRS banner is unaffected when break mode is inactive
- [x] P2-FE12: Verify ClassStudyingDashboard SRS banner is unaffected when break mode is inactive

### Checkpoint Gate
- [x] P2-C1: Read full Phase 2 section in todo.md — every item above is [x]
- [x] P2-C2: Save checkpoint

## Phase 3: Confidence Calibration Tracking (Mar 2026)

### Schema & Migration
- [x] P3-DB1: Add confidenceRating smallint (nullable) to spacedRepetitionCards in drizzle/schema.ts
- [x] P3-DB2: Run pnpm drizzle-kit generate and verify SQL only adds 1 nullable column
- [x] P3-DB3: Apply migration via webdev_execute_sql
- [x] P3-DB4: Verify existing SRS rows have confidenceRating = NULL after migration

### Server - db.ts
- [x] P3-S1: Update updateSRCard to accept confidenceRating optional and persist it
- [x] P3-S2: Update updateCustomDeckSRCard to accept confidenceRating optional and persist it
- [x] P3-S3: Both functions backward-compatible: no confidenceRating stores NULL
- [x] P3-S4: Define TopicCalibration type
- [x] P3-S5: Add getConfidenceCalibrationByTopic helper
- [x] P3-S6: Returns empty array for user with no reviews
- [x] P3-S7: Excludes NULL confidenceRating rows from avgConfidence

### Server - routers.ts
- [x] P3-R1: Update flashcards.reviewCard input to accept confidenceRating optional 1-5
- [x] P3-R2: Update customDecks.reviewCard input to accept confidenceRating optional 1-5
- [x] P3-R3: Add scorePrediction.confidenceCalibration procedure
- [x] P3-R4: flashcards.reviewCard without confidenceRating still works
- [x] P3-R5: customDecks.reviewCard without confidenceRating still works
- [x] P3-R6: npx tsc --noEmit 0 errors before frontend

### Server - Tests
- [x] P3-T1: vitest: getConfidenceCalibrationByTopic returns empty for no reviews
- [x] P3-T2: vitest: delta calculation correct
- [x] P3-T3: vitest: topics with < 5 reviews excluded
- [x] P3-T4: vitest: NULL confidenceRating rows excluded from avgConfidence
- [x] P3-T5: vitest: flashcards.reviewCard schema accepts confidenceRating 1-5
- [x] P3-T6: vitest: flashcards.reviewCard schema rejects 0 and 6
- [x] P3-T7: vitest: customDecks.reviewCard schema accepts confidenceRating 1-5
- [x] P3-T8: pnpm test all pass
- [x] P3-T9: npx tsc --noEmit 0 errors

### Frontend - CustomDeckReviewPage.tsx
- [x] P3-FE1: Add confidenceRating state (null)
- [x] P3-FE2: Confidence row after flip before rating buttons
- [x] P3-FE3: Skip link sets confidenceRating null without blocking rating
- [x] P3-FE4: Selected star visually highlighted
- [x] P3-FE5: Confidence row only visible when isFlipped === true
- [x] P3-FE6: Pass confidenceRating to reviewCard mutation
- [x] P3-FE7: Reset confidenceRating after each card advances
- [x] P3-FE8: Skipping confidence still submits review correctly
- [x] P3-FE9: Keyboard shortcuts 1-4 still work

### Frontend - SRSReviewPage.tsx
- [x] P3-FE10: Add confidenceRating state (null)
- [x] P3-FE11: Same confidence row after flip before rating buttons
- [x] P3-FE12: Pass confidenceRating to flashcards.reviewCard mutation
- [x] P3-FE13: Reset confidenceRating after each card advances
- [x] P3-FE14: FSRS interval preview unaffected

### Frontend - ScorePredictorPage.tsx
- [x] P3-FE15: Add confidenceCalibration query (only for mcat_prep and step2_prep)
- [x] P3-FE16: Confidence Calibration section below Section Breakdown
- [x] P3-FE17: Top 3 overconfident topics with bars and delta label
- [x] P3-FE18: Well calibrated empty state when no overconfident topics
- [x] P3-FE19: Bar widths correct (confidence 0-100%, accuracy 0-100%)
- [x] P3-FE20: Section does NOT render for med_student_classes or premed_classes
- [x] P3-FE21: Loading skeleton while loadingCalibration

### Frontend - MasteryHeatmapPage.tsx
- [x] P3-FE22: Add viewMode state (mastery/calibration)
- [x] P3-FE23: Add confidenceCalibration query
- [x] P3-FE24: Calibration toggle button in controls
- [x] P3-FE25: Build calibrationMap (topicId to delta)
- [x] P3-FE26: Calibration view cell colors (orange/yellow/green/teal/grey)
- [x] P3-FE27: Calibration view shows delta inside cells
- [x] P3-FE28: Mastery view fully preserved
- [x] P3-FE29: Toggle updates colors without page reload
- [x] P3-FE30: No-data cells show grey not error
- [x] P3-FE31: Legend updates based on viewMode

### Cross-Feature Regression
- [x] P3-REG1: flashcards.reviewCard without confidenceRating still works
- [x] P3-REG2: customDecks.reviewCard without confidenceRating still works
- [x] P3-REG3: FSRS interval preview unaffected
- [x] P3-REG4: Phase 2 break mode unaffected
- [x] P3-REG5: All 254 existing tests still pass

### Checkpoint Gate
- [x] P3-C1: Read full Phase 3 section in todo.md - every item above is checked
- [x] P3-C2: pnpm test all pass
- [x] P3-C3: npx tsc --noEmit 0 errors
- [x] P3-C4: Save checkpoint

## Phase 4: Matching Cards

### Schema and Migration
- [x] P4-DB1: Add matching to cardType enum in custom_deck_cards in drizzle/schema.ts
- [x] P4-DB2: Run pnpm drizzle-kit generate and verify SQL only alters enum on custom_deck_cards
- [x] P4-DB3: Apply migration via webdev_execute_sql
- [x] P4-DB4: Verify existing basic and cloze cards unaffected

### Shared Types
- [x] P4-ST1: Add MatchingPair type and parseMatchingPairs, matchingPairsToString helpers to shared/types.ts
- [x] P4-ST2: vitest: parseMatchingPairs with valid JSON returns correct pairs
- [x] P4-ST3: vitest: parseMatchingPairs with invalid JSON returns empty array

### Server db.ts
- [x] P4-S1: Update addCustomDeckCard: accept cardType and matchingPairs, serialize to JSON
- [x] P4-S2: Update updateCustomDeckCard: same matchingPairs handling
- [x] P4-S3: Update getDueCustomDeckCards: add cardType to select query
- [x] P4-S4: vitest: addCustomDeckCard with cardType=matching and 4 pairs stores correct JSON in back
- [x] P4-S5: vitest: getCustomDeckWithCards returns parseable JSON for matching cards

### Server routers.ts
- [x] P4-R1: Update customDecks.addCard input: add cardType enum and matchingPairs optional
- [x] P4-R2: Validation: if cardType=matching and matchingPairs missing or less than 4 pairs throw BAD_REQUEST
- [x] P4-R3: Update customDecks.updateCard with same validation
- [x] P4-R4: Update generateMCForDeck: for matching cards, replace back with parsed pairs string before AI
- [x] P4-R5: vitest: addCard with cardType=matching and no matchingPairs returns BAD_REQUEST
- [x] P4-R6: npx tsc --noEmit 0 errors before touching frontend

### Frontend Card Editor CustomDecksPage.tsx
- [x] P4-FE1: Add cardType field to DeckCard type in CustomDecksPage.tsx
- [x] P4-FE2: Add Matching button to card type selector row in CardEditor
- [x] P4-FE3: When cardType=matching: hide Front/Back textareas; show pair inputs Term + Definition
- [x] P4-FE4: Add Add Pair button (disabled when pairs=8); Remove button (disabled when pairs=4)
- [x] P4-FE5: Show pair count label: X of 8 pairs
- [x] P4-FE6: Save Card button disabled until all pairs have non-empty term AND definition
- [x] P4-FE7: Show live preview below pair inputs: two shuffled columns
- [x] P4-FE8: Editing existing matching card: pre-populate pair inputs from parseMatchingPairs(card.back)
- [x] P4-FE9: Switching from Matching to Basic/Cloze: show confirmation dialog, clear pairs on confirm

### Frontend MatchingCardStudy Component
- [x] P4-MC1: Create client/src/components/MatchingCardStudy.tsx
- [x] P4-MC2: Props: pairs MatchingPair[], onComplete (score: number) => void
- [x] P4-MC3: Render two columns: shuffled terms left and shuffled definitions right
- [x] P4-MC4: Click term selected (teal border); click definition correct=green+lock, wrong=red flash+reset
- [x] P4-MC5: Show progress: X / Y matched
- [x] P4-MC6: When all matched: show score 100% and call onComplete(100)
- [x] P4-MC7: Give Up button: reveals all unmatched pairs and calls onComplete(partial score)
- [x] P4-MC8: Verify: works with 4 pairs and 8 pairs without layout overflow
- [x] P4-MC9: Verify: dark mode all text visible

### Frontend DeckStudyModes.tsx
- [x] P4-DM1: Add cardType field to DeckCard interface in DeckStudyModes.tsx
- [x] P4-DM2: FlashcardMode: when card.cardType=matching, render MatchingCardStudy; onComplete advances
- [x] P4-DM3: LearnMode: when card.cardType=matching, render MatchingCardStudy; score>=75%=Got It
- [x] P4-DM4: generateMCForDeck: matching cards excluded from MC generation
- [x] P4-DM5: Verify: switching between Basic, Cloze, Matching cards in same deck works without errors

### Frontend CustomDeckReviewPage.tsx
- [x] P4-CR1: When currentCard.cardType=matching: render MatchingCardStudy instead of front/back flip
- [x] P4-CR2: After matching completes: show rating buttons with auto-suggested rating
- [x] P4-CR3: Allow user to override auto-suggested rating
- [x] P4-CR4: FSRS interval preview still shows on rating buttons
- [x] P4-CR5: Confidence slider still appears after matching completes before rating buttons
- [x] P4-CR6: Verify: matching card with frontImageUrl renders image above matching game

### Frontend Card List View CustomDecksPage.tsx
- [x] P4-CL1: Add Matching badge (purple/violet) in card list
- [x] P4-CL2: Card list preview for matching cards: show X pairs instead of front/back text

### Cross-Feature Regression
- [x] P4-REG1: Anki import does not exist confirmed no guard needed
- [x] P4-REG2: AI card generation does not produce cardType=matching cards
- [x] P4-REG3: Cloze card rendering unaffected
- [x] P4-REG4: FSRS scheduling works for matching cards
- [x] P4-REG5: pnpm test all tests pass
- [x] P4-REG6: npx tsc --noEmit 0 errors

### Checkpoint Gate
- [x] P4-C1: Read full Phase 4 section in todo.md every item above is checked
- [x] P4-C2: pnpm test all pass
- [x] P4-C3: npx tsc --noEmit 0 errors
- [x] P4-C4: Save checkpoint

## Phase 5: Deck Sharing Marketplace

### Schema
- [x] P5-DB1: Add cloneCount int column (default 0) to sharedDecks in schema.ts
- [x] P5-DB2: Add avgRating float column (nullable) to sharedDecks in schema.ts
- [x] P5-DB3: Add ratingCount int column (default 0) to sharedDecks in schema.ts
- [x] P5-DB4: Add subjectTag varchar(64) (nullable) to sharedDecks in schema.ts
- [x] P5-DB5: Add examTag mysqlEnum (nullable) to sharedDecks in schema.ts
- [x] P5-DB6: Create deckRatings table in schema.ts (id, sharedDeckId, userId, rating, reviewText, createdAt, unique on sharedDeckId+userId)
- [x] P5-DB7: Add clonedFromId int (nullable) to customDecks in schema.ts
- [x] P5-DB8: Run pnpm drizzle-kit generate — verify SQL has 5 new columns + 1 new table + 1 customDecks column
- [x] P5-DB9: Apply migration via webdev_execute_sql
- [x] P5-DB10: Verify existing shared_decks rows have cloneCount=0, ratingCount=0, avgRating=NULL

### Server — db.ts
- [x] P5-S1: Add browseMarketplace(filters) helper — queries public decks, joins creator, orders by sort param
- [x] P5-S2: Add cloneSharedDeck(userId, sharedDeckId) — deep-copies cards, increments cloneCount, sets clonedFromId, returns new deck ID
- [x] P5-S3: Add rateSharedDeck(userId, sharedDeckId, rating, reviewText?) — upserts deck_ratings, recalculates avgRating + ratingCount
- [x] P5-S4: Update shareCustomDeck to accept subjectTag and examTag params and persist them

### Server — routers.ts
- [x] P5-R1: Add sharedDecks.browse publicProcedure — input: examTag, subjectTag, sort, limit, offset
- [x] P5-R2: Add sharedDecks.clone protectedProcedure — input: sharedDeckId — checks for existing clone via clonedFromId
- [x] P5-R3: Add sharedDecks.rate protectedProcedure — input: sharedDeckId, rating (1-5), reviewText?
- [x] P5-R4: Update customDecks.share mutation to accept subjectTag and examTag inputs
- [x] P5-R5: Import browseMarketplace, cloneSharedDeck, rateSharedDeck, deckRatings into routers.ts

### Server — Tests
- [x] P5-T1: vitest: browseMarketplace returns only isPublic=true decks
- [x] P5-T2: vitest: cloneSharedDeck copies all cards and increments cloneCount
- [x] P5-T3: vitest: rateSharedDeck upsert — rating twice updates existing row, not duplicate
- [x] P5-T4: vitest: sharedDecks.clone with non-existent sharedDeckId returns NOT_FOUND
- [x] P5-T5: vitest: sharedDecks.rate with rating=0 returns BAD_REQUEST
- [x] P5-T6: Run pnpm test — all tests pass

### TypeScript Gate
- [x] P5-TS1: Run npx tsc --noEmit — 0 errors before touching frontend

### Frontend — MarketplacePage.tsx
- [x] P5-F1: Create client/src/pages/MarketplacePage.tsx
- [x] P5-F2: Header: "Deck Marketplace" title + subtitle
- [x] P5-F3: Filter bar: exam tag pills (All/MCAT/Step 1/Step 2/Pre-Med/Other) + subject tag input + sort selector
- [x] P5-F4: Deck grid: title, creator name, card count, clone count, star rating, exam/subject tags, Clone button
- [x] P5-F5: Clone button calls sharedDecks.clone, navigates to /my-decks on success with toast
- [x] P5-F6: Already-cloned state: button shows "Already Cloned" (disabled)
- [x] P5-F7: Detail drawer: full description, 3 sample cards, Clone button, Rate form (1-5 stars + review text)
- [x] P5-F8: Empty state: "No decks found — be the first to share one!"
- [x] P5-F9: Unauthenticated users see "Sign in to clone" instead of Clone button
- [x] P5-F10: Mobile viewport — deck grid stacks to single column (responsive grid)

### Frontend — Route + Navigation
- [x] P5-N1: Add <Route path="/marketplace" component={MarketplacePage} /> in App.tsx
- [x] P5-N2: Add "Marketplace" link to MCAT track sub-nav in AppLayout.tsx
- [x] P5-N3: Add "Marketplace" link to Class track sub-nav in AppLayout.tsx
- [x] P5-N4: Add "Marketplace" link to mobile nav in AppLayout.tsx
- [x] P5-N5: Add "Browse Marketplace" CTA card to ClassStudyingDashboard in Dashboard.tsx
- [x] P5-N6: Add "Browse Marketplace" CTA card to ExamPrepDashboard in Dashboard.tsx

### Frontend — CustomDecksPage.tsx Share to Marketplace
- [x] P5-CE1: Add "Share to Marketplace" button in the deck settings panel (3-dot menu)
- [x] P5-CE2: "Share to Marketplace" opens a modal with deck title (pre-filled), description, examTag selector, subjectTag input
- [x] P5-CE3: Modal "Publish" button calls updated customDecks.share with subjectTag + examTag
- [x] P5-CE4: After publish: show share link + "View on Marketplace" button
- [x] P5-CE5: Warning shown if deck has < 10 cards (but still allows publishing)

### Cross-Feature Regression
- [x] P5-REG1: Existing sharedDecks.getByToken still works (no breaking changes)
- [x] P5-REG2: Existing sharedDecks.import still works
- [x] P5-REG3: Cloned deck appears in customDecks.list for the user
- [x] P5-REG4: Cloned deck cards include cardType correctly (basic/cloze/matching all preserved)

### Final Gates
- [x] P5-GATE1: Run pnpm test — all tests pass
- [x] P5-GATE2: Run npx tsc --noEmit — 0 errors
- [x] P5-GATE3: Read full Phase 5 section of todo.md — every item above is [x]
- [x] P5-GATE4: Save checkpoint

## Phase 6 — Image Occlusion Cards (Mar 8, 2026)

### Schema & Migration
- [x] P6-SM1: Add image_occlusion to cardType enum in drizzle/schema.ts
- [x] P6-SM2: Add occlusionData text column to custom_deck_cards in schema.ts
- [x] P6-SM3: Run pnpm drizzle-kit generate and verify SQL
- [x] P6-SM4: Apply migration via webdev_execute_sql
- [x] P6-SM5: Verify existing cards unaffected (occlusionData = NULL)

### Shared Types
- [x] P6-ST1: Add OcclusionBox type to shared/types.ts
- [x] P6-ST2: Add OcclusionData type to shared/types.ts
- [x] P6-ST3: Add parseOcclusionData function to shared/types.ts
- [x] P6-ST4: Write vitest for parseOcclusionData (valid JSON, invalid JSON)

### Server db.ts
- [x] P6-DB1: Update addCustomDeckCard to accept occlusionData + image_occlusion cardType
- [x] P6-DB2: Update updateCustomDeckCard with same occlusionData handling
- [x] P6-DB3: Add occlusionData to getDueCustomDeckCards select
- [x] P6-DB4: Write vitest for addCustomDeckCard with image_occlusion

### Server routers.ts
- [x] P6-RT1: Update addCard input: add image_occlusion to enum + occlusionData zod schema
- [x] P6-RT2: Add BAD_REQUEST validation for image_occlusion without occlusionData in addCard
- [x] P6-RT3: Update updateCard with same validation
- [x] P6-RT4: Update generateMCForDeck: use box labels as card content for image_occlusion cards
- [x] P6-RT5: Update importByToken: detect Image Occlusion note type
- [x] P6-RT6: TypeScript gate: npx tsc --noEmit 0 errors before frontend

### Frontend - ImageOcclusionEditor
- [x] P6-FE1: Create ImageOcclusionEditor.tsx component
- [x] P6-FE2: Image upload step with drag-and-drop
- [x] P6-FE3: Draw boxes with click-and-drag (percentage coords)
- [x] P6-FE4: Label input per box, delete button on hover
- [x] P6-FE5: Add Box / Select mode toolbar, box count display

### Frontend - ImageOcclusionStudy
- [x] P6-FS1: Create ImageOcclusionStudy.tsx component
- [x] P6-FS2: Render base image with grey boxes (labels hidden)
- [x] P6-FS3: Click to reveal box label (turns teal)
- [x] P6-FS4: Reveal All button
- [x] P6-FS5: I knew it / I did not know it per box, score calculation
- [x] P6-FS6: Done button calls onComplete(score)
- [x] P6-FS7: Empty boxes error state, dark mode support

### Frontend - Card Editor Integration
- [x] P6-CE1: Add Image Occlusion button to card type selector
- [x] P6-CE2: Hide Front/Back fields when cardType === image_occlusion, show ImageOcclusionEditor
- [x] P6-CE3: Save button disabled until at least 1 box with non-empty label
- [x] P6-CE4: Pre-populate ImageOcclusionEditor when editing existing image occlusion card
- [x] P6-CE5: Add Image Occlusion badge (amber) in card list
- [x] P6-CE6: Card list preview: show base image thumbnail + X boxes count

### Frontend - Study Mode Integration
- [x] P6-SMF: DeckStudyModes FlashcardMode: render ImageOcclusionStudy for image_occlusion cards
- [x] P6-SML: DeckStudyModes LearnMode: same; score >= 75% = Got It
- [x] P6-SMR: CustomDeckReviewPage: render ImageOcclusionStudy; auto-suggest rating from score

### Cross-Feature Regression
- [x] P6-CR1: Verify basic, cloze, matching cards unaffected
- [x] P6-CR2: Verify generateMCForDeck handles image_occlusion without throwing
- [x] P6-CR3: Verify deck list shows correct badge for all 4 card types
- [x] P6-CR4: Run pnpm test all tests pass
- [x] P6-CR5: Run npx tsc --noEmit 0 errors

### Checkpoint
- [x] P6-CP1: Mark all items complete in todo.md
- [x] P6-CP2: Save checkpoint

## Bug Fix — YouTube Links Not Working
- [x] Fix YouTube links in Review Builder / Study Notes — LLM says "cannot access external websites" instead of fetching transcript server-side

## Mobile Layout Audit
- [ ] Fix AIStudyHubPage tab bar overflow — tabs stack/overlap on 375px mobile
- [ ] Audit AppLayout sub-nav overflow on mobile
- [ ] Audit all page headers for overflow/stacking on mobile
- [ ] Audit Dashboard pages for mobile layout issues
- [ ] Audit CustomDecksPage for mobile layout issues
- [ ] Audit MarketplacePage for mobile layout issues
- [ ] Audit CustomDeckReviewPage for mobile layout issues
- [ ] Audit DeckStudyModes for mobile layout issues
- [ ] Audit QuizPage for mobile layout issues
- [ ] Audit ProfilePage for mobile layout issues

## Mobile Layout Audit (Mar 2026)
- [x] Audit all pages for mobile layout stacking/overflow issues
- [x] Fix CustomDecksPage "My Decks" header — wrap title+buttons on mobile (flex-col sm:flex-row)
- [x] Fix CustomDecksPage deck detail header — wrap deck title+Share button on mobile
- [x] Fix CustomDecksPage action buttons — icon-only on mobile (Import from Anki, New Exam)
- [x] Fix PracticeExamsPage sticky header — icon-only "Add Exam Material" button on mobile
- [x] Fix StudyGroupsPage header — wrap title+New Group button on mobile (flex-col sm:flex-row)
- [x] Fix PracticeExamTakePage top bar — collapse Pause/Resume and End Section button text on mobile
- [x] Fix ChatPage header — truncate long subtitle text on mobile
- [x] Fix QuizPage header — wrap question count + High-Yield toggle on mobile (flex-col sm:flex-row)

## Feynman Mode Voice Notes (Mar 2026)
- [x] Add voice recording button to FeynmanPage (the explanation input screen)
- [x] Upload recorded audio to S3 and transcribe with Whisper API
- [x] Auto-fill the explanation textarea with the transcription
- [x] Add tRPC procedure: feynman.transcribeVoice (upload audio URL → transcription)
- [x] Show recording state (mic pulsing, timer, stop button)
- [x] Handle mobile browser mic permissions gracefully
- [x] Write vitest test for feynman.transcribeVoice procedure

## YouTube Transcript 429 Fix (Mar 2026)
- [x] Add retry with exponential backoff for YouTube transcript extraction (429 rate limit)
- [x] Show user-friendly error message with a "Try again in a moment" suggestion
- [ ] Cache successful transcripts to avoid re-fetching the same video

## Progress Indicator + Session Resume (Mar 2026)
- [x] Add "Card X of Y" label and progress bar to StudyModePage
- [x] Add session resume via sessionStorage to StudyModePage (restore card index on reload)
- [x] Add "Card X of Y" label and progress bar to LearnModePage
- [x] Add session resume via sessionStorage to LearnModePage (restore card index on reload)
- [x] Clear saved session when user completes or explicitly restarts

## Sentry Error Monitoring (Mar 2026)
- [x] Install @sentry/react and @sentry/node packages
- [x] Store VITE_SENTRY_DSN and SENTRY_DSN as secrets
- [x] Initialize Sentry in frontend entry point (main.tsx) with error boundary
- [x] Initialize Sentry in backend server entry point
- [x] Wrap React app with Sentry error boundary
- [x] Add Sentry to Express error handler on backend (500+ errors)
- [x] Verify TypeScript clean and all tests pass (360/360)
