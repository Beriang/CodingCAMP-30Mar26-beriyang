// js/app.js — Expense Budget Visualizer

// ─── Storage Keys ────────────────────────────────────────────────────────────
const KEYS = {
  transactions: 'ebv_transactions',
  categories:   'ebv_categories',
  theme:        'ebv_theme',
};

const DEFAULTS = {
  transactions:  [],
  categories:    ['Food', 'Transport', 'Fun'],
  theme:         'light',
};

// ─── Warning Banner ───────────────────────────────────────────────────────────
function showStorageWarning() {
  const banner = document.getElementById('storage-warning');
  if (banner) banner.removeAttribute('hidden');
}

// ─── Storage Helpers ──────────────────────────────────────────────────────────

/**
 * Read all ebv_* keys from localStorage, parse JSON, and return a state object.
 * Any missing or malformed key falls back to its default value.
 */
function loadState() {
  const state = {};

  // transactions
  try {
    const raw = localStorage.getItem(KEYS.transactions);
    state.transactions = raw !== null ? JSON.parse(raw) : DEFAULTS.transactions;
    if (!Array.isArray(state.transactions)) state.transactions = DEFAULTS.transactions;
  } catch {
    console.warn('ebv: failed to parse ebv_transactions, resetting to default.');
    state.transactions = DEFAULTS.transactions;
  }

  // categories
  try {
    const raw = localStorage.getItem(KEYS.categories);
    state.categories = raw !== null ? JSON.parse(raw) : DEFAULTS.categories;
    if (!Array.isArray(state.categories)) state.categories = DEFAULTS.categories;
  } catch {
    console.warn('ebv: failed to parse ebv_categories, resetting to default.');
    state.categories = DEFAULTS.categories;
  }

  // spendingLimit, sortKey, sortDir removed

  // theme
  try {
    const raw = localStorage.getItem(KEYS.theme);
    state.theme = (raw === 'light' || raw === 'dark') ? raw : DEFAULTS.theme;
  } catch {
    console.warn('ebv: failed to read ebv_theme, resetting to default.');
    state.theme = DEFAULTS.theme;
  }

  // sortKey, sortDir removed

  return state;
}

/**
 * Serialize the current AppState and write all four ebv_* keys to localStorage.
 * Shows a non-blocking warning banner on SecurityError, QuotaExceededError, or
 * any other storage failure.
 */
function saveState() {
  try {
    localStorage.setItem(KEYS.transactions,  JSON.stringify(AppState.transactions));
    localStorage.setItem(KEYS.categories,    JSON.stringify(AppState.categories));
    localStorage.setItem(
      KEYS.spendingLimit,
      AppState.spendingLimit !== null ? String(AppState.spendingLimit) : ''
    );
    localStorage.setItem(KEYS.theme, AppState.theme);
    localStorage.setItem(KEYS.sortKey, AppState.sortKey);
    localStorage.setItem(KEYS.sortDir, AppState.sortDir);
  } catch (err) {
    if (
      err instanceof DOMException &&
      (err.name === 'SecurityError' || err.name === 'QuotaExceededError')
    ) {
      console.warn('ebv: localStorage write failed —', err.name);
    } else {
      console.warn('ebv: localStorage write failed —', err);
    }
    showStorageWarning();
  }
}

// ─── App State ────────────────────────────────────────────────────────────────

/**
 * In-memory application state. Initialized from localStorage via loadState(),
 * then extended with non-persisted runtime fields (sortKey, sortDir).
 */
const AppState = loadState();

// Apply persisted theme immediately (before first render / DOMContentLoaded)
document.documentElement.dataset.theme = AppState.theme;

// ─── Transaction Add ──────────────────────────────────────────────────────────

/**
 * Validate inputs, build a transaction object, persist it, and re-render.
 * Shows inline errors on #name-error and #amount-error on invalid input.
 *
 * @param {string} name
 * @param {number|string} amount
 * @param {string} category
 * @returns {boolean} true if the transaction was added, false if validation failed
 */
