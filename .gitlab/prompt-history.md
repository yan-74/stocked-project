# Prompt History

This file tracks prompts used when proposing code changes to maintain context and decision history.

## Format

Each entry should follow this structure:
```
### [Date] - [Brief Description]
**Prompt:** [The actual prompt/request]
**Changes:** [Summary of changes made]
**Files Modified:** [List of files]
---
```

## History

<!-- Entries will be appended below -->

### 30/1/2026 - Lightweight charts Candlestick Chart extent
**Prompt:** Make the most advanced and featured chart possible with this library (candles)
**Changes:** None - Was used as inspiration when writing the code for the candlestick chart and general understanding of Lightweight charts
**Files Modified:** No files modified - Used for Research

### 2/4/2025 Lightweight charts : Baseline Chart
**Prompt:** Show me how to make a baseline chart in Lightweight Charts V5
**Changes:** None - Used as inspiration/explanation for the baseline chart
**Files Modified:** No files modified - Used for Research

### 2/4/2026 - Generate example data for course 1
**Prompt:** here is the structure of data we are using for our candlestick chart: const data = [ { time: '2018-12-22', open: 75.16, high: 82.84, low: 36.16, close: 45.72 }, { time: '2018-12-23', open: 45.12, high: 53.90, low: 45.12, close: 48.09 }, ]; give me data for an exercise relating to break of structure that has one candle that is the clear break of structure
**Changes:** Added generated candlestick data to Course.jsx to be used for the Backtested Visualizer
**Files Modified:** Course.jsx
---

### 2/6/2026 - Add comment section CSS styling

**Prompt:** Add dark-themed CSS styles for the CommentSection component including form inputs, comment cards with avatar/badge display, and login prompt styling.
**Changes:** Created CommentSection.css with dark theme styles for the comment form (inputs, textarea, submit button), comment card layout (avatar, username, badge, timestamp), and empty/login-prompt states. Consistent with the project's dark color palette (#242424, #2d2d2d, #374151, #4ade80).
**Files Modified:** client/src/components/CommentSection.css
---

### 2/11/2026 - Generate JSON data for course details

**Prompt:** Take the contents of Course.jsx and format it into JSON data in course-data.js so that Course can be a reusable component that takes in data.
**Changes:** Added generated course JSON data for course 1 in course-data.js so that a list of courses can be generated
**Files Modified:** client/src/data/course-data.js
---

### 2/13/2026 - Update AGENTS.md to reflect actual codebase

**Prompt:** Update AGENTS.md to match reality : fix tech references, file extensions, route filenames, project structure, env var references, and port numbers.
**Changes:** Updated 12 sections across AGENTS.md: Tech Stack (removed TailwindCSS), Key Dependencies (Express 5, React 19, react-router 7, removed dotenv/finnhub/multer, added node-cache/lightweight-charts), Project Structure (complete rewrite to match actual .mjs files, routes, pages, directories), Environment Variables (PORT 5000→3000, removed VITE_API_URL), API Specification (stock endpoint path param, added questions endpoint), PoC Requirements (updated checkboxes to reflect completed work), Component Patterns (removed Tailwind classes), File Naming (.mjs), Testing (Jest→Mocha/Chai with ESM), Server Proxy Pattern (ESM), GitLab CI/CD (actual pipeline summary), Troubleshooting (index.js→app.mjs).
**Files Modified:** AGENTS.md
---

### 2/13/2026 - Skip Draft MR pipelines and harden CI flow

**Prompt:** Can you look at the .gitlab-ci.yml ? We don't want to run the pipeline for Draft MRs. Also check if there's any improvement to be made to it
**Changes:** Updated pipeline workflow rules to skip `merge_request_event` pipelines when MR is Draft/WIP. Added `lint-client` job for the existing lint stage. Improved default job settings with `interruptible: true`, cache `policy: pull-push`, and normalized cache paths. Restricted `build-app-archive` and `deploy` jobs to `main`/`staging` branch pipelines so release/deploy do not run in MR pipelines.
**Files Modified:** .gitlab-ci.yml
---

### 2/13/2026 - Fix lint-client pipeline failures

**Prompt:** The lint-client job fails after this change. Can you fix the lint issues.
**Changes:** Fixed `react-refresh/only-export-components` by moving `AuthContext` into a separate non-component file (`authContext.js`) and updating imports in `AuthContext.jsx` and `useAuth.js`. Removed unused `useEffect` import from `Course.jsx` to satisfy `no-unused-vars`. Verified with `npm run lint` in `client/` (passes).
**Files Modified:** client/src/auth/authContext.js, client/src/auth/AuthContext.jsx, client/src/auth/useAuth.js, client/src/pages/Course.jsx
---

### 2/14/2026 - Polish dashboard CSS to match mockup

**Prompt:** Refine the CSS to match our mockups.
**Changes:** Refined dashboard styling to better match the logged-in mockup: added panel shell styles with `fieldset/legend`, tuned spacing/typography, added sidebar filter/list placeholder styling, and improved chart/stat section visual structure while keeping footer visible.
**Files Modified:** client/src/components/pages/Dashboard.css
---

### 2/14/2026 - Remove chart interval CSS and add daily-stats note style

**Prompt:** Look at these comments my teammate left and implement them. Remove the chart intervals entirely.
**Changes:** Removed chart interval toolbar styles from `Dashboard.css` and added `.dashboard-stats-note` styling to support daily-context copy for open/high/low values.
**Files Modified:** client/src/components/pages/Dashboard.css
