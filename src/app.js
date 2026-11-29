import { findMatches, replacePreview } from "./core.js";

const $pattern = document.getElementById("pattern");
const $flags = document.getElementById("flags");
const $text = document.getElementById("text");
const $replacement = document.getElementById("replacement");
const $error = document.getElementById("error");
const $highlight = document.getElementById("highlight");
const $matchList = document.getElementById("matchList");
const $matchStat = document.getElementById("matchStat");
const $replaceStat = document.getElementById("replaceStat");
const $replaceResult = document.getElementById("replaceResult");
const $paneMatch = document.getElementById("paneMatch");
const $paneReplace = document.getElementById("paneReplace");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function showMatch() {
  const r = findMatches($pattern.value, $flags.value, $text.value);
  $error.classList.toggle("hidden", r.error === null);
  $error.textContent = r.error || "";

  if (r.error !== null) {
    $highlight.textContent = "";
    $matchList.textContent = "";
    $matchStat.textContent = "";
    return;
  }

  // build escaped HTML with <mark> around matches, all user text escaped first
  const ms = r.matches;
  let html = "";
  let pos = 0;
  for (const m of ms) {
    html += esc($text.value.slice(pos, m.index));
    html += "<mark>" + esc(m.text) + "</mark>";
    pos = m.index + Math.max(m.text.length, 1);
  }
  html += esc($text.value.slice(pos));
  $highlight.innerHTML = html || '<span class="dim">no matches</span>';

  $matchStat.textContent = ms.length + " match(es) · " + $text.value.length + " chars scanned";
  $matchList.innerHTML = ms.slice(0, 50).map((m, i) => {
    const groups = m.groups.filter((g) => g !== null).map((g, gi) => "$" + (gi + 1) + "=" + esc(g)).join("  ");
    const named = m.namedGroups
      ? Object.entries(m.namedGroups).map(([k, v]) => esc(k) + "=" + esc(v)).join("  ")
      : "";
    return '<div class="mrow"><span class="mnum">#' + (i + 1) + '</span> <code>@' + m.index +
      "</code> <code>" + esc(m.text) + "</code>" +
      (groups ? ' <span class="grp">' + groups + "</span>" : "") +
      (named ? ' <span class="grp">' + named + "</span>" : "") + "</div>";
  }).join("");
}

function showReplace() {
  const r = replacePreview($pattern.value, $flags.value, $replacement.value, $text.value);
  $error.classList.toggle("hidden", r.error === null);
  $error.textContent = r.error || "";
  if (r.error !== null) {
    $replaceStat.textContent = "";
    $replaceResult.textContent = "";
    return;
  }
  $replaceStat.textContent = r.count + " replacement(s)";
  $replaceResult.textContent = r.result;
}

function currentTab() {
  return $paneReplace.classList.contains("hidden") ? "match" : "replace";
}

function update() {
  if (currentTab() === "match") showMatch(); else showReplace();
}

document.getElementById("tabMatch").addEventListener("click", () => {
  $paneMatch.classList.remove("hidden");
  $paneReplace.classList.add("hidden");
  document.getElementById("tabMatch").classList.add("active");
  document.getElementById("tabReplace").classList.remove("active");
  showMatch();
});
document.getElementById("tabReplace").addEventListener("click", () => {
  $paneReplace.classList.remove("hidden");
  $paneMatch.classList.add("hidden");
  document.getElementById("tabReplace").classList.add("active");
  document.getElementById("tabMatch").classList.remove("active");
  showReplace();
});

for (const el of [$pattern, $flags, $text, $replacement]) {
  el.addEventListener("input", update);
}

showMatch();