function addTransaction(name, amount, category) {
  const nameError   = document.getElementById('name-error');
  const amountError = document.getElementById('amount-error');

  // Clear previous errors
  if (nameError)   nameError.textContent   = '';
  if (amountError) amountError.textContent = '';

  const raw = typeof name === 'string' ? name.trim() : '';
  const trimmedName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '';
  const parsedAmount = parseFloat(amount);

  let valid = true;

  if (!trimmedName) {
    if (nameError) nameError.textContent = 'Name is required.';
    valid = false;
  }

  if (!isFinite(parsedAmount) || parsedAmount <= 0) {
    if (amountError) amountError.textContent = 'Amount must be a positive number.';
    valid = false;
  }

  if (!valid) return false;

  const id = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    ? crypto.randomUUID()
    : Date.now().toString();

  const transaction = {
    id,
    name: trimmedName,
    amount: parsedAmount,
    category: category,
    date: new Date().toISOString(),
  };

  AppState.transactions.push(transaction);
  saveState();

  if (typeof renderAll === 'function') {
    renderAll();
  } else {
    renderBalance();
  }

  return true;
}

// ─── Balance ──────────────────────────────────────────────────────────────────

/**
 * Return the sum of all transaction amounts.
 * @param {Array} transactions
 * @returns {number}
 */
function computeBalance(transactions) {
  return transactions.reduce((sum, t) => sum + t.amount, 0);
}

/**
 * Compute the current balance and update the #balance-amount element.
 */
function renderBalance() {
  const el = document.getElementById('balance-amount');
  if (!el) return;
  const total = computeBalance(AppState.transactions);
  el.textContent = total.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
}

// ─── Transaction List ─────────────────────────────────────────────────────────

/**
 * Render the transaction history list into #history.
 * Creates a <ul id="transaction-list"> with one <li> per transaction.
 * Items whose amount exceeds AppState.spendingLimit get the 'over-limit' class.
 */
function renderTransactionList() {
  const container = document.getElementById('history');
  if (!container) return;

  // Get sorted transactions if sortTransactions is available
  const transactions = (typeof sortTransactions === 'function')
    ? sortTransactions(AppState.transactions, AppState.sortKey, AppState.sortDir)
    : AppState.transactions;

  let ul = document.getElementById('transaction-list');
  if (!ul) {
    ul = document.createElement('ul');
    ul.id = 'transaction-list';
    container.appendChild(ul);
  }

  ul.innerHTML = '';

  transactions.forEach(t => {
    const li = document.createElement('li');

    const isOverLimit = AppState.spendingLimit !== null && t.amount > AppState.spendingLimit;
    if (isOverLimit) li.classList.add('over-limit');

    const formattedAmount = t.amount.toLocaleString('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    });
    const formattedDate = new Date(t.date).toLocaleDateString();

    li.innerHTML = `
      <span class="t-name">${t.name}</span>
      <span class="t-amount">${formattedAmount}</span>
      <span class="t-category">${t.category}</span>
      <span class="t-date">${formattedDate}</span>
      <button class="delete-btn" data-id="${t.id}">Delete</button>
    `;

    ul.appendChild(li);
  });
}

// ─── Transaction Delete ───────────────────────────────────────────────────────

/**
 * Remove the transaction with the given id from AppState, persist, and re-render.
 * @param {string} id
 */
function deleteTransaction(id) {
  AppState.transactions = AppState.transactions.filter(t => t.id !== id);
  saveState();

  if (typeof renderAll === 'function') {
    renderAll();
  } else {
    renderBalance();
    renderTransactionList();
  }
}

// ─── Category Totals ──────────────────────────────────────────────────────────

/**
 * Compute the total amount spent per category.
 * @param {Array} transactions
 * @returns {{ [category: string]: number }}
 */
function computeCategoryTotals(transactions) {
  return transactions.reduce((totals, t) => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
    return totals;
  }, {});
}

// ─── Chart ────────────────────────────────────────────────────────────────────

/** Module-level chart instance so we can destroy it before recreating. */
let chartInstance = null;

/**
 * Render (or re-render) the pie chart using Chart.js.
 * One slice per distinct category, sized by total spend.
 * If Chart.js failed to load from CDN, hides #chart and shows #chart-unavailable.
 */
