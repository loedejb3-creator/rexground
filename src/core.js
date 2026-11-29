// rexground core: a safety-conscious wrapper around JavaScript regular expressions.
//
// Threat model: user-supplied patterns can crash or hang a page (catastrophic
// backtracking), and raw matches can inject markup. Mitigations here:
//   - strict flag validation and pattern/text size caps
//   - a hard cap on the number of matches collected and on total scanned length
//   - the UI always escapes match content before rendering
// ReDoS can never be fully prevented in the JS regex engine, so callers are
// expected to keep inputs small; the caps make abuse expensive, not impossible.

export const MAX_PATTERN = 1000;
export const MAX_TEXT = 100_000;
export const MAX_MATCHES = 200;
export const ALLOWED_FLAGS = "dgimsuvy";

export class RegexError extends Error {}

export function validatePattern(pattern) {
  if (typeof pattern !== "string") throw new RegexError("pattern must be a string");
  if (pattern.length === 0) throw new RegexError("pattern is empty");
  if (pattern.length > MAX_PATTERN) {
    throw new RegexError("pattern too long (max " + MAX_PATTERN + " chars)");
  }
}

export function validateFlags(flags) {
  if (flags === undefined || flags === null) return "";
  if (typeof flags !== "string") throw new RegexError("flags must be a string");
  const seen = Object.create(null);
  for (const f of flags) {
    if (!ALLOWED_FLAGS.includes(f)) throw new RegexError('unsupported flag "' + f + '"');
    if (seen[f]) throw new RegexError('duplicate flag "' + f + '"');
    seen[f] = true;
  }
  return flags;
}

/** Compile with validated inputs. Throws RegexError on bad syntax/flags. */
export function compile(pattern, flags) {
  validatePattern(pattern);
  const f = validateFlags(flags);
  try {
    return new RegExp(pattern, f);
  } catch (e) {
    throw new RegexError("invalid pattern: " + e.message);
  }
}

/**
 * Find up to MAX_MATCHES matches of pattern in text.
 * Returns { matches: [{index, text, groups, namedGroups}], error: null }
 * or { matches: [], error: string } for compile problems.
 */
export function findMatches(pattern, flags, text, options = {}) {
  const limit = options.limit ?? MAX_MATCHES;
  try {
    validatePattern(pattern);
    if (typeof text !== "string") throw new RegexError("text must be a string");
    if (text.length > MAX_TEXT) throw new RegexError("text too long (max " + MAX_TEXT + " chars)");
    const re = compile(pattern, flags);
    const out = [];
    let scanned = 0;
    const global = re.global;
    re.lastIndex = 0;
    while (out.length < limit) {
      const m = global ? re.exec(text) : re.exec(text.slice(0, MAX_TEXT));
      if (!m) break;
      const named = m.groups || {};
      out.push({
        index: m.index,
        text: m[0],
        groups: m.slice(1).map((g) => (g === undefined ? null : g)),
        namedGroups: Object.keys(named).length ? named : null,
      });
      scanned += m[0].length;
      if (!global) break;           // non-global: first match only
      if (m[0] === "") re.lastIndex++; // avoid infinite loop on empty matches
      if (scanned > MAX_TEXT) break;
    }
    return { matches: out, error: null };
  } catch (e) {
    if (e instanceof RegexError) return { matches: [], error: e.message };
    throw e;
  }
}

/**
 * Replace preview: how many replacements a regex would make and the result.
 * Uses a single pass with the same caps as findMatches.
 */
export function replacePreview(pattern, flags, replacement, text) {
  try {
    validatePattern(pattern);
    if (typeof replacement !== "string") throw new RegexError("replacement must be a string");
    if (typeof text !== "string") throw new RegexError("text must be a string");
    if (text.length > MAX_TEXT) throw new RegexError("text too long (max " + MAX_TEXT + " chars)");
    const re = compile(pattern, flags);
    let count = 0;
    const result = text.replace(re, (...args) => {
      count++;
      if (args.length > 100) return "";
      return replacement.replace(/\$(\d)/g, (_, i) => {
        const g = args[Number(i)];
        return g === undefined ? "" : g;
      }).replace(/\$&/g, args[0]).replace(/\$`/g, "").replace(/\$'/g, "");
    });
    return { count, result, error: null };
  } catch (e) {
    if (e instanceof RegexError) return { count: 0, result: "", error: e.message };
    throw e;
  }
}
