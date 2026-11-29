// Paste the Google Apps Script web app URL here (ends in /exec). See signups/SETUP.md.
// While this is empty the page is in preview and saves nothing.
const SIGNUP_ENDPOINT = "https://script.google.com/macros/s/AKfycbzXuyN2U8AF6UHumRQE4PpBg1eDIoGBNj6ktJIjeCau7iEXadokMKLjUiyV_EP18ZghYA/exec";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text ?? "" });
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- hero: live review canvas ---------- */
const canvas = $("#canvas"), shop = $("#shop"), pins = $("#pins"), cursor = $("#cursor"),
      composer = $("#composer"), note = $("#note"), list = $("#list");
let comments = [], draft = null, run = 0, commenting = true;

// Position inside the target element, stored as fractions so pins follow it on resize.
function point(el, fx, fy, within = canvas) {
  const a = el.getBoundingClientRect(), b = within.getBoundingClientRect();
  return { x: a.left - b.left + a.width * fx, y: a.top - b.top + a.height * fy };
}
const target = (name) => $(`[data-el="${name}"]`, shop);

// The "screenshot" is a scaled copy of the sample page as it is right now, with a marker.
function paintShot(box, c, n) {
  const width = shop.offsetWidth, k = Math.max(box.clientWidth / width, .36);
  const p = point(target(c.el), c.fx, c.fy, shop);
  const dx = Math.min(0, Math.max(box.clientWidth - width * k, box.clientWidth / 2 - p.x * k));
  const dy = Math.min(0, Math.max(box.clientHeight - shop.offsetHeight * k, box.clientHeight / 2 - p.y * k));
  const copy = shop.cloneNode(true);
  copy.removeAttribute("id");
  copy.setAttribute("aria-hidden", "true");
  $$("[id]", copy).forEach((e) => { if (!/^g\d$/.test(e.id)) e.removeAttribute("id"); });
  $$("[tabindex]", copy).forEach((e) => e.removeAttribute("tabindex"));
  $$("[data-el]", copy).forEach((e) => e.removeAttribute("data-el"));
  copy.style.width = width + "px";
  copy.style.height = shop.offsetHeight + "px";
  copy.style.transform = `translate(${dx}px,${dy}px) scale(${k})`;
  const pin = make("i", "pin", n);
  pin.style.left = p.x * k + dx + "px";
  pin.style.top = p.y * k + dy + "px";
  box.replaceChildren(copy, pin);
}

function placePins() {
  pins.replaceChildren(...comments.map((c, i) => {
    const pin = make("i", "pin", i + 1), p = point(target(c.el), c.fx, c.fy);
    pin.style.left = p.x + "px"; pin.style.top = p.y + "px"; pin.style.animation = i === comments.length - 1 ? "" : "none";
    return pin;
  }));
  if (draft) {
    const ghost = make("i", "pin ghost", "+"), p = point(target(draft.el), draft.fx, draft.fy);
    ghost.style.left = p.x + "px"; ghost.style.top = p.y + "px";
    pins.append(ghost);
  }
}

function addComment(c) {
  comments.push(c);
  const n = comments.length, li = make("li", "item"), shot = make("div", "shot"), chips = make("div", "chips");
  shot.setAttribute("role", "img");
  shot.setAttribute("aria-label", `Screenshot with a marker on the ${c.el.toLowerCase()}`);
  chips.append(make("span", "", "BL-" + n), make("span", "state", "Not started"), make("span", "", c.device));
  li.append(shot, make("p", "", c.text), chips);
  li.dataset.n = n;
  list.prepend(li);
  paintShot(shot, c, n);
  $("#count").textContent = n;
  list.scrollTop = 0;
  placePins();
}