function renderChart() {
  try {
    const totals = computeCategoryTotals(AppState.transactions);
    const labels = Object.keys(totals);
    const data   = Object.values(totals);

    const canvas = document.getElementById('pie-chart');
    if (!canvas) return;

    // Destroy previous instance to avoid "Canvas is already in use" errors
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }

    // This will throw ReferenceError if Chart.js CDN failed to load
    chartInstance = new Chart(canvas, {
      type: 'pie',
      data: {
        labels,
        datasets: [{
          data,
          borderWidth: 1,
        }],
      },
      options: {
        responsive: true,
      },
    });
  } catch (err) {
    if (err instanceof ReferenceError) {
      const chartSection = document.getElementById('chart');
      if (chartSection) chartSection.hidden = true;
      const unavailable = document.getElementById('chart-unavailable');
      if (unavailable) unavailable.hidden = false;
    } else {
      throw err;
    }
  }
}

// ─── Monthly Summary ──────────────────────────────────────────────────────────

/**
 * Group transactions by calendar month and compute totals.
 *
 * @param {Array} transactions
 * @returns {Array<{ month: string, total: number, byCategory: { [category: string]: number } }>}
 *   Sorted ascending by month (YYYY-MM).
 */
function computeMonthlySummary(transactions) {
  const map = {};

  transactions.forEach(t => {
    const month = t.date.slice(0, 7); // "YYYY-MM" from ISO string

    if (!map[month]) {
      map[month] = { month, total: 0, byCategory: {} };
    }

    map[month].total += t.amount;
    map[month].byCategory[t.category] = (map[month].byCategory[t.category] || 0) + t.amount;
  });

  return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
}

// ─── Render Monthly Summary ───────────────────────────────────────────────────

/**
 * Render the monthly summary table into #summary-body.
 * Each row shows: month (YYYY-MM), total spend, per-category breakdown.
 */
function renderSummary() {
  const tbody = document.getElementById('summary-body');
  if (!tbody) return;

  const summary = computeMonthlySummary(AppState.transactions);

  tbody.innerHTML = '';

  summary.forEach(entry => {
    const tr = document.createElement('tr');

    // Month cell
    const monthTd = document.createElement('td');
    monthTd.textContent = entry.month;
    tr.appendChild(monthTd);

    // Total cell
    const totalTd = document.createElement('td');
    totalTd.textContent = entry.total.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
    tr.appendChild(totalTd);

    // By Category cell
    const catTd = document.createElement('td');
    catTd.textContent = Object.entries(entry.byCategory)
      .map(([cat, amt]) => `${cat}: ${amt.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })}`)
      .join(', ');
    tr.appendChild(catTd);

    tbody.appendChild(tr);
  });
}

// ─── Sort Transactions ────────────────────────────────────────────────────────

/**
 * Return a sorted copy of the transactions array.
 * Does not mutate the input.
 *
 * @param {Array} transactions
 * @param {'amount'|'category'} key  - field to sort by
 * @param {'asc'|'desc'} dir         - sort direction
 * @returns {Array} new sorted array
 */
function sortTransactions(transactions, key, dir) {
  const copy = transactions.slice();
  copy.sort((a, b) => {
    let cmp;
    if (key === 'amount') {
      cmp = a.amount - b.amount;
    } else {
      // category: locale-aware, case-insensitive
      cmp = a.category.toLowerCase().localeCompare(b.category.toLowerCase());
    }
    return dir === 'desc' ? -cmp : cmp;
  });
  return copy;
}

// ─── Theme Toggle ─────────────────────────────────────────────────────────────

/**
 * Toggle between 'light' and 'dark' theme.
 * Updates the <html> data-theme attribute, AppState.theme, and persists via saveState().
 */
function toggleTheme() {
  AppState.theme = AppState.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = AppState.theme;
  saveState();
}

// ─── Sort Controls Wiring ─────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const sortKeyEl = document.getElementById('sort-key');
  const sortDirEl = document.getElementById('sort-dir');

  if (sortKeyEl && sortDirEl) {
    // Restore persisted sort state into the controls
    sortKeyEl.value = AppState.sortKey;
    sortDirEl.value = AppState.sortDir;

    function onSortChange() {
      AppState.sortKey = sortKeyEl.value;
      AppState.sortDir = sortDirEl.value;
      saveState();
      renderTransactionList();
    }

    sortKeyEl.addEventListener('change', onSortChange);
    sortDirEl.addEventListener('change', onSortChange);
  }
});

