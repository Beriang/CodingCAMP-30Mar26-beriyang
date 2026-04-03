# Design: Expense Budget Visualizer

## Overview

A mobile-friendly, client-side single-page web application for tracking daily spending. The app runs entirely in the browser with no backend — all data is persisted to `localStorage`. It is built with plain HTML, one CSS file, and one JavaScript file.

Core capabilities:
- Add transactions (name, amount, category)
- View a running balance
- Browse and delete transaction history
- Visualize spending by category via pie chart (Chart.js)
- View a monthly summary
- Sort transactions by amount or category
- Highlight spending that exceeds a user-defined limit
- Toggle between dark and light mode

---

## Architecture

The app is a single HTML page (`index.html`) with a strict file layout:

```
index.html
css/
  style.css
js/
  app.js
```

All application logic lives in `js/app.js`. There is no build step, no bundler, and no framework. Chart.js is loaded from a CDN.

### Data Flow

```mermaid
flowchart TD
    UI[User Interaction] --> Logic[app.js - Event Handlers]
    Logic --> Store[localStorage]
    Store --> Logic
    Logic --> DOM[DOM Update]
    Logic --> Chart[Chart.js Render]
```

### Module Responsibilities (within app.js)

The single JS file is organized into logical sections:

| Section | Responsibility |
|---|---|
| Storage | Read/write transactions and settings to localStorage |
| State | In-memory representation of current data |
| Transactions | Add, delete, sort, filter transactions |
| Balance | Compute running total |
| Categories | Manage built-in and custom categories |
| Spending Limit | Check and highlight over-limit spending |
| Chart | Render/update pie chart via Chart.js |
| Monthly Summary | Aggregate transactions by month |
| Theme | Toggle dark/light mode, persist preference |
| UI Rendering | Re-render lists, summaries, and charts |

---

## Components and Interfaces

### HTML Structure

```
<body>
  <header>          <!-- App title, theme toggle -->
  <section#balance> <!-- Running total display -->
  <section#add-form><!-- Transaction input form -->
  <section#history> <!-- Scrollable transaction list with sort controls -->
  <section#chart>   <!-- Pie chart canvas -->
  <section#summary> <!-- Monthly summary table -->
</body>
```

### Transaction Form

Fields:
- `name` (text, required) — description of the expense
- `amount` (number, required, positive) — value in currency units
- `category` (select) — built-in options: Food, Transport, Fun; plus any custom categories; plus an "Add custom..." option

### Transaction List

- Scrollable `<ul>` of transaction items
- Each item shows: name, amount, category, date
- Delete button per item
- Sort controls: by amount (asc/desc), by category (asc/desc)
- Items exceeding the spending limit are visually highlighted

### Pie Chart

- Rendered on a `<canvas>` element using Chart.js (CDN)
- One slice per category, sized by total spend
- Updates on every add/delete

### Monthly Summary

- Grouped by `YYYY-MM`
- Shows: month label, total spend, per-category breakdown
- Displayed as a table or card list

### Theme Toggle

- Button in header switches between `data-theme="light"` and `data-theme="dark"` on `<html>`
- CSS custom properties drive all color values
- Preference persisted to localStorage

### Spending Limit

- User sets a numeric limit (stored in localStorage)
- Any transaction whose amount exceeds the limit gets a CSS highlight class

---

## Data Models

### Transaction

```js
{
  id: string,          // crypto.randomUUID() or Date.now().toString()
  name: string,        // non-empty, trimmed
  amount: number,      // positive float
  category: string,    // one of the known categories
  date: string         // ISO 8601 date string (new Date().toISOString())
}
```

### AppState (in-memory, derived from localStorage on load)

```js
{
  transactions: Transaction[],
  categories: string[],        // built-ins + user-defined custom categories
  spendingLimit: number | null,
  theme: 'light' | 'dark',
  sortKey: 'amount' | 'category',
  sortDir: 'asc' | 'desc'
}
```

### localStorage Keys

| Key | Value |
|---|---|
| `ebv_transactions` | JSON array of Transaction objects |
| `ebv_categories` | JSON array of custom category strings |
| `ebv_spending_limit` | numeric string or absent |
| `ebv_theme` | `"light"` or `"dark"` |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Transaction addition round-trip

*For any* valid transaction (non-empty name, positive amount, valid category), adding it should result in it appearing in the transaction list and in the `ebv_transactions` localStorage entry.

