import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  FILTERS,
  addTodo,
  toggleTodo,
  deleteTodo,
  filterTodos,
  parseTodos,
  serializeTodos,
} from './todo.js';

const sample = () => [
  { id: 'a', text: 'Buy milk', done: false, createdAt: 1 },
  { id: 'b', text: 'Walk dog', done: true, createdAt: 2 },
  { id: 'c', text: 'Read book', done: false, createdAt: 3 },
];

describe('FILTERS', () => {
  test('lists the three filters and is frozen', () => {
    assert.deepEqual([...FILTERS], ['all', 'active', 'completed']);
    assert.ok(Object.isFrozen(FILTERS));
  });
});

describe('addTodo', () => {
  test('appends a new, not-done todo', () => {
    assert.deepEqual(addTodo([], 'Hello', 'x', 100), [
      { id: 'x', text: 'Hello', done: false, createdAt: 100 },
    ]);
  });

  test('adds to the end of an existing list', () => {
    assert.deepEqual(addTodo(sample(), 'New', 'x', 4).map((t) => t.id), ['a', 'b', 'c', 'x']);
  });

  test('trims the text', () => {
    assert.equal(addTodo([], '  Hi  ', 'x', 1)[0].text, 'Hi');
  });

  test('empty, whitespace-only or non-string text returns the same array', () => {
    const todos = sample();
    assert.equal(addTodo(todos, '', 'x', 1), todos);
    assert.equal(addTodo(todos, '   ', 'x', 1), todos);
    assert.equal(addTodo(todos, undefined, 'x', 1), todos);
    assert.equal(addTodo(todos, 42, 'x', 1), todos);
  });

  test('does not mutate the input', () => {
    const todos = sample();
    const before = structuredClone(todos);
    addTodo(todos, 'New', 'x', 1);
    assert.deepEqual(todos, before);
  });
});

describe('toggleTodo', () => {
  test('flips done for the matching id only', () => {
    const result = toggleTodo(sample(), 'a');
    assert.deepEqual(result.map((t) => t.done), [true, true, false]);
  });

  test('toggling twice restores the original', () => {
    assert.deepEqual(toggleTodo(toggleTodo(sample(), 'b'), 'b'), sample());
  });

  test('unknown id and empty list are safe', () => {
    assert.deepEqual(toggleTodo(sample(), 'nope'), sample());
    assert.deepEqual(toggleTodo([], 'a'), []);
  });

  test('does not mutate the input', () => {
    const todos = sample();
    const before = structuredClone(todos);
    toggleTodo(todos, 'a');
    assert.deepEqual(todos, before);
  });
});

describe('deleteTodo', () => {
  test('removes the matching todo', () => {
    assert.deepEqual(deleteTodo(sample(), 'b').map((t) => t.id), ['a', 'c']);
  });

  test('unknown id and empty list are safe', () => {
    assert.deepEqual(deleteTodo(sample(), 'nope'), sample());
    assert.deepEqual(deleteTodo([], 'a'), []);
  });

  test('does not mutate the input', () => {
    const todos = sample();
    const before = structuredClone(todos);
    deleteTodo(todos, 'a');
    assert.deepEqual(todos, before);
  });
});

describe('filterTodos', () => {
  test('all returns every todo', () => {
    assert.deepEqual(filterTodos(sample(), 'all'), sample());
  });

  test('active returns only not-done todos', () => {
    assert.deepEqual(filterTodos(sample(), 'active').map((t) => t.id), ['a', 'c']);
  });

  test('completed returns only done todos', () => {
    assert.deepEqual(filterTodos(sample(), 'completed').map((t) => t.id), ['b']);
  });

  test('unknown filter falls back to all', () => {
    assert.deepEqual(filterTodos(sample(), 'weird'), sample());
    assert.deepEqual(filterTodos(sample(), undefined), sample());
  });

  test('empty list', () => {
    for (const f of FILTERS) assert.deepEqual(filterTodos([], f), []);
  });
});

describe('parseTodos', () => {
  test('missing, corrupt or non-array JSON gives an empty list', () => {
    assert.deepEqual(parseTodos(null), []);
    assert.deepEqual(parseTodos(''), []);
    assert.deepEqual(parseTodos('{not json'), []);
    assert.deepEqual(parseTodos('{"a":1}'), []);
    assert.deepEqual(parseTodos('42'), []);
  });

  test('drops malformed items and extra fields', () => {
    const json = JSON.stringify([
      { id: 'a', text: 'ok', done: false, createdAt: 1, extra: true },
      { id: 'b', text: '   ', done: false, createdAt: 2 },
      { id: 3, text: 'bad id', done: false, createdAt: 3 },
      { id: '', text: 'empty id', done: false, createdAt: 3 },
      { id: 'd', text: 'bad done', done: 'yes', createdAt: 4 },
      { id: 'e', text: 'no date', done: false },
      null,
      'string',
    ]);
    assert.deepEqual(parseTodos(json), [{ id: 'a', text: 'ok', done: false, createdAt: 1 }]);
  });
});

describe('serializeTodos', () => {
  test('round-trips through parseTodos', () => {
    assert.deepEqual(parseTodos(serializeTodos(sample())), sample());
    assert.deepEqual(parseTodos(serializeTodos([])), []);
  });
});
