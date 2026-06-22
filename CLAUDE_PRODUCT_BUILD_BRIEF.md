# Claude Product Build Brief — EstiaTuition Parent Portal + Thea Diagnostic

## Context

We are building an EstiaTuition product prototype to show Brian. EstiaTuition is a UK online tutoring / EdTech brand. The commercial objective is to turn Estia from a tutoring-heavy service into a more scalable learning product using diagnostics, video learning, multiple-choice practice, parent-visible progress, and tutor support.

The current prototype is a static browser product built with vanilla HTML/CSS/JavaScript. It demonstrates the core journey:

```text
Parent Portal → Child Set-Up → Thea Diagnostic → Diagnostic Report → Video + MCQ Learning Path
```

The product should feel polished enough for Brian to understand the commercial opportunity, parent value proposition, and future product architecture.

## Current Files

Local project folder:

```text
/Users/briankay/estia-parent-thea-product-prototype
```

Current files:

```text
index.html
styles.css
app.js
README.md
.github/workflows/pages.yml
.nojekyll
estia-thea-demo-standalone.html
```

The app is currently static and client-side only. It uses browser localStorage for demo state.

## Current Prototype Features

### 1. Parent Portal

Purpose: parent reassurance and visible value.

Current screen includes:

- Parent account card
- Streak metric
- Weekly accuracy/progress signal
- Streak shields
- Parent proof insight
- CTA to set up child profile

### 2. Child Set-Up

Purpose: collect minimum information needed to personalise the diagnostic.

Fields:

- Child first name
- Year group
- Subject focus: Maths, English, 11+
- Main parent concern
- 30-day goal

### 3. Thea Diagnostic

Purpose: introduce Thea as the child-friendly AI learning guide.

Current flow:

- Thea welcomes the child
- Shows a placeholder video lesson card
- Starts a 5-question multiple-choice diagnostic
- Questions currently focus on Maths: fractions, percentages, ratio/scaling

### 4. Diagnostic Report

Purpose: translate child performance into parent-friendly language.

Current output:

- Diagnostic score
- Strength statement
- Development area
- CTA to open the learning path

### 5. Video + MCQ Learning Path

Purpose: show the post-diagnostic product structure.

Current lesson cards:

- Fractions foundation
- Percentages starter
- Word problem confidence
- Ratio basics
- Mixed confidence sprint
- Parent proof checkpoint

Also includes a parent-visible weekly summary with:

- Completed lessons
- Confidence signal
- Thea recommendation
- CTA to book one focused tutor session

## Commercial Product Logic

This is not just a nice learning app. The product must support EstiaTuition’s business model:

```text
Lead generation → conversion → daily habit → parent-visible progress → retention → upsell
```

The product should increase:

- Parent confidence
- Trial-to-paid conversion
- 30-day retention
- Tutor productivity
- Upsell into 1-to-1 tutoring sessions
- Perceived value of Estia beyond live tutoring

Brian’s decision framework:

```text
Cash generation → liquidity → profitability
```

Any product feature should be judged by whether it improves conversion, retention, margin, tutor productivity, or parent-perceived progress.

## Desired Product Direction

Build this into a more complete demo/product prototype, not just a landing page.

The experience should feel like:

- A parent signs in
- Adds or selects a child
- The child completes a friendly Thea diagnostic
- Thea identifies strengths and gaps
- The product recommends short video lessons
- Each video is followed by MCQs
- Progress feeds back into the parent portal
- Tutor view highlights weak areas
- Parent sees a weekly progress report
- Estia has a clear upsell CTA into tutoring

## Important Product Principles

### 1. Parent-first commercial experience

Parents are the paying customer. They need to see:

- What my child did
- What improved
- Where they are struggling
- What Estia recommends next
- Why this is worth paying for

The parent portal must not be too academic. It should translate learning into reassurance.

### 2. Child-friendly Thea experience

Thea should feel warm, safe, encouraging, and non-judgemental.

Tone:

- “This is not a test.”
- “Let’s find your best starting point.”
- “Mistakes help me choose the right lesson for you.”

Avoid pressure, shame, leaderboards, or public comparison.

### 3. Videos + MCQs as the core learning loop

The main learning unit should become:

```text
Short video → 3–6 multiple-choice questions → instant explanation → confidence signal → next recommendation
```

Videos can be placeholders for now but should be represented as real lesson modules.

### 4. Tutor support, not tutor replacement

The product should help tutors by showing:

- Last diagnostic result
- Weak topics
- Repeated mistakes
- Suggested next tutor focus
- Parent concerns

It should position AI as tutor productivity and learning personalisation, not as a replacement for tutors.

### 5. Retention mechanics

Use light Duolingo-style habit mechanics, but private and parent-safe:

- Streaks
- Shields
- Badges
- Weekly milestones
- 10-minute daily practice
- Parent praise moments

No public leaderboards.

## Recommended Next Build Features

Please extend the prototype with the following features in priority order.

### Phase 1 — Make the demo feel like a real product

1. **Add a proper Parent Dashboard home screen**
   - Child selector
   - Today’s learning status
   - Weekly progress card
   - Thea recommendation
   - Book tutor session CTA
   - “View report” button

2. **Add Child Dashboard after setup**
   - Greeting from Thea
   - Today’s recommended video lesson
   - Current streak
   - Start practice button
   - Badge/milestone progress

