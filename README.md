# rexground

A regex tester that stays safe while you throw user-shaped input at it: match
highlighting, group extraction (numbered and named), and a replace preview —
with hard caps and escaping everywhere.

## Run the site

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080   # or: npx serve .
```

## Run the tests

```bash
npm install
npm test
```

## What it does

- Live match highlighting over your text, with a match list showing index,
  captured groups (`$1, $2…`) and named groups
- Replace preview tab: replacement string with `$1` / `$&` substitution, plus
  the exact replacement count
- Strict flag validation (only `dgimsuvy`, no duplicates) and friendly
  syntax errors instead of silent `null`s

## Security model

- **Size caps**: patterns ≤ 1000 chars, text ≤ 100k chars, ≤ 200 matches per
  run. JavaScript's regex engine can still exhibit catastrophic backtracking,
  so the caps keep runaway patterns bounded and the UI responsive instead of
  claiming the impossible.
- **Escaped rendering**: match text and group values are HTML-escaped before
  display — captured content can never inject markup into the page.
- **No network**: everything runs locally; no third-party scripts.

## Design notes

- `src/core.js` is a pure ES module with no DOM access; the 20 Node tests cover
  groups, named groups, non-participating captures, empty-match loops (the
  classic infinite-match bug), caps, and error-instead-of-throw semantics.
- Errors are returned as values (`{error}`) rather than thrown for user-input
  problems, so the UI can show them inline without try/catch noise.

## License

MIT
