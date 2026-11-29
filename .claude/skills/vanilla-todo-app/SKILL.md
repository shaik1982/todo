---
name: vanilla-todo-app
description: Build, rebuild or extend a To-Do / task-list web app in plain HTML, CSS and JavaScript with no frameworks or libraries, with pure, unit-tested logic (node --test), a separate UI layer that saves to localStorage, a real-browser smoke test, and a push to GitHub. Use this skill whenever the user asks for a todo app, task list, checklist app or "רשימת משימות" / "אפליקציית To-Do" in vanilla JS, wants to add features to one (add, toggle done, delete, filter all/active/completed, edit, persistence), wants tests for its logic, or wants to see it running in a browser — even if they don't say "vanilla" or name the files.
---

# Vanilla To-Do app

A proven recipe for a small, dependency-free To-Do app whose logic is fully unit-tested. A finished, working version lives in `assets/template/` (add, toggle, delete, filter all/active/completed, localStorage persistence, Hebrew RTL UI, 21 passing tests). Start from it instead of writing from scratch: it already handles the edge cases that are easy to miss.

## Architecture, and why

| File | Role |
|---|---|
| `CLAUDE.md` | Project conventions. Written first, so every later change follows them. |
| `todo.js` | Pure functions only. No DOM, no storage, no `Date.now()`/`Math.random()`/`crypto`. |
| `todo.test.js` | `node:test` + `node:assert/strict` tests for every function in `todo.js`. |
| `app.js` | The only file that touches the DOM and `localStorage`. |
| `index.html`, `style.css` | Markup and styling. `app.js` is loaded with `<script type="module">`. |
| `package.json` | Only `"type": "module"` and `"test": "node --test"`. Never dependencies. |

The split exists so the logic can be tested in Node without a browser. That only works if `todo.js` stays pure:
- **Ids and timestamps are passed in** as arguments by `app.js` (`addTodo(todos, text, id, createdAt)`). Generating them inside would make results unpredictable and untestable.
- **Never mutate inputs**; return new arrays with spread/`map`/`filter`. Return the *same* array when nothing changes (e.g. empty text) so `app.js` can skip saving and re-rendering with `if (next === todos) return`.
- **Validate input**: trim text; empty or non-string text returns the list unchanged.
- **Stored data is untrusted**: `parseTodos(json)` returns `[]` for missing/corrupt/non-array JSON and drops malformed items. `app.js` still wraps every `localStorage` call in `try/catch`, because storage can throw (private mode, quota, blocked).

`app.js` flow: event → pure function from `todo.js` → save to `localStorage` → `render()`. Render with `textContent` and `createElement`, never `innerHTML` with user text. Use one delegated listener on the list for toggle and delete.

## Workflow

### 1. Pin down scope before writing code
- If the request is ambiguous, or an app already exists, check what is there first. If the requested features already exist, say so plainly rather than rewriting working code, and ask whether they want to keep, trim, improve or rebuild. Use plan mode or AskUserQuestion for this.
- Build only the features asked for. The template's four features (add, toggle, delete, filter) are the baseline; remove any the user doesn't want, add others (edit, clear completed, counters, due dates) only when asked.
- Match the UI language to the user. The template is Hebrew with `lang="he" dir="rtl"`. For English, switch to `lang="en"` (no `dir`) and translate the strings in `index.html` and `app.js`.

### 2. Set up the project
```bash
mkdir todo-app && cd todo-app && git init
```
Copy `assets/template/CLAUDE.md` first, then the rest of `assets/template/`. Adjust `CLAUDE.md` if the user's conventions differ.

### 3. Change features the safe way
For every feature added or changed:
1. Add or change the pure function in `todo.js`.
2. Add tests in `todo.test.js`: the normal case, then edge cases — empty/whitespace text, unknown id, empty list, unknown filter, and a non-mutation check (`structuredClone` the input, call the function, `deepEqual` against the clone).
3. Wire it into `app.js` (event → function → `update()`), then the markup and CSS.

When removing a feature, remove it from all three layers and its tests, so nothing is left dead.

### 4. Verify
```bash
node --test
```
All tests must pass before calling a change done. Then check it in a real browser. ES modules don't load from `file://`, so serve over HTTP:
```bash
python3 -m http.server 8000
```
and run the bundled smoke test against it:
```bash
node <skill-dir>/scripts/smoke_test.cjs http://localhost:8000/
```
It checks, at phone width: empty-state message, add (and whitespace rejected), toggle strike-through, all three filters, delete, todos and filter surviving reload, no horizontal scroll, corrupt storage recovery, and no console errors. It relies on the template's selectors (`#new-input`, `.item`, `.text`, `.check`, `.delete`, `[data-filter]`, `#empty`) and the storage key `todo-app:todos`; if you rename them or drop a feature, edit the script to match. Stop the server afterwards.

### Control panel (optional)
For users who prefer buttons over commands, the skill ships a local dashboard: `scripts/dashboard.mjs` + `scripts/dashboard.html` (Hebrew RTL, no dependencies). Run it from the project folder:
```bash
node <skill-dir>/scripts/dashboard.mjs
```
and open http://localhost:4321 (`--port` and `--dir` are optional). It has buttons for: run all checks, unit tests, browser smoke test, open the app (served at `/app/`), git status, commit with a message, and push (asks for confirmation). Results show as status cards plus a history with full output, saved in the browser, and "download report" saves a Markdown report.
- It listens on 127.0.0.1 only, runs a fixed list of actions without a shell, and rejects requests from other origins.
- The browser smoke test needs Playwright. On a user's own computer, install it without touching `package.json`: `npm install --no-save playwright` then `npx playwright install chromium`, and keep `node_modules/` in `.gitignore`.
- In a cloud session the user can't open localhost, so run the checks yourself and report instead.

### 5. Commit and share
- Commit with a message that says what changed. If nothing changed since the last commit, say so instead of making an empty commit.
- Pushing to GitHub: the user creates an empty repository and gives you its URL. Add it as a remote and push `main` (`git branch -M main` first if the branch is `master`). In a Claude Code cloud session, attach the repo with the repository tool before pushing — the container is deleted after inactivity, so unpushed work is lost.
- Tell the user how to open it: clone, `cd`, `python3 -m http.server 8000` (or `python -m ...` on Windows, or `npx serve`), then http://localhost:8000. Double-clicking `index.html` won't work. For a no-install link, suggest GitHub Pages (Settings → Pages → branch `main`, folder `/ (root)`), noting the site is public.

## Answering questions about an existing app
Requests like "save the tasks in localStorage" or "write tests for add/delete/toggle/filter" may already be done in the template. Check the code, show where it's handled (`file:line`), run the tests to prove it, and only change code if something is actually missing.
