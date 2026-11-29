// Pure logic for the To-Do app. No DOM, no storage, no side effects.
// Todo shape: { id: string, text: string, done: boolean, createdAt: number }

export const FILTERS = Object.freeze(['all', 'active', 'completed']);

export function addTodo(todos, text, id, createdAt) {
  const clean = normalizeText(text);
  if (!clean) return todos;
  return [...todos, { id, text: clean, done: false, createdAt }];
}

export function toggleTodo(todos, id) {
  return todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
}

export function editTodo(todos, id, text) {
  const clean = normalizeText(text);
  if (!clean) return todos;
  return todos.map((t) => (t.id === id ? { ...t, text: clean } : t));
}

export function deleteTodo(todos, id) {
  return todos.filter((t) => t.id !== id);
}

export function clearCompleted(todos) {
  return todos.filter((t) => !t.done);
}

export function setAllDone(todos, done) {
  return todos.map((t) => (t.done === done ? t : { ...t, done }));
}

export function filterTodos(todos, filter) {
  if (filter === 'active') return todos.filter((t) => !t.done);
  if (filter === 'completed') return todos.filter((t) => t.done);
  return todos;
}

export function countActive(todos) {
  return todos.reduce((n, t) => (t.done ? n : n + 1), 0);
}

// Turns stored JSON into a valid todo list. Bad input gives an empty list;
// malformed items are dropped.
export function parseTodos(json) {
  if (typeof json !== 'string') return [];
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.filter(isValidTodo).map(({ id, text, done, createdAt }) => ({ id, text, done, createdAt }));
}

export function serializeTodos(todos) {
  return JSON.stringify(todos);
}

function normalizeText(text) {
  return typeof text === 'string' ? text.trim() : '';
}

function isValidTodo(t) {
  return (
    t !== null &&
    typeof t === 'object' &&
    typeof t.id === 'string' &&
    t.id !== '' &&
    typeof t.text === 'string' &&
    t.text.trim() !== '' &&
    typeof t.done === 'boolean' &&
    Number.isFinite(t.createdAt)
  );
}
