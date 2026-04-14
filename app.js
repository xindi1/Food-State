const STORAGE_KEY = 'food-state-v1';

const categories = [
  { key: 'protein', label: 'Protein', examples: 'salmon, chicken, eggs, turkey' },
  { key: 'base', label: 'Base', examples: 'rice, pasta, potatoes, bread' },
  { key: 'veg', label: 'Veg', examples: 'broccoli, salad, peppers, greens' }
];

const defaultState = {
  have: { protein: false, base: false, veg: false },
  expiring: []
};

let state = loadState();

const categoryGrid = document.getElementById('categoryGrid');
const statusLine = document.getElementById('statusLine');
const detailLine = document.getElementById('detailLine');
const expiryList = document.getElementById('expiryList');
const addExpiryBtn = document.getElementById('addExpiryBtn');
const resetBtn = document.getElementById('resetBtn');
const template = document.getElementById('expiryItemTemplate');

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? {
      have: { ...defaultState.have, ...(saved.have || {}) },
      expiring: Array.isArray(saved.expiring) ? saved.expiring : []
    } : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function renderCategories() {
  categoryGrid.innerHTML = '';
  categories.forEach((cat) => {
    const active = !!state.have[cat.key];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `toggle-btn ${active ? 'active' : ''}`;
    button.innerHTML = `
      <span class="toggle-label">${cat.label}</span>
      <div class="toggle-meta">
        <span>${cat.examples}</span>
        <span class="toggle-state">${active ? 'Have it' : 'Missing'}</span>
      </div>
    `;
    button.addEventListener('click', () => {
      state.have[cat.key] = !state.have[cat.key];
      saveState();
      render();
    });
    categoryGrid.appendChild(button);
  });
}

function buildSuggestion() {
  const missing = categories.filter((cat) => !state.have[cat.key]).map((cat) => cat.key);
  const urgent = [...state.expiring].sort((a, b) => Number(a.days) - Number(b.days)).filter((item) => (item.name || '').trim());
  const urgentItem = urgent[0];

  if (missing.length === 0) {
    if (urgentItem) {
      const when = Number(urgentItem.days) === 0 ? 'today' : `within ${urgentItem.days} day${Number(urgentItem.days) === 1 ? '' : 's'}`;
      return {
        status: 'You are complete → eat.',
        detail: `${urgentItem.name} should be used ${when}. Let it shape the plate if possible.`
      };
    }
    return {
      status: 'You are complete → eat.',
      detail: 'Protein + base + veg are covered. Do not overcomplicate it.'
    };
  }

  const names = { protein: 'protein', base: 'base', veg: 'veg' };
  if (missing.length === 1) {
    const target = names[missing[0]];
    if (urgentItem) {
      const when = Number(urgentItem.days) === 0 ? 'today' : `soon (${urgentItem.days}d)`;
      return {
        status: `Cook or add ${target}.`,
        detail: `You already have the rest. Also use ${urgentItem.name} ${when} if it fits.`
      };
    }
    return {
      status: `Cook or add ${target}.`,
      detail: 'Smallest move wins. Complete the plate with just one action.'
    };
  }

  if (urgentItem) {
    return {
      status: `You need ${missing.map((m) => names[m]).join(' + ')}.`,
      detail: `Use ${urgentItem.name} first if possible, then fill the remaining gap.`
    };
  }

  return {
    status: `You need ${missing.map((m) => names[m]).join(' + ')}.`,
    detail: 'Start with the easiest category to add. Avoid building from scratch unless necessary.'
  };
}

function renderQuickLens() {
  document.getElementById('proteinState').textContent = state.have.protein ? 'Have it' : 'Missing';
  document.getElementById('baseState').textContent = state.have.base ? 'Have it' : 'Missing';
  document.getElementById('vegState').textContent = state.have.veg ? 'Have it' : 'Missing';
}

function expiryBadgeText(days) {
  const n = Number(days);
  if (n === 0) return { text: 'Use today', cls: 'danger' };
  if (n <= 2) return { text: `${n} day${n === 1 ? '' : 's'} left`, cls: 'danger' };
  if (n <= 4) return { text: `${n} days left`, cls: '' };
  return { text: `${n} days left`, cls: 'safe' };
}

function renderExpiry() {
  expiryList.innerHTML = '';
  if (!state.expiring.length) {
    expiryList.className = 'expiry-list empty-state';
    expiryList.textContent = 'No expiring items added yet.';
    return;
  }

  expiryList.className = 'expiry-list';
  const sorted = [...state.expiring].sort((a, b) => Number(a.days) - Number(b.days));
  sorted.forEach((item) => {
    const node = template.content.firstElementChild.cloneNode(true);
    const nameInput = node.querySelector('.expiry-name');
    const daysSelect = node.querySelector('.expiry-days');
    const badge = node.querySelector('.expiry-badge');
    const deleteBtn = node.querySelector('.delete-expiry');

    nameInput.value = item.name || '';
    daysSelect.value = String(item.days ?? 0);

    const updateBadge = () => {
      const badgeState = expiryBadgeText(daysSelect.value);
      badge.textContent = badgeState.text;
      badge.className = `expiry-badge ${badgeState.cls}`.trim();
    };

    nameInput.addEventListener('input', () => {
      item.name = nameInput.value;
      saveState();
      updateSuggestionOnly();
    });

    daysSelect.addEventListener('change', () => {
      item.days = Number(daysSelect.value);
      saveState();
      updateBadge();
      render();
    });

    deleteBtn.addEventListener('click', () => {
      state.expiring = state.expiring.filter((x) => x.id !== item.id);
      saveState();
      render();
    });

    updateBadge();
    expiryList.appendChild(node);
  });
}

function updateSuggestionOnly() {
  const suggestion = buildSuggestion();
  statusLine.textContent = suggestion.status;
  detailLine.textContent = suggestion.detail;
}

function render() {
  renderCategories();
  renderQuickLens();
  renderExpiry();
  updateSuggestionOnly();
}

addExpiryBtn.addEventListener('click', () => {
  state.expiring.push({ id: crypto.randomUUID(), name: '', days: 0 });
  saveState();
  render();
});

resetBtn.addEventListener('click', () => {
  state = structuredClone(defaultState);
  saveState();
  render();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
}

render();
