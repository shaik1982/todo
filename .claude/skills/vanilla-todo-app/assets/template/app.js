// UI layer: DOM, events and localStorage. All logic lives in todo.js.
import {
  FILTERS,
  addTodo,
  toggleTodo,
  deleteTodo,
  filterTodos,
  parseTodos,
  serializeTodos,
} from './todo.js';

const TODOS_KEY = 'todo-app:todos';
const FILTER_KEY = 'todo-app:filter';

const form = document.getElementById('new-form');
const input = document.getElementById('new-input');
const filters = document.getElementById('filters');
const list = document.getElementById('list');
const empty = document.getElementById('empty');

let todos = loadTodos();
let filter = loadFilter();

// ---------- storage ----------

function loadTodos() {
  try {
    return parseTodos(localStorage.getItem(TODOS_KEY));
  } catch {
    return [];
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

function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked or full: the app keeps working for this visit.
  }
}

function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

// ---------- state ----------

function update(next) {
  if (next === todos) return;
  todos = next;
  save(TODOS_KEY, serializeTodos(todos));
  render();
}

// ---------- rendering ----------

function render() {
  const visible = filterTodos(todos, filter);
  list.replaceChildren(...visible.map(renderItem));

  for (const btn of filters.querySelectorAll('button[data-filter]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter));
  }

  if (todos.length === 0) empty.textContent = 'אין משימות עדיין';
  else if (visible.length === 0) empty.textContent = 'אין משימות בסינון הזה';
  else empty.textContent = '';
}

function renderItem(todo) {
  const li = document.createElement('li');
  li.className = todo.done ? 'item done' : 'item';
  li.dataset.id = todo.id;

  const label = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'check';
  checkbox.checked = todo.done;
  const text = document.createElement('span');
  text.className = 'text';
  text.textContent = todo.text;
  label.append(checkbox, text);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'delete';
  del.textContent = '×';
  del.setAttribute('aria-label', `מחיקה: ${todo.text}`);

  li.append(label, del);
  return li;
}

// ---------- events ----------

function idOf(el) {
  return el.closest('.item')?.dataset.id;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  update(addTodo(todos, input.value, newId(), Date.now()));
  input.value = '';
  input.focus();
});

list.addEventListener('change', (event) => {
  if (event.target.classList.contains('check')) {
    update(toggleTodo(todos, idOf(event.target)));
  }
});

list.addEventListener('click', (event) => {
  const del = event.target.closest('.delete');
  if (del) update(deleteTodo(todos, idOf(del)));
});

filters.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-filter]');
  if (!btn || btn.dataset.filter === filter) return;
  filter = btn.dataset.filter;
  save(FILTER_KEY, filter);
  render();
});

render();