function openComposer(el, fx, fy) {
  draft = { el, fx, fy };
  $("#cLoc").textContent = el;
  note.value = "";
  composer.hidden = false;
  const p = point(target(el), fx, fy), w = composer.offsetWidth, h = composer.offsetHeight;
  composer.style.left = Math.max(8, Math.min(p.x + 18, canvas.clientWidth - w - 8)) + "px";
  composer.style.top = Math.max(8, Math.min(p.y + 14, canvas.clientHeight - h - 8)) + "px";
  placePins();
}
function closeComposer() { draft = null; composer.hidden = true; placePins(); }

function reset() {
  comments = []; list.replaceChildren(); closeComposer();
  addComment({ el: "Headline", fx: .9, fy: .06, text: "Can we mention that we ship nationwide?", device: "Chrome, laptop" });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function play() {
  const me = ++run, live = () => me === run;
  reset(); setMode(true);
  const text = "Make this say what's in the set.";
  const step = { el: "Shop button", fx: .75, fy: .5 };
  if (reduced) { addComment({ ...step, text, device: "Safari, iPhone" }); return; }
  cursor.style.transform = `translate(${canvas.clientWidth * .8}px,${canvas.clientHeight * .85}px)`;
  cursor.classList.add("on");
  await wait(700); if (!live()) return;
  const p = point(target(step.el), step.fx, step.fy);
  cursor.style.transform = `translate(${p.x}px,${p.y}px)`;
  await wait(950); if (!live()) return;
  openComposer(step.el, step.fx, step.fy);
  for (const ch of text) { await wait(42); if (!live()) return; note.value += ch; }
  await wait(600); if (!live()) return;
  cursor.classList.remove("on");
  closeComposer();
  addComment({ ...step, text, device: "Safari, iPhone" });
}
// Any touch by the visitor ends the replay and hands the canvas over.
let touched = false;
function takeOver() { touched = true; run++; cursor.classList.remove("on"); }

function setMode(on) {
  commenting = on;
  canvas.classList.toggle("commenting", on);
  $$("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.mode === "comment") === on)));
}
$$("[data-mode]").forEach((b) => b.addEventListener("click", () => { takeOver(); closeComposer(); setMode(b.dataset.mode === "comment"); }));

function pick(el, fx, fy) {
  takeOver();
  if (!commenting) return;
  openComposer(el, fx, fy);
  note.focus({ preventScroll: true });
}
shop.addEventListener("click", (e) => {
  const el = e.target.closest("[data-el]");
  if (!el) return;
  const r = el.getBoundingClientRect();
  pick(el.dataset.el, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
});
shop.addEventListener("keydown", (e) => {
  const el = e.target.closest("[data-el]");
  if (el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(el.dataset.el, .8, .5); }
});
composer.addEventListener("pointerdown", takeOver);
$("#cClose").addEventListener("click", closeComposer);
composer.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeComposer();
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); composer.requestSubmit(); }
});
composer.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = note.value.trim();
  if (!text || !draft) { note.focus(); return; }
  takeOver();
  const c = { ...draft, text, device: innerWidth < 640 ? "Your phone" : "Your browser" };
  closeComposer();
  addComment(c);
});
$("#replay").addEventListener("click", play);

let resizeTimer;
addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    placePins();
    paintBoard();
    $$("li", list).forEach((li) => paintShot($(".shot", li), comments[li.dataset.n - 1], li.dataset.n));
  }, 150);
});

setMode(true);
reset();
new IntersectionObserver(([entry], observer) => {
  if (entry.isIntersecting) { observer.disconnect(); if (!touched) play(); }
}, { threshold: .35 }).observe(canvas);
document.fonts?.ready.then(() => { placePins(); paintBoard(); });

