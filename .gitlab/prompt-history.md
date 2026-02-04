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

```
### 2/4/2026 - Generate example data for course 1
**Prompt:** here is the structure of data we are using for our candlestick chart: const data = [ { time: '2018-12-22', open: 75.16, high: 82.84, low: 36.16, close: 45.72 }, { time: '2018-12-23', open: 45.12, high: 53.90, low: 45.12, close: 48.09 }, ]; give me data for an exercise relating to break of structure that has one candle that is the clear break of structure
**Changes:** Added generated candlestick data to Course.jsx to be used for the Backtested Visualizer
**Files Modified:** Course.jsx
---
```