(() => {
  'use strict';

  const STORAGE_KEY = 'splitsimple_v1';

  const el = {
    themeToggle: document.getElementById('themeToggle'),
    themeLabel: document.getElementById('themeLabel'),
    loadExampleBtn: document.getElementById('loadExampleBtn'),
    personName: document.getElementById('personName'),
    addPersonBtn: document.getElementById('addPersonBtn'),
    peopleError: document.getElementById('peopleError'),
    peopleList: document.getElementById('peopleList'),
    expenseDesc: document.getElementById('expenseDesc'),
    expenseAmount: document.getElementById('expenseAmount'),
    expensePaidBy: document.getElementById('expensePaidBy'),
    splitAmong: document.getElementById('splitAmong'),
    selectAllSplit: document.getElementById('selectAllSplit'),
    selectNoneSplit: document.getElementById('selectNoneSplit'),
    splitPreview: document.getElementById('splitPreview'),
    addExpenseBtn: document.getElementById('addExpenseBtn'),
    expenseError: document.getElementById('expenseError'),
    totalValue: document.getElementById('totalValue'),
    expenseCount: document.getElementById('expenseCount'),
    peopleCount: document.getElementById('peopleCount'),
    summarySub: document.getElementById('summarySub'),
    balancesList: document.getElementById('balancesList'),
    settlementsList: document.getElementById('settlementsList'),
    expensesList: document.getElementById('expensesList'),
    copySummaryBtn: document.getElementById('copySummaryBtn'),
    resetBtn: document.getElementById('resetBtn')
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  const saved = loadState();
  const state = {
    theme: saved && saved.theme === 'light' ? 'light' : 'dark',
    people: Array.isArray(saved && saved.people) ? saved.people.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string') : [],
    expenses: Array.isArray(saved && saved.expenses) ? saved.expenses.filter(validExpense) : []
  };

  function validExpense(e) {
    return e && typeof e.id === 'string' && typeof e.description === 'string' &&
      typeof e.amountCents === 'number' && typeof e.paidBy === 'string' &&
      Array.isArray(e.splitAmong);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        theme: state.theme,
        people: state.people,
        expenses: state.expenses
      }));
    } catch (e) {}
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMoney(cents) {
    const sign = cents < 0 ? '-' : '';
    const abs = Math.abs(cents);
    return sign + '$' + (abs / 100).toFixed(2);
  }

  function getPersonName(id) {
    const p = state.people.find(x => x.id === id);
    return p ? p.name : 'Unknown';
  }

  // ---------- Theme ----------
  function renderTheme() {
    document.body.classList.toggle('theme-light', state.theme === 'light');
    const isLight = state.theme === 'light';
    el.themeToggle.setAttribute('aria-pressed', String(isLight));
    el.themeLabel.textContent = isLight ? 'Dark mode' : 'Light mode';
  }

  // ---------- People ----------
  function addPerson() {
    const raw = el.personName.value.trim();
    el.peopleError.textContent = '';
    if (!raw) {
      el.peopleError.textContent = 'Enter a name.';
      return;
    }

    const parts = raw.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    if (parts.length === 0) {
      el.peopleError.textContent = 'Enter a name.';
      return;
    }

    let added = 0;
    const skipped = [];
    parts.forEach(name => {
      const exists = state.people.some(p => p.name.toLowerCase() === name.toLowerCase());
      if (exists) {
        skipped.push(name);
        return;
      }
      state.people.push({ id: uid(), name });
      added++;
    });

    if (added === 0) {
      el.peopleError.textContent = 'Those names are already in the list.';
      return;
    }

    if (skipped.length > 0) {
      el.peopleError.textContent = 'Added ' + added + '. Skipped duplicates: ' + skipped.join(', ') + '.';
    }

    el.personName.value = '';
    saveState();
    render();
    updateSplitPreview();
  }

  function removePerson(id) {
    const name = getPersonName(id);
    const used = state.expenses.some(e => e.paidBy === id || e.splitAmong.includes(id));
    const msg = used
      ? 'Remove ' + name + '? They will also be removed from existing expenses.'
      : 'Remove ' + name + '?';
    if (!window.confirm(msg)) return;

    state.people = state.people.filter(p => p.id !== id);
    state.expenses = state.expenses.map(e => ({
      ...e,
      splitAmong: e.splitAmong.filter(pid => pid !== id)
    })).filter(e => e.paidBy !== id && e.splitAmong.length > 0);

    saveState();
    render();
  }

  // ---------- Expenses ----------
  function addExpense() {
    el.expenseError.textContent = '';

    const description = el.expenseDesc.value.trim() || 'Expense';
    const amountRaw = el.expenseAmount.value;
    const amount = Number(amountRaw);
    const paidBy = el.expensePaidBy.value;
    const splitAmong = Array.from(el.splitAmong.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value);

    if (state.people.length < 2) {
      el.expenseError.textContent = 'Add at least 2 people first.';
      return;
    }
    if (!amountRaw || !Number.isFinite(amount) || amount <= 0) {
      el.expenseError.textContent = 'Enter a valid amount.';
      return;
    }
    if (!paidBy || !state.people.some(p => p.id === paidBy)) {
      el.expenseError.textContent = 'Choose who paid.';
      return;
    }
    if (splitAmong.length === 0) {
      el.expenseError.textContent = 'Choose at least one person to split with.';
      return;
    }

    const amountCents = Math.round(amount * 100);
    if (amountCents <= 0) {
      el.expenseError.textContent = 'Amount is too small.';
      return;
    }

    state.expenses.push({
      id: uid(),
      description,
      amountCents,
      paidBy,
      splitAmong,
      createdAt: Date.now()
    });

    el.expenseDesc.value = '';
    el.expenseAmount.value = '';
    // Keep payer and split selection for convenience
    saveState();
    render();
    updateSplitPreview();
    el.expenseDesc.focus();
  }

  function deleteExpense(id) {
    state.expenses = state.expenses.filter(e => e.id !== id);
    saveState();
    render();
  }

  // ---------- Calculations ----------
  function calculateBalances() {
    const balances = new Map();
    state.people.forEach(p => balances.set(p.id, 0));

    state.expenses.forEach(expense => {
      const participants = expense.splitAmong.filter(id => balances.has(id));
      if (participants.length === 0) return;
      if (!balances.has(expense.paidBy)) return;

      const share = Math.floor(expense.amountCents / participants.length);
      let remainder = expense.amountCents - (share * participants.length);

      // Payer paid the full amount
      balances.set(expense.paidBy, balances.get(expense.paidBy) + expense.amountCents);

      // Everyone in split owes their share
      participants.forEach(pid => {
        let owed = share;
        if (remainder > 0) {
          owed += 1; // distribute leftover cents fairly
          remainder -= 1;
        }
        balances.set(pid, balances.get(pid) - owed);
      });
    });

    return balances;
  }

  function calculateSettlements(balances) {
    const creditors = [];
    const debtors = [];

    balances.forEach((amount, id) => {
      if (amount > 0) creditors.push({ id, amount });
      else if (amount < 0) debtors.push({ id, amount: -amount });
    });

    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);

    const settlements = [];
    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
      const debtor = debtors[i];
      const creditor = creditors[j];
      const pay = Math.min(debtor.amount, creditor.amount);

      if (pay > 0) {
        settlements.push({ from: debtor.id, to: creditor.id, amountCents: pay });
      }

      debtor.amount -= pay;
      creditor.amount -= pay;

      if (debtor.amount === 0) i++;
      if (creditor.amount === 0) j++;
    }

    return settlements;
  }

  function getTotalCents() {
    return state.expenses.reduce((sum, e) => sum + e.amountCents, 0);
  }

  function updateSplitPreview() {
    const amount = Number(el.expenseAmount.value);
    const selected = Array.from(el.splitAmong.querySelectorAll('input[type="checkbox"]:checked')).length;

    if (!el.expenseAmount.value || !Number.isFinite(amount) || amount <= 0) {
      el.splitPreview.textContent = selected > 0
        ? 'Split between ' + selected + ' person' + (selected === 1 ? '' : 's') + '.'
        : 'Enter an amount to see the split.';
      return;
    }

    if (selected === 0) {
      el.splitPreview.textContent = 'Choose at least one person to split this expense.';
      return;
    }

    const cents = Math.round(amount * 100);
    const perPerson = cents / selected;
    el.splitPreview.textContent = formatMoney(cents) + ' total · ' + formatMoney(Math.floor(perPerson)) + (perPerson % 1 !== 0 ? '–' + formatMoney(Math.ceil(perPerson)) : '') + ' each (' + selected + ' person' + (selected === 1 ? '' : 's') + ').';
  }

  // ---------- Render ----------
  function render() {
    renderPeople();
    renderPaidBySelect();
    renderSplitAmong();
    renderSummary();
    renderExpenses();
    updateSplitPreview();
  }

  function renderPeople() {
    if (state.people.length === 0) {
      el.peopleList.innerHTML = '<p class="muted-note">No people yet. Add at least 2 to start splitting.</p>';
      return;
    }
    el.peopleList.innerHTML = state.people.map(p => {
      return '<span class="person-chip">' +
        '<span>' + escapeHtml(p.name) + '</span>' +
        '<button class="person-remove" type="button" data-remove-person="' + escapeHtml(p.id) + '" aria-label="Remove ' + escapeHtml(p.name) + '">&times;</button>' +
      '</span>';
    }).join('');

    el.peopleList.querySelectorAll('[data-remove-person]').forEach(btn => {
      btn.addEventListener('click', () => removePerson(btn.getAttribute('data-remove-person')));
    });
  }

  function renderPaidBySelect() {
    const current = el.expensePaidBy.value;
    if (state.people.length === 0) {
      el.expensePaidBy.innerHTML = '<option value="">Add people first</option>';
      return;
    }
    el.expensePaidBy.innerHTML = '<option value="">Select who paid</option>' + state.people.map(p =>
      '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + '</option>'
    ).join('');

    if (current && state.people.some(p => p.id === current)) {
      el.expensePaidBy.value = current;
    }
  }

  function renderSplitAmong() {
    if (state.people.length === 0) {
      el.splitAmong.innerHTML = '<p class="muted-note">Add people to choose who this expense is for.</p>';
      return;
    }

    const existingBoxes = Array.from(el.splitAmong.querySelectorAll('input[type="checkbox"]'));
    const existingChecked = new Set(existingBoxes.filter(cb => cb.checked).map(cb => cb.value));
    const existingIds = new Set(existingBoxes.map(cb => cb.value));
    const hadAny = existingBoxes.length > 0;

    el.splitAmong.innerHTML = state.people.map(p => {
      // Default: checked. If there were existing boxes, keep their state; new people default to checked.
      const checked = hadAny ? (existingIds.has(p.id) ? existingChecked.has(p.id) : true) : true;
      return '<label class="split-option">' +
        '<input type="checkbox" value="' + escapeHtml(p.id) + '"' + (checked ? ' checked' : '') + '>' +
        '<span>' + escapeHtml(p.name) + '</span>' +
      '</label>';
    }).join('');

    el.splitAmong.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', updateSplitPreview);
    });
  }

  function renderSummary() {
    const total = getTotalCents();
    const balances = calculateBalances();
    const settlements = calculateSettlements(balances);

    el.totalValue.textContent = formatMoney(total);
    el.expenseCount.textContent = String(state.expenses.length);
    el.peopleCount.textContent = String(state.people.length);

    if (state.expenses.length === 0) {
      el.summarySub.textContent = 'No expenses yet.';
    } else {
      el.summarySub.textContent = state.expenses.length + ' expense' + (state.expenses.length === 1 ? '' : 's') + ' split between ' + state.people.length + ' people.';
    }

    // Balances
    if (state.people.length === 0) {
      el.balancesList.innerHTML = '<p class="muted-note">Balances will appear here.</p>';
    } else {
      el.balancesList.innerHTML = state.people.map(p => {
        const amount = balances.get(p.id) || 0;
        let cls = 'neutral';
        let label = 'settled up';
        if (amount > 0) { cls = 'positive'; label = 'gets back ' + formatMoney(amount); }
        if (amount < 0) { cls = 'negative'; label = 'owes ' + formatMoney(-amount); }
        return '<div class="balance-row">' +
          '<span class="balance-name">' + escapeHtml(p.name) + '</span>' +
          '<span class="balance-amount ' + cls + '">' + escapeHtml(label) + '</span>' +
        '</div>';
      }).join('');
    }

    // Settlements
    if (settlements.length === 0) {
      const msg = state.expenses.length > 0 ? 'Everyone is settled up.' : 'No settlements needed yet.';
      el.settlementsList.innerHTML = '<p class="muted-note">' + msg + '</p>';
    } else {
      el.settlementsList.innerHTML = settlements.map(s => {
        return '<div class="settlement-row">' +
          '<span class="settlement-text">' + escapeHtml(getPersonName(s.from)) + ' pays ' + escapeHtml(getPersonName(s.to)) + '</span>' +
          '<span class="settlement-amount">' + formatMoney(s.amountCents) + '</span>' +
        '</div>';
      }).join('');
    }
  }

  function renderExpenses() {
    if (state.expenses.length === 0) {
      el.expensesList.innerHTML = '<p class="muted-note">No expenses added yet.</p>';
      return;
    }

    const items = [...state.expenses].reverse();
    el.expensesList.innerHTML = items.map(expense => {
      const payer = getPersonName(expense.paidBy);
      const names = expense.splitAmong.map(getPersonName);
      const splitLabel = names.length === state.people.length && state.people.length > 0
        ? 'Split between everyone'
        : 'Split between ' + names.join(', ');
      return '<div class="expense-row">' +
        '<div class="expense-main">' +
          '<p class="expense-desc">' + escapeHtml(expense.description) + '</p>' +
          '<p class="expense-meta">Paid by ' + escapeHtml(payer) + '</p>' +
        '</div>' +
        '<div class="expense-split">' + escapeHtml(splitLabel) + '</div>' +
        '<div class="expense-amount">' + formatMoney(expense.amountCents) + '</div>' +
        '<button class="expense-delete" type="button" data-delete-expense="' + escapeHtml(expense.id) + '" aria-label="Delete expense">Remove</button>' +
      '</div>';
    }).join('');

    el.expensesList.querySelectorAll('[data-delete-expense]').forEach(btn => {
      btn.addEventListener('click', () => deleteExpense(btn.getAttribute('data-delete-expense')));
    });
  }

  // ---------- Summary copy ----------
  function copySummary() {
    if (state.expenses.length === 0 && state.people.length === 0) return;

    const balances = calculateBalances();
    const settlements = calculateSettlements(balances);
    const lines = [];
    lines.push('SplitSimple summary');
    lines.push('Total: ' + formatMoney(getTotalCents()));
    lines.push('');
    lines.push('Balances:');
    state.people.forEach(p => {
      const amount = balances.get(p.id) || 0;
      if (amount > 0) lines.push('- ' + p.name + ': gets back ' + formatMoney(amount));
      else if (amount < 0) lines.push('- ' + p.name + ': owes ' + formatMoney(-amount));
      else lines.push('- ' + p.name + ': settled up');
    });
    lines.push('');
    lines.push('Settlements:');
    if (settlements.length === 0) {
      lines.push('- Everyone is settled up.');
    } else {
      settlements.forEach(s => {
        lines.push('- ' + getPersonName(s.from) + ' pays ' + getPersonName(s.to) + ' ' + formatMoney(s.amountCents));
      });
    }

    const text = lines.join('\n');
    const onSuccess = () => {
      el.copySummaryBtn.textContent = 'Copied!';
      setTimeout(() => { el.copySummaryBtn.textContent = 'Copy summary'; }, 1200);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy(text, onSuccess));
    } else {
      fallbackCopy(text, onSuccess);
    }
  }

  function fallbackCopy(text, onSuccess) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'absolute';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); onSuccess(); } catch (e) {}
    document.body.removeChild(ta);
  }

  function loadExample() {
    if (state.people.length > 0 || state.expenses.length > 0) {
      const ok = window.confirm('Replace the current list with an example?');
      if (!ok) return;
    }

    const alex = { id: uid(), name: 'Alex' };
    const sam = { id: uid(), name: 'Sam' };
    const jordan = { id: uid(), name: 'Jordan' };
    state.people = [alex, sam, jordan];
    state.expenses = [
      { id: uid(), description: 'Groceries', amountCents: 8400, paidBy: alex.id, splitAmong: [alex.id, sam.id, jordan.id], createdAt: Date.now() },
      { id: uid(), description: 'Taxi', amountCents: 3600, paidBy: sam.id, splitAmong: [alex.id, sam.id, jordan.id], createdAt: Date.now() },
      { id: uid(), description: 'Coffee', amountCents: 1200, paidBy: jordan.id, splitAmong: [sam.id, jordan.id], createdAt: Date.now() }
    ];

    saveState();
    render();
    updateSplitPreview();
  }

  function resetAll() {
    if (!window.confirm('Reset everything? This will remove all people and expenses.')) return;
    state.people = [];
    state.expenses = [];
    el.expenseDesc.value = '';
    el.expenseAmount.value = '';
    el.peopleError.textContent = '';
    el.expenseError.textContent = '';
    saveState();
    render();
    updateSplitPreview();
  }

  // ---------- Events ----------
  function bindEvents() {
    el.themeToggle.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      renderTheme();
      saveState();
    });

    el.addPersonBtn.addEventListener('click', addPerson);
    el.personName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addPerson(); }
    });
    el.personName.addEventListener('input', () => { el.peopleError.textContent = ''; });

    el.addExpenseBtn.addEventListener('click', addExpense);
    el.expenseDesc.addEventListener('input', () => { el.expenseError.textContent = ''; });
    el.expenseAmount.addEventListener('input', () => { el.expenseError.textContent = ''; updateSplitPreview(); });

    el.selectAllSplit.addEventListener('click', () => {
      el.splitAmong.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = true; });
      updateSplitPreview();
    });
    el.selectNoneSplit.addEventListener('click', () => {
      el.splitAmong.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
      updateSplitPreview();
    });

    el.loadExampleBtn.addEventListener('click', loadExample);

    el.copySummaryBtn.addEventListener('click', copySummary);
    el.resetBtn.addEventListener('click', resetAll);
  }

  function init() {
    renderTheme();
    bindEvents();
    render();
    updateSplitPreview();
    registerServiceWorker();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
