// UI layer: DOM, events and localStorage. All logic lives in todo.js.
import {
  FILTERS,
  addTodo,
  toggleTodo,
  editTodo,
  deleteTodo,
  clearCompleted,
  setAllDone,
  filterTodos,
  countActive,
  parseTodos,
  serializeTodos,
} from './todo.js';

const STORAGE_KEY = 'todo-app:todos';
const FILTER_KEY = 'todo-app:filter';

const els = {
  form: document.getElementById('new-form'),
  input: document.getElementById('new-input'),
  toolbar: document.getElementById('toolbar'),
  toggleAll: document.getElementById('toggle-all'),
  filters: document.querySelector('.filters'),
  list: document.getElementById('list'),
  empty: document.getElementById('empty'),
  footer: document.getElementById('footer'),
  count: document.getElementById('count'),
  clearCompleted: document.getElementById('clear-completed'),
};

let todos = load();
let filter = loadFilter();
let editingId = null;

// ---------- storage ----------

function load() {
  try {
    return parseTodos(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, serializeTodos(todos));
  } catch {
    // Storage blocked or full: the app keeps working for this visit.
  }
}

function loadFilter() {
  try {
    const value = localStorage.getItem(FILTER_KEY);
    return FILTERS.includes(value) ? value : 'all';
  } catch {
    return 'all';
  }
}

function saveFilter() {
  try {
    localStorage.setItem(FILTER_KEY, filter);
  } catch {
    // ignore
  }
}

function newId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

// ---------- state updates ----------

function update(next) {
  if (next === todos) return;
  todos = next;
  save();
  render();
}

// ---------- rendering ----------

function render() {
  const visible = filterTodos(todos, filter);
  const active = countActive(todos);
  const hasTodos = todos.length > 0;

  els.list.replaceChildren(...visible.map(renderItem));

  els.toolbar.hidden = !hasTodos;
  els.footer.hidden = !hasTodos;
  els.toggleAll.checked = hasTodos && active === 0;

  for (const btn of els.filters.querySelectorAll('button')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter));
  }

  els.count.textContent = active === 1 ? 'משימה פעילה אחת' : `${active} משימות פעילות`;
  els.clearCompleted.disabled = active === todos.length;

  if (!hasTodos) els.empty.textContent = 'אין משימות עדיין. הוסיפו את הראשונה למעלה.';
  else if (visible.length === 0) els.empty.textContent = filter === 'active' ? 'כל המשימות הושלמו 🎉' : 'אין משימות שהושלמו.';
  else els.empty.textContent = '';

  if (editingId) {
    const field = els.list.querySelector('.edit');
    if (field) {
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
  }
}

function renderItem(todo) {
  const li = document.createElement('li');
  li.className = todo.done ? 'item done' : 'item';
  li.dataset.id = todo.id;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = todo.done;
  checkbox.className = 'check';
  checkbox.setAttribute('aria-label', `סמן כהושלמה: ${todo.text}`);
  li.append(checkbox);

  if (todo.id === editingId) {
    const field = document.createElement('input');
    field.type = 'text';
    field.className = 'edit';
    field.value = todo.text;
    field.maxLength = 200;
    field.setAttribute('aria-label', 'עריכת משימה');
    li.append(field);
  } else {
    const text = document.createElement('span');
    text.className = 'text';
    text.textContent = todo.text;
    text.title = 'לחיצה כפולה לעריכה';
    li.append(text);
  }

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'delete';
  del.textContent = '×';
  del.setAttribute('aria-label', `מחק: ${todo.text}`);
  li.append(del);

  return li;
}

// ---------- events ----------

function idOf(target) {
  return target.closest('.item')?.dataset.id;
}

function finishEdit(field, commit) {
  if (editingId === null) return;
  const id = editingId;
  editingId = null;
  if (commit) {
    const next = editTodo(todos, id, field.value);
    if (next !== todos) return update(next);
  }
  render();
}

els.form.addEventListener('submit', (event) => {
  event.preventDefault();
  update(addTodo(todos, els.input.value, newId(), Date.now()));
  els.input.value = '';
  els.input.focus();
});

els.toggleAll.addEventListener('change', () => {
  update(setAllDone(todos, els.toggleAll.checked));
});

els.filters.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-filter]');
  if (!btn) return;
  filter = btn.dataset.filter;
  saveFilter();
  render();
});

els.clearCompleted.addEventListener('click', () => {
  update(clearCompleted(todos));
});

els.list.addEventListener('change', (event) => {
  if (event.target.classList.contains('check')) {
    update(toggleTodo(todos, idOf(event.target)));
  }
});

els.list.addEventListener('click', (event) => {
  if (event.target.closest('.delete')) {
    update(deleteTodo(todos, idOf(event.target)));
  }
});

els.list.addEventListener('dblclick', (event) => {
  if (event.target.classList.contains('text')) {
    editingId = idOf(event.target);
    render();
  }
});

els.list.addEventListener('keydown', (event) => {
  if (!event.target.classList.contains('edit')) return;
  if (event.key === 'Enter') finishEdit(event.target, true);
  else if (event.key === 'Escape') finishEdit(event.target, false);
});

els.list.addEventListener('focusout', (event) => {
  if (event.target.classList.contains('edit')) finishEdit(event.target, true);
});

// Keep tabs in sync when the list changes in another tab.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) {
    todos = load();
    render();
  }
});

render();