/* ---------- record: change the page, keep the picture ---------- */
const versions = [
  { h: "Stoneware, thrown by hand", b: "Shop the autumn set", state: "Pinned to the button", note: "The pin sits on the button your client clicked." },
  { h: "Made slowly. Used daily.", b: "See the 6-piece set", state: "Pinned to the button", note: "New words on the page. The pin finds the button, and the screenshot still shows the old words." },
  { h: "Made slowly. Used daily.", b: "", state: "Needs attention", warn: true, note: "The button is gone. Backline says so, and you still have the picture of it." },
];
$$("[data-v]").forEach((button) => button.addEventListener("click", () => {
  const v = versions[button.dataset.v], btn = $("#vB"), state = $("#vState");
  $$("[data-v]").forEach((x) => x.setAttribute("aria-pressed", String(x === button)));
  $("#vH").textContent = v.h;
  btn.classList.toggle("gone", !v.b);
  btn.setAttribute("aria-hidden", String(!v.b));
  btn.closest(".page-card").classList.toggle("empty-slot", !v.b);
  if (v.b) btn.firstChild.textContent = v.b;
  state.textContent = v.state;
  state.classList.toggle("warn", !!v.warn);
  $("#vNote").textContent = v.note;
}));

/* ---------- board ---------- */
const columns = [["Not started", "#94A3B8"], ["In progress", "#F59E0B"], ["In review", "#396586"], ["Resolved", "#22C55E"]];
const cards = [
  { id: 1, col: 0, text: "Can we mention that we ship nationwide?", who: "Unassigned", el: "Headline", fx: .8, fy: .5 },
  { id: 2, col: 0, text: "Make this say what's in the set.", who: "Arjun", el: "Shop button", fx: .75, fy: .5 },
  { id: 4, col: 1, text: "Can we use last year's photo instead?", who: "Meera", el: "Main photo", fx: .35, fy: .55 },
  { id: 3, col: 2, text: "Is this price right?", who: "Arjun", el: "Bowl card", fx: .6, fy: .65 },
  { id: 5, col: 3, text: "Say where the kiln is.", who: "Meera", el: "Intro text", fx: .5, fy: .5 },
];
const grid = $("#boardGrid");
function move(id, col) {
  const i = cards.findIndex((c) => c.id === id), [card] = cards.splice(i, 1);
  card.col = col; cards.unshift(card); drawBoard();
}
function drawBoard() {
  grid.replaceChildren(...columns.map(([name, color], col) => {
    const column = make("div", "col"), head = make("h3"), dot = make("i"), mine = cards.filter((c) => c.col === col);
    dot.style.background = color;
    head.append(dot, name, make("span", "", mine.length));
    column.append(head, ...mine.map((c) => {
      const card = make("article", "card"), art = make("div", "shot"), meta = make("div", "meta"), status = make("div", "status");
      art.setAttribute("aria-hidden", "true"); art.dataset.card = c.id;
      const open = make("button", "", name);
      open.type = "button"; open.dataset.id = c.id; open.setAttribute("aria-expanded", "false");
      open.setAttribute("aria-label", `Status of BL-${c.id}: ${name}`);
      open.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = status.lastChild !== open;
        closeMenus();
        if (wasOpen) return;
        const menu = make("ul");
        columns.forEach(([label], to) => {
          const li = make("li"), choice = make("button", "", label);
          choice.type = "button";
          choice.addEventListener("click", () => { move(c.id, to); $(`[data-id="${c.id}"]`, grid).focus({ preventScroll: true }); });
          li.append(choice); menu.append(li);
        });
        status.append(menu); open.setAttribute("aria-expanded", "true");
      });
      status.append(open);
      meta.append(make("span", "", `BL-${c.id} · ${c.who}`), status);
      card.append(art, make("p", "", c.text), meta);
      card.draggable = true;
      card.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", c.id); card.classList.add("drag"); });
      card.addEventListener("dragend", () => card.classList.remove("drag"));
      return card;
    }));
    column.addEventListener("dragover", (e) => { e.preventDefault(); column.classList.add("over"); });
    column.addEventListener("dragleave", (e) => { if (!column.contains(e.relatedTarget)) column.classList.remove("over"); });
    column.addEventListener("drop", (e) => {
      e.preventDefault();
      const id = Number(e.dataTransfer.getData("text/plain"));
      if (cards.some((c) => c.id === id)) move(id, col);
    });
    return column;
  }));
  paintBoard();
}
function paintBoard() {
  $$("[data-card]", grid).forEach((box) => paintShot(box, cards.find((c) => c.id === Number(box.dataset.card)), box.dataset.card));
}
function closeMenus() {
  $$(".status ul", grid).forEach((m) => { m.previousSibling.setAttribute("aria-expanded", "false"); m.remove(); });
}
document.addEventListener("click", closeMenus);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });
drawBoard();

