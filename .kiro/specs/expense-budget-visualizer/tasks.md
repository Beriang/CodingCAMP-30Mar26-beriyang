# Implementation Plan: Expense Budget Visualizer

## Overview

Build a client-side single-page web app using plain HTML, CSS, and JavaScript. No build step, no framework. All data persists to localStorage. Chart.js loaded from CDN.

## Tasks

- [x] 1. Scaffold project structure and base HTML
  - Create `index.html` with all sections: `<header>`, `#balance`, `#add-form`, `#history`, `#chart`, `#summary`
  - Add Chart.js CDN `<script>` tag
  - Link `css/style.css` and `js/app.js`
  - Create empty `css/style.css` and `js/app.js` files
  - _Requirements: 1.1_

- [x] 2. Implement storage and state layer
  - [x] 2.1 Implement localStorage read/write helpers in `app.js`
    - Write `loadState()` to read all four `ebv_*` keys, parse JSON, handle missing/malformed data by resetting to defaults
    - Write `saveState()` to serialize and write all keys
    - Catch `SecurityError` / `QuotaExceededError` and `JSON.parse` errors; show a non-blocking warning banner on failure
    - _Requirements: 1.1, 3.1, 8.2, 9.1_
  - [x] 2.2 Define in-memory `AppState` object and initialize it from `loadState()` on page load
    - Include `transactions`, `categories` (built-ins: Food, Transport, Fun), `spendingLimit`, `theme`, `sortKey`, `sortDir`
    - _Requirements: 1.1, 9.1_

- [x] 3. Implement transaction add and form validation
  - [x] 3.1 Build the transaction input form in `index.html`
    - Fields: `name` (text, required), `amount` (number, required), `category` (select with built-in options + "Add custom..." option)
    - Add inline error message elements for name and amount
    - _Requirements: 1.1, 1.3, 9.1_
  - [x] 3.2 Implement `addTransaction(name, amount, category)` in `app.js`
    - Generate `id` via `crypto.randomUUID()` (fallback to `Date.now().toString()`)
    - Trim name, reject empty/whitespace names and non-positive amounts with inline error messages
    - Push to `AppState.transactions`, call `saveState()`, then re-render
    - _Requirements: 1.1, 1.2, 1.3_
  - [ ]* 3.3 Write property test for transaction addition round-trip (Property 1)
    - **Property 1: Transaction addition round-trip**
    - **Validates: Requirements 1.1, 1.2**
  - [ ]* 3.4 Write property test for invalid input rejection (Property 2)
    - **Property 2: Invalid input rejection**
    - **Validates: Requirements 1.3**

- [x] 4. Implement running balance display
  - [x] 4.1 Implement `computeBalance(transactions)` returning the sum of all amounts
    - Render the result into `#balance` after every add/delete
    - _Requirements: 2.1_
  - [ ]* 4.2 Write property test for balance equals sum invariant (Property 3)
    - **Property 3: Balance equals sum invariant**
    - **Validates: Requirements 2.1**

- [x] 5. Implement transaction history list and delete
  - [x] 5.1 Implement `renderTransactionList()` in `app.js`
    - Render a `<ul>` inside `#history` with one `<li>` per transaction showing name, amount, category, date
    - Apply spending-limit highlight CSS class to items where `amount > spendingLimit`
    - _Requirements: 3.1, 7.1_
  - [x] 5.2 Implement `deleteTransaction(id)` in `app.js`
    - Remove the transaction from `AppState.transactions`, call `saveState()`, re-render list, balance, chart, and summary
    - _Requirements: 3.1_
  - [ ]* 5.3 Write property test for transaction deletion round-trip (Property 4)
    - **Property 4: Transaction deletion round-trip**
    - **Validates: Requirements 3.1**

- [x] 6. Checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement pie chart via Chart.js
  - [x] 7.1 Implement `computeCategoryTotals(transactions)` returning `{ [category]: totalAmount }`
    - _Requirements: 4.1_
  - [x] 7.2 Implement `renderChart()` using Chart.js on the `<canvas>` in `#chart`
    - One slice per distinct category, value = category total
    - Destroy and recreate chart instance on each update
    - Catch `ReferenceError` if Chart.js CDN failed; hide `#chart` and show "Chart unavailable" message
    - _Requirements: 4.1_
  - [ ]* 7.3 Write property test for chart data matching category totals (Property 5)
    - **Property 5: Chart data matches category totals**
    - **Validates: Requirements 4.1**