// ─── Custom Categories ────────────────────────────────────────────────────────

/**
 * Add a new custom category to AppState.categories (deduplicated) and persist.
 * @param {string} name - the trimmed category name to add
 * @returns {boolean} true if the category was added, false if it already existed
 */
function addCustomCategory(name) {
  const raw = typeof name === 'string' ? name.trim() : '';
  if (!raw) return false;
  const trimmed = raw.charAt(0).toUpperCase() + raw.slice(1);

  const exists = AppState.categories.some(
    c => c.toLowerCase() === trimmed.toLowerCase()
  );
  if (exists) return false;

  AppState.categories.push(trimmed);
  saveState();
  return true;
}

/**
 * Rebuild the #tx-category <select> options from AppState.categories,
 * appending the "Add custom..." sentinel option at the end.
 * Preserves the currently selected value if it still exists.
 */
function renderCategorySelect() {
  const select = document.getElementById('tx-category');
  if (!select) return;

  const current = select.value;

  // Remove all existing options
  select.innerHTML = '';

  // Add one <option> per category
  AppState.categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });

  // Always append the sentinel option last
  const customOpt = document.createElement('option');
  customOpt.value = '__custom__';
  customOpt.textContent = 'Add custom...';
  select.appendChild(customOpt);

  // Restore previous selection if it still exists, otherwise default to first
  if (current && current !== '__custom__' && AppState.categories.includes(current)) {
    select.value = current;
  } else if (AppState.categories.length > 0) {
    select.value = AppState.categories[0];
  }
}

// ─── Category Select Event Wiring ─────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const categorySelect = document.getElementById('tx-category');
  if (!categorySelect) return;

  // Sync the select with AppState.categories on load
  renderCategorySelect();

  categorySelect.addEventListener('change', () => {
    if (categorySelect.value !== '__custom__') return;

    const previous = AppState.categories.length > 0 ? AppState.categories[0] : '';

    const input = window.prompt('Enter a new category name:');
    const trimmed = input !== null ? input.trim() : '';

    if (!trimmed) {
      // Cancelled or empty — revert to previous value
      categorySelect.value = previous;
      return;
    }

    const added = addCustomCategory(trimmed);

    // Re-render the select (adds the new option if it was new)
    renderCategorySelect();

    // Select the newly added (or already existing) category
    const target = AppState.categories.find(
      c => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (target) {
      categorySelect.value = target;
    }
  });
});

// ─── Render All ───────────────────────────────────────────────────────────────

/**
 * Re-render all dynamic UI sections: balance, transaction list, chart, summary.
 */
function renderAll() {
  renderBalance();
  renderTransactionList();
  renderChart();
  renderSummary();
}

// ─── Main Event Wiring ────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // ── Form submit ──────────────────────────────────────────────────────────────
  const form = document.getElementById('transaction-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name     = document.getElementById('tx-name').value;
      const amount   = document.getElementById('tx-amount').value;
      const category = document.getElementById('tx-category').value;

      const added = addTransaction(name, amount, category);
      if (added) {
        form.reset();
        // After reset, re-render the category select so it reflects AppState
        renderCategorySelect();
      }
    });
  }

  // ── Delete button delegation ─────────────────────────────────────────────────
  const historySection = document.getElementById('history');
  if (historySection) {
    historySection.addEventListener('click', (e) => {
      if (e.target.classList.contains('delete-btn')) {
        const id = e.target.dataset.id;
        if (id) deleteTransaction(id);
      }
    });
  }

  // ── Spending limit ───────────────────────────────────────────────────────────
  const spendingLimitInput = document.getElementById('spending-limit');
  if (spendingLimitInput) {
    // Restore persisted value on load
    if (AppState.spendingLimit !== null) {
      spendingLimitInput.value = AppState.spendingLimit;
    }

    spendingLimitInput.addEventListener('input', () => {
      const val = parseFloat(spendingLimitInput.value);
      AppState.spendingLimit = isFinite(val) && val >= 0 ? val : null;
      saveState();
      renderTransactionList();
    });
  }

  // ── Theme toggle ─────────────────────────────────────────────────────────────
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      toggleTheme();
    });
  }

  // ── Initial render ───────────────────────────────────────────────────────────
  renderAll();
});
