import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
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

const sample = () => [
  { id: 'a', text: 'Buy milk', done: false, createdAt: 1 },
  { id: 'b', text: 'Walk dog', done: true, createdAt: 2 },
  { id: 'c', text: 'Read book', done: false, createdAt: 3 },
];

describe('addTodo', () => {
  test('appends a new, not-done todo', () => {
    const result = addTodo([], 'Hello', 'x', 100);
    assert.deepEqual(result, [{ id: 'x', text: 'Hello', done: false, createdAt: 100 }]);
  });

  test('trims the text', () => {
    assert.equal(addTodo([], '  Hi  ', 'x', 1)[0].text, 'Hi');
  });

  test('ignores empty, whitespace-only or non-string text', () => {
    const todos = sample();
    assert.equal(addTodo(todos, '', 'x', 1), todos);
    assert.equal(addTodo(todos, '   ', 'x', 1), todos);
    assert.equal(addTodo(todos, undefined, 'x', 1), todos);
  });

  test('does not mutate the input', () => {
    const todos = sample();
    const copy = structuredClone(todos);
    addTodo(todos, 'New', 'x', 1);
    assert.deepEqual(todos, copy);
  });
});

describe('toggleTodo', () => {
  test('flips done for the matching id only', () => {
    const result = toggleTodo(sample(), 'a');
    assert.equal(result[0].done, true);
    assert.equal(result[1].done, true);
    assert.equal(result[2].done, false);
  });

  test('unknown id leaves the list equal', () => {
    assert.deepEqual(toggleTodo(sample(), 'nope'), sample());
  });

  test('does not mutate the input', () => {
    const todos = sample();
    toggleTodo(todos, 'a');
    assert.equal(todos[0].done, false);
  });
});

describe('editTodo', () => {
  test('changes the text of the matching todo, trimmed', () => {
    const result = editTodo(sample(), 'b', '  Walk cat ');
    assert.equal(result[1].text, 'Walk cat');
    assert.equal(result[1].done, true);
  });

  test('empty text leaves the list unchanged', () => {
    const todos = sample();
    assert.equal(editTodo(todos, 'a', '  '), todos);
  });

  test('unknown id leaves the list equal', () => {
    assert.deepEqual(editTodo(sample(), 'nope', 'X'), sample());
  });
});

describe('deleteTodo', () => {
  test('removes the matching todo', () => {
    assert.deepEqual(deleteTodo(sample(), 'b').map((t) => t.id), ['a', 'c']);
  });

  test('unknown id and empty list are safe', () => {
    assert.equal(deleteTodo(sample(), 'nope').length, 3);
    assert.deepEqual(deleteTodo([], 'a'), []);
  });
});

describe('clearCompleted', () => {
  test('removes only done todos', () => {
    assert.deepEqual(clearCompleted(sample()).map((t) => t.id), ['a', 'c']);
  });

  test('empty list', () => {
    assert.deepEqual(clearCompleted([]), []);
  });
});

describe('setAllDone', () => {
  test('marks every todo done or not done', () => {
    assert.ok(setAllDone(sample(), true).every((t) => t.done));
    assert.ok(setAllDone(sample(), false).every((t) => !t.done));
  });

  test('does not mutate the input', () => {
    const todos = sample();
    setAllDone(todos, true);
    assert.equal(todos[0].done, false);
  });
});

describe('filterTodos', () => {
  test('all / active / completed', () => {
    assert.equal(filterTodos(sample(), 'all').length, 3);
    assert.deepEqual(filterTodos(sample(), 'active').map((t) => t.id), ['a', 'c']);
    assert.deepEqual(filterTodos(sample(), 'completed').map((t) => t.id), ['b']);
  });

  test('unknown filter falls back to all', () => {
    assert.equal(filterTodos(sample(), 'weird').length, 3);
  });
});

describe('countActive', () => {
  test('counts todos that are not done', () => {
    assert.equal(countActive(sample()), 2);
    assert.equal(countActive([]), 0);
  });
});

describe('parseTodos / serializeTodos', () => {
  test('round-trips a valid list', () => {
    assert.deepEqual(parseTodos(serializeTodos(sample())), sample());
  });

  test('missing, corrupt or non-array JSON gives an empty list', () => {
    assert.deepEqual(parseTodos(null), []);
    assert.deepEqual(parseTodos('{not json'), []);
    assert.deepEqual(parseTodos('{"a":1}'), []);
    assert.deepEqual(parseTodos('42'), []);
  });

  test('drops malformed items and extra fields', () => {
    const json = JSON.stringify([
      { id: 'a', text: 'ok', done: false, createdAt: 1, extra: true },
      { id: 'b', text: '', done: false, createdAt: 2 },
      { id: 3, text: 'bad id', done: false, createdAt: 3 },
      { id: 'd', text: 'bad done', done: 'yes', createdAt: 4 },
      null,
      'string',
    ]);
    assert.deepEqual(parseTodos(json), [{ id: 'a', text: 'ok', done: false, createdAt: 1 }]);
  });
});
