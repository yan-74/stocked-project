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

## Antoine History

<!-- Entries will be appended below -->

### 30/1/2026 - Lightweight charts Candlestick Chart extent

**Prompt:** Make the most advanced and featured chart possible with this library (candles)
**Changes:** None - Was used as inspiration when writing the code for the candlestick chart and general understanding of Lightweight charts
**Files Modified:** No files modified - Used for Research
---

### 2/4/2025 Lightweight charts : Baseline Chart

**Prompt:** Show me how to make a baseline chart in Lightweight Charts V5
**Changes:** None - Used as inspiration/explanation for the baseline chart
**Files Modified:** No files modified - Used for Research
---

### 2/11/2026 - Generate baseline test file for transactions API

**Prompt:** generate a testfile for this (no need to test supabase as we have no dev environment yet) (See <attachments> above for file contents. You may not need to search or read the file again.)
**Changes:** Provided a baseline server/test/transactions.test.js file using Supertest and Sinon to test route logic and error handling, without actual Supabase calls.
**Files Modified:** server/test/transactions.test.js (to be created)
---

### 2/11/2026 - Add JSDoc comments to stock-info.mjs and transactions.mjs

**Prompt:** comment both of these files using JSDOC comments (See <attachments> above for file contents. You may not need to search or read the file again.)
**Changes:** Added JSDoc comments to server/routes/stock-info.mjs and server/routes/transactions.mjs for clarity and maintainability.
**Files Modified:** server/routes/stock-info.mjs, server/routes/transactions.mjs