**Validates: Requirements 1.1, 1.2**

### Property 2: Invalid input rejection

*For any* input where the name is empty/whitespace or the amount is zero or negative, submitting the form should leave the transaction list unchanged.

**Validates: Requirements 1.3**

### Property 3: Balance equals sum invariant

*For any* collection of transactions, the displayed running balance should equal the arithmetic sum of all transaction amounts.

**Validates: Requirements 2.1**

### Property 4: Transaction deletion round-trip

*For any* transaction currently in the list, deleting it should result in it no longer appearing in the transaction list and no longer present in `ebv_transactions` in localStorage.

**Validates: Requirements 3.1**

### Property 5: Chart data matches category totals

*For any* set of transactions, the data array passed to Chart.js should contain exactly one entry per distinct category, and each entry's value should equal the sum of amounts for that category.

**Validates: Requirements 4.1**

### Property 6: Monthly summary filters by month

*For any* month identifier and any set of transactions, the monthly summary for that month should include only transactions whose date falls within that calendar month, and the total should equal the sum of those transactions' amounts.

**Validates: Requirements 5.1**

### Property 7: Sort produces ordered output

*For any* list of transactions and any sort key (amount or category) with any direction (asc or desc), the resulting displayed list should be in the correct order according to that key and direction.

**Validates: Requirements 6.1, 6.2**

### Property 8: Spending limit highlight invariant

*For any* transaction and any positive spending limit, if the transaction's amount exceeds the limit then that transaction's DOM element should carry the highlight CSS class; if it does not exceed the limit, the class should be absent.

**Validates: Requirements 7.1**

### Property 9: Theme toggle and persistence round-trip

*For any* current theme, toggling the theme should switch to the opposite theme, persist the new value to localStorage, and reloading the page should restore that persisted theme.

**Validates: Requirements 8.1, 8.2**

### Property 10: Custom category availability

*For any* non-empty custom category string added by the user, that category should subsequently appear in the category `<select>` options and be available for new transactions.

**Validates: Requirements 9.1**

---

## Error Handling

| Scenario | Handling |
|---|---|
| localStorage unavailable (private mode, quota exceeded) | Catch `SecurityError` / `QuotaExceededError`; show a non-blocking warning banner; app continues in-memory |
| Invalid JSON in localStorage on load | Catch parse errors; reset to empty state; log warning to console |
| Chart.js CDN fails to load | Catch `ReferenceError`; hide chart section; show "Chart unavailable" message |
| Negative or zero amount submitted | Form validation prevents submission; show inline error message |
| Empty transaction name | HTML `required` attribute + JS trim check; show inline error |
| Duplicate custom category | Silently deduplicate before saving |

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required. They are complementary:
- Unit tests catch concrete bugs at specific inputs and edge cases
- Property tests verify general correctness across the full input space

### Unit Tests

Focus on:
- Specific examples: adding a known transaction and asserting exact DOM output
- Edge cases: empty localStorage on first load, single transaction, zero-amount rejection
- Integration: add → delete → verify balance is 0
- Error conditions: malformed localStorage JSON, Chart.js absent

### Property-Based Tests

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (loaded via CDN or npm for test runner)

**Configuration**: minimum 100 iterations per property test

Each property test must be tagged with a comment in this format:
```
// Feature: expense-budget-visualizer, Property N: <property text>
```

| Property | Test Description |
|---|---|
| P1 | Generate random valid transactions; add each; assert list length grows and localStorage contains the entry |
| P2 | Generate strings of whitespace and non-positive numbers; assert list is unchanged after submit attempt |
| P3 | Generate random transaction arrays; assert `sum(amounts) === displayedBalance` |
| P4 | Generate a list with a random transaction; delete it; assert it is absent from list and localStorage |
| P5 | Generate random transactions; assert chart dataset has one label per category and each value equals category sum |
| P6 | Generate transactions across multiple months; assert monthly summary for any given month only includes that month's transactions |
| P7 | Generate random transaction lists; sort by amount asc/desc and category asc/desc; assert ordering invariant holds |
| P8 | Generate random amounts and limits; assert highlight class presence matches `amount > limit` |
| P9 | Generate random theme values; toggle; assert opposite theme is active and persisted; reload; assert restored |
| P10 | Generate random category name strings; add as custom; assert present in select options |

Each correctness property must be implemented by a single property-based test.