3. **Improve Thea Diagnostic**
   - Add intro step before video
   - Show question progress
   - Add instant feedback after each answer
   - Track topics missed
   - Generate more nuanced diagnostic results

4. **Add MCQ explanations**
   - After each answer, show why the answer is correct
   - Keep explanations child-friendly

5. **Add Parent Weekly Report screen**
   - Weekly activity
   - Accuracy trend
   - Strengths
   - Gaps
   - Tutor recommendation
   - CTA: book focused tutor session

### Phase 2 — Add tutor and admin value

6. **Tutor Weak-Area View**
   - Student profile
   - Last diagnostic score
   - Weak topics
   - Common mistake pattern
   - Suggested tutor focus
   - Parent concern

7. **Admin Pilot Dashboard**
   - Student list
   - Streak status
   - Diagnostic completion
   - Lessons completed
   - Parent report status
   - Risk flag

### Phase 3 — Make it demo-ready for Brian

8. **Add Brian Demo Mode**
   - One-click guided walkthrough
   - Demo data preloaded
   - Clear labels explaining commercial purpose of each screen

9. **Add product architecture page**
   - Show future system modules:
     - Parent Portal
     - Thea Diagnostic Engine
     - Video Lesson Library
     - MCQ Question Bank
     - Progress Engine
     - Tutor Dashboard
     - Admin Dashboard
     - CRM/payment integrations later

10. **Add pricing/packaging concept screen**
    - Free diagnostic
    - Study Hub subscription
    - Study Hub + weekly tutor session
    - Premium tutoring + Thea reports

## Suggested Information Architecture

Recommended screens/routes or sections:

```text
/parent-dashboard
/child-setup
/child-dashboard
/thea-diagnostic
/diagnostic-results
/learning-path
/lesson
/weekly-report
/tutor-view
/admin-dashboard
/product-architecture
```

If keeping it vanilla JS, use internal state and screen rendering. If converting to React/Next.js, use these as routes/components.

## UX Tone

Brand feel:

- Premium but warm
- Parent-trustworthy
- Child-safe
- Clear and commercially credible
- Less “toy app”, more “modern education platform”

Copy style:

- Short, reassuring, outcome-led
- Avoid technical AI jargon on parent-facing screens
- Use “Thea recommends…” rather than “AI model output…”

Example parent copy:

> Amelia completed 3 short lessons this week. She is gaining confidence with fractions, but still needs support applying percentages in word problems. Thea recommends one focused tutor session and two 10-minute practice blocks next week.

Example child copy:

> Nice work. You got the method right, but the numbers were tricky. Let’s try one more together.

## Data Model to Simulate

Use realistic demo data, even if stored client-side.

Suggested objects:

```js
parent = {
  name,
  email,
  children: []
}

child = {
  id,
  name,
  yearGroup,
  subjectFocus,
  parentConcern,
  goal,
  streak,
  shieldsRemaining,
  badges,
  diagnosticResults,
  learningPath,
  weeklyReports
}

question = {
  id,
  subject,
  topic,
  difficulty,
  prompt,
  options,
  answer,
  explanation
}

lesson = {
  id,
  title,
  subject,
  topic,
  videoPlaceholder,
  questions,
  completionStatus
}

weeklyReport = {
  weekNumber,
  lessonsCompleted,
  accuracyTrend,
  strength,
  gap,
  theaRecommendation,
  tutorCTA
}
```

## Technical Recommendation

### Short-term

Keep it static and easy to deploy via GitHub Pages while the product logic is still being shaped.

Use:

- HTML
- CSS
- Vanilla JS
- localStorage
- GitHub Pages

### Next stage

When the experience is approved by Brian, rebuild as:

- Next.js / React
- Tailwind or a design system
- Supabase/Firebase/Postgres for data
- Auth for parent/child/tutor/admin roles
- Video library integration
- Question bank CMS
- CRM/email integration

Do not overbuild backend before Brian approves the core product flow.

## Deployment Goal

Current goal:

- Push to GitHub repo: `estia-thea-prototype`
- Deploy via GitHub Pages
- Share live URL with Brian

Expected URL:

```text
https://<github-username>.github.io/estia-thea-prototype/
```

## Acceptance Criteria for Next Build

The next version is successful if Brian can open the link and understand in under 3 minutes:

1. What the parent sees
2. What the child does
3. Who Thea is
4. How videos and MCQs work
5. How diagnostics create a learning path
6. How parents see progress
7. How tutors benefit
8. How Estia can monetise and retain families

## Strategic Framing for Brian

The product should be positioned as:

> EstiaTuition’s AI-powered learning intelligence layer: diagnosing each child, guiding daily learning through short video and MCQ loops, proving progress to parents, and helping tutors focus on the highest-value support.

Commercial promise:

> More visible progress per child, more parent confidence, better retention, and more scalable learning value without increasing tutor workload linearly.

## Immediate Claude Task

Please review the current prototype and improve it into a stronger Brian-ready product demo. Prioritise:

1. Parent Dashboard
2. Child Dashboard
3. Better Thea Diagnostic with answer feedback
4. Parent Weekly Report
5. Tutor Weak-Area View
6. Brian Demo Mode / guided walkthrough

Keep the prototype static and deployable to GitHub Pages unless instructed otherwise.