/* ---------- team notes and client name ---------- */
$("#asClient").addEventListener("change", (e) => {
  $("#thread").classList.toggle("client", e.target.checked);
  $$("#thread .team").forEach((m) => m.setAttribute("aria-hidden", String(e.target.checked)));
});
$("#gName").addEventListener("input", (e) => {
  const name = e.target.value.trim() || "Priya";
  $("#gText").textContent = `${name} is ready to comment`;
  $("#gAv").textContent = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
});

/* ---------- early access ---------- */
const form = $("#request"), email = $("#email"), range = $("#projects");
const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const setError = (key, message) => {
  $("#e-" + key).textContent = message;
  if (key === "email") email.setAttribute("aria-invalid", String(!!message));
};
const checks = () => ({
  email: validEmail(email.value.trim()),
  role: !!$("input[name=role]:checked", form),
  today: !!$("input[name=today]:checked", form),
});
function update() {
  const ok = checks();
  email.closest(".field").classList.toggle("ok", ok.email);
  $("#progress").textContent = `${Object.values(ok).filter(Boolean).length} of 3`;
  $("#rAv").textContent = ok.email ? email.value.trim()[0].toUpperCase() : "?";
  Object.keys(ok).forEach((key) => { if (ok[key]) setError(key, ""); });
}
const ranges = ["1 to 2", "3 to 5", "6 to 20", "More than 20"];
range.addEventListener("input", () => {
  const label = ranges[range.value];
  $("#projOut").textContent = $("#projVal").value = label;
  range.setAttribute("aria-valuetext", label);
  range.style.setProperty("--fill", (range.value / 3) * 100 + "%");
});
form.addEventListener("input", update);

$("#heroForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("#heroEmail"), value = input.value.trim(), ok = validEmail(value);
  input.setAttribute("aria-invalid", String(!ok));
  $("#heroErr").textContent = ok ? "" : "Enter an email like name@agency.com";
  if (!ok) { input.focus(); return; }
  email.value = value; update();
  $("#access").scrollIntoView();
  $("input[name=role]", form).focus({ preventScroll: true });
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const ok = checks();
  setError("email", ok.email ? "" : "Enter an email like name@agency.com");
  setError("role", ok.role ? "" : "Choose the one closest to you");
  setError("today", ok.today ? "" : "Choose at least one");
  if (!ok.email) return email.focus();
  if (!ok.role) return $("input[name=role]", form).focus();
  if (!ok.today) return $("input[name=today]", form).focus();

  const button = $("button[type=submit]", form);
  $("#sendErr").textContent = "";
  if (SIGNUP_ENDPOINT) {
    button.disabled = true; button.textContent = "Sending";
    try {
      // URL-encoded with no custom headers, so Apps Script accepts it without a CORS preflight.
      const res = await fetch(SIGNUP_ENDPOINT, { method: "POST", body: new URLSearchParams(new FormData(form)), signal: AbortSignal.timeout(30000) });
      // A script error can still answer 200 with an HTML page, so require the explicit ok.
      if (!res.ok || (await res.json()).ok !== true) throw new Error("not saved");
    } catch {
      $("#sendErr").textContent = "That did not send. Check your connection and try again.";
      button.disabled = false; button.textContent = "Put me on the list";
      return;
    }
  } else {
    $("#sentTitle").textContent = "Preview: nothing saved";
    $("#sentText").textContent = "The form works. Connect a sign-up address before publishing.";
  }
  form.hidden = true; $("#sent").hidden = false; $("#sent").focus();
});