- [x] 8. Implement monthly summary
  - [x] 8.1 Implement `computeMonthlySummary(transactions)` grouping by `YYYY-MM`
    - Return array of `{ month, total, byCategory }` objects
    - _Requirements: 5.1_
  - [x] 8.2 Implement `renderSummary()` writing the monthly summary into `#summary` as a table
    - _Requirements: 5.1_
  - [ ]* 8.3 Write property test for monthly summary filters by month (Property 6)
    - **Property 6: Monthly summary filters by month**
    - **Validates: Requirements 5.1**

- [x] 9. Implement sort controls
  - [x] 9.1 Add sort control buttons/selects to the `#history` section in `index.html`
    - Sort by amount (asc/desc) and by category (asc/desc)
    - _Requirements: 6.1, 6.2_
  - [x] 9.2 Implement `sortTransactions(transactions, key, dir)` returning a sorted copy
    - Persist `sortKey` and `sortDir` to `AppState`; re-render list on change
    - _Requirements: 6.1, 6.2_
  - [ ]* 9.3 Write property test for sort produces ordered output (Property 7)
    - **Property 7: Sort produces ordered output**
    - **Validates: Requirements 6.1, 6.2**

- [x] 10. Implement spending limit
  - [x] 10.1 Add a spending limit input field to `index.html` (numeric, saves on change)
    - Store value in `AppState.spendingLimit` and persist via `saveState()`
    - _Requirements: 7.1_
  - [x] 10.2 Apply/remove highlight CSS class in `renderTransactionList()` based on `amount > spendingLimit`
    - _Requirements: 7.1_
  - [ ]* 10.3 Write property test for spending limit highlight invariant (Property 8)
    - **Property 8: Spending limit highlight invariant**
    - **Validates: Requirements 7.1**

- [x] 11. Implement dark/light theme toggle
  - [x] 11.1 Add theme toggle button to `<header>` in `index.html`
    - _Requirements: 8.1, 8.2_
  - [x] 11.2 Implement `toggleTheme()` in `app.js`
    - Switch `data-theme` attribute on `<html>` between `"light"` and `"dark"`
    - Persist new value to `ebv_theme` via `saveState()`
    - On page load, read `ebv_theme` from localStorage and apply before first render
    - _Requirements: 8.1, 8.2_
  - [ ]* 11.3 Write property test for theme toggle and persistence round-trip (Property 9)
    - **Property 9: Theme toggle and persistence round-trip**
    - **Validates: Requirements 8.1, 8.2**

- [x] 12. Implement custom categories
  - [x] 12.1 Handle "Add custom..." option in the category `<select>`
    - Prompt user for a new category name, deduplicate, push to `AppState.categories`, persist, and re-render the select
    - _Requirements: 9.1_
  - [ ]* 12.2 Write property test for custom category availability (Property 10)
    - **Property 10: Custom category availability**
    - **Validates: Requirements 9.1**

- [x] 13. Implement CSS styling
  - [x] 13.1 Write `css/style.css` with CSS custom properties for all color values
    - Define `[data-theme="light"]` and `[data-theme="dark"]` variable sets
    - Style all sections, form, transaction list, highlight class, table, and chart container
    - Ensure mobile-friendly layout (responsive, touch-friendly tap targets)
    - _Requirements: 7.1, 8.1_

- [x] 14. Wire everything together and final integration
  - [x] 14.1 Ensure all event listeners are registered on `DOMContentLoaded` in `app.js`
    - Form submit → `addTransaction` → re-render balance, list, chart, summary
    - Delete buttons → `deleteTransaction` → re-render all
    - Sort controls → `sortTransactions` → re-render list
    - Spending limit input → update state → re-render list
    - Theme toggle → `toggleTheme`
    - Category select "Add custom..." → `addCustomCategory` → re-render select
    - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 6.2, 7.1, 8.1, 9.1_
  - [ ]* 14.2 Write integration tests for add → delete → balance = 0 flow
    - Test malformed localStorage JSON recovery
    - Test Chart.js absence graceful degradation
    - _Requirements: 1.1, 2.1, 3.1_

- [x] 15. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) with minimum 100 iterations each
- Each property test must include a comment: `// Feature: expense-budget-visualizer, Property N: <property text>`
- No build step required — all files are plain HTML/CSS/JS, Chart.js loaded from CDN
