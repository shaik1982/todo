# CLAUDE.md

A To-Do app in plain HTML, CSS and JavaScript. No frameworks, no libraries, no build step, no npm dependencies.

## Files

- `index.html`: the page markup. It loads `app.js` with `<script type="module">`.
- `style.css`: all styling.
- `todo.js`: the app's logic, written as pure functions and exported as ES modules.
- `app.js`: the UI. It handles DOM rendering, event handlers and `localStorage`, and imports from `todo.js`.
- `todo.test.js`: tests for `todo.js`, using `node:test` and `node:assert/strict`.
- `package.json`: only `"type": "module"` and a `test` script. Never add dependencies.

## Rules for `todo.js`

- Only pure functions: the same input always gives the same output, with no side effects.
- No access to `document`, `window` or `localStorage`, and no `console`. It must run unchanged in both Node and the browser.
- Never mutate inputs. Return new arrays and objects, using spread, `map` or `filter`.
- Don't call `Date.now()`, `Math.random()` or `crypto.randomUUID()` inside these functions. Values that change from call to call, such as an `id` or a timestamp, are passed in as arguments by `app.js`.
- Validate input. For example, trim the text, and if the text is empty, return the list unchanged.
- Todo shape: `{ id: string, text: string, done: boolean, createdAt: number }`.

## Rules for `app.js`

- This is the only place that touches the DOM and `localStorage`.
- Flow: event → call a pure function from `todo.js` → save to `localStorage` → re-render.
- Wrap every `localStorage` read and write in `try/catch`. If the stored JSON is missing or corrupt, start with an empty list.
- Keep logic out of this file. If something can be computed without the DOM, it belongs in `todo.js` and gets tested.

## Commands

Run the tests (requires Node 18 or newer):

```bash
node --test
```

Run the app locally. ES modules don't load from `file://`, so the page must be served over HTTP:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Workflow

- Every new or changed function in `todo.js` gets tests in `todo.test.js`, including edge cases such as empty text, an `id` that doesn't exist, and an empty list.
- Run `node --test` before saying a change is finished.
