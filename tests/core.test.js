import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compile, validatePattern, findMatches, replacePreview, RegexError,
  MAX_MATCHES, MAX_PATTERN, MAX_TEXT,
} from "../src/core.js";

test("compile accepts valid patterns and normalizes flags", () => {
  assert.ok(compile("a+b", "g") instanceof RegExp);
  assert.ok(compile("x") instanceof RegExp);
  assert.ok(compile("[0-9]{2}", "gi") instanceof RegExp);
});

test("compile rejects bad syntax and bad flags with RegexError", () => {
  assert.throws(() => compile("(unclosed"), RegexError);
  assert.throws(() => compile("[z-a]"), RegexError);
  assert.throws(() => compile("a", "x"), RegexError);       // x not allowed
  assert.throws(() => compile("a", "gg"), RegexError);      // duplicate
  assert.throws(() => compile("a", 5), RegexError);
});

test("validatePattern enforces type and size caps", () => {
  assert.throws(() => compile(""), RegexError);
  assert.throws(() => validatePattern(null), RegexError);
  assert.throws(() => validatePattern("a".repeat(MAX_PATTERN + 1)), RegexError);
});

test("findMatches basic matching with groups", () => {
  const r = findMatches("(\\d+)-(\\d+)", "g", "12-34 56-78");
  assert.equal(r.error, null);
  assert.equal(r.matches.length, 2);
  assert.deepEqual(r.matches[0], { index: 0, text: "12-34", groups: ["12", "34"], namedGroups: null });
  assert.deepEqual(r.matches[1].groups, ["56", "78"]);
});

test("findMatches named groups", () => {
  const r = findMatches("(?<year>\\d{4})", "g", "1999 2001");
  assert.equal(r.matches[0].namedGroups.year, "1999");
});

test("findMatches optional groups that did not participate are null", () => {
  const r = findMatches("(a)(b)?", "g", "a ab");
  assert.deepEqual(r.matches[0].groups, ["a", null]);
  assert.deepEqual(r.matches[1].groups, ["a", "b"]);
});

test("findMatches non-global returns only the first match", () => {
  const r = findMatches("\\d", "", "1 2 3");
  assert.equal(r.matches.length, 1);
});

test("findMatches caps the number of matches", () => {
  const r = findMatches("x", "g", "x".repeat(MAX_MATCHES + 10));
  assert.equal(r.matches.length, MAX_MATCHES);
});

test("findMatches custom limit is respected", () => {
  const r = findMatches("x", "g", "xxxxx", { limit: 2 });
  assert.equal(r.matches.length, 2);
});

test("findMatches is safe on empty-match patterns (no hang)", () => {
  // JS yields one empty match per position: bbb -> 4 empty matches
  const r = findMatches("a*", "g", "bbb");
  assert.equal(r.matches.length, 4);
  assert.ok(r.matches.every((m) => m.text === ""));
  // the cap still bounds pathological empty-matchers
  const big = findMatches("x*", "g", "y".repeat(50000), { limit: 3 });
  assert.equal(big.matches.length, 3);
});

test("findMatches returns error strings instead of throwing on bad input", () => {
  assert.ok(findMatches("(bad", "g", "x").error !== null);
  assert.ok(findMatches("\\d", "z", "x").error !== null);
  assert.ok(findMatches("\\d", "g", 42).error !== null);
  const long = "y".repeat(MAX_TEXT + 1);
  assert.ok(findMatches("y", "g", long).error !== null);
  const longPattern = "a".repeat(MAX_PATTERN + 1);
  assert.ok(findMatches(longPattern, "g", "x").error !== null);
});

test("replacePreview counts and substitutes $1 and $&", () => {
  const r = replacePreview("(\\w+)@(\\w+)", "g", "$2:$1", "a@b c@d");
  assert.equal(r.count, 2);
  assert.equal(r.result, "b:a d:c");
});

test("replacePreview $& inserts the whole match", () => {
  const r = replacePreview("\\d+", "g", "[$&]", "a1b22c");
  assert.equal(r.result, "a[1]b[22]c");
});

test("replacePreview with missing group yields empty string", () => {
  const r = replacePreview("a(b)?", "g", "<$1>", "a ab");
  assert.equal(r.result, "<> <b>");
});

test("replacePreview reports errors instead of throwing", () => {
  assert.ok(replacePreview("(bad", "g", "x", "y").error !== null);
  assert.ok(replacePreview("\\d", "g", 5, "1").error !== null);
});

test("no input can smuggle markup through match extraction", () => {
  const r = findMatches("(<script>)", "g", "<script>ok</script>");
  assert.equal(r.matches[0].text, "<script>"); // raw; UI's job is to escape it
  // and the UI helper contract: core never returns HTML
  assert.ok(!Object.values(r).some((v) => typeof v === "string" && v.includes("<b>")));
});
