// @ts-check
/**
 * The owner-fee page (execution plan A4): the signed-in owner's balance and the ZainCash button,
 * and nothing else. The app's owner pay button opens it (OWNER_PAYMENT_URL in apps/mobile/lib/links.ts).
 * It leads nowhere near the shop: no link, no name, no shelf (Google Play's payments rule), and the
 * gateway brings the owner back here, not to the shop (/pay/return?to=pay in the sign-in function).
 *
 * The same server and sign-in as the shop (docs/shop/): Google's button on CAPTAIN's Firebase address
 * (firebase/public/google, which goes back only to a page it knows), the token traded at Supabase
 * Auth as the app trades it, shop_state for the balance (or /pay/state, which asks ZainCash first,
 * when the owner comes back or a payment is still open), and /pay/start with only what is paid.
 * The server prices the balance; a return address is a hint the page never believes.
 *
 * Everything the server sends is put on the page as text, never as markup.
 */
import { BACKEND, CONTACT, GOOGLE_PAGE } from "../shop/config.js";
import * as L from "../shop/logic.js";
import * as P from "./logic.js";

const SESSION_KEY = "captain-pay-session";
const GOOGLE_KEY = "captain-pay-google";
const FN = `${BACKEND.url}/functions/v1/sign-in`;

/** @typedef {{ accessToken: string, refreshToken: string, expiresAt: number, phone: string, email: string }} Session */

const page = {
  /** @type {Session | null} */ session: null,
  /** @type {any} */ account: null,
  /** True or false as the server says; null when it could not be asked (the server then decides at /pay/start). */
  /** @type {boolean | null} */ payAvailable: null,
  payChecked: false,
  /** @type {string | null} */ accountTrouble: null,
  signin: { busy: false, error: "" },
  paying: { busy: false, error: "" },
  returned: L.returnedPayment(location.search),
  checking: false,
};

// ───────────────────────────── Elements, built as text ─────────────────────────────

/** @param {string} tag @param {Record<string, any>} [attrs] @param {...any} children */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

const SVG = "http://www.w3.org/2000/svg";

/** Line drawings from lucide (ISC licence), the set the app draws its icons from. */
const ICONS = {
  wallet: ["M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1", "M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"],
  check: ["M20 6 9 17l-5-5"],
  alert: ["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4", "M12 17h.01"],
  info: ["M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z", "M12 16v-4", "M12 8h.01"],
  loader: ["M21 12a9 9 0 1 1-6.219-8.56"],
  lock: ["M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z", "M7 11V7a5 5 0 0 1 10 0v4"],
  refresh: ["M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", "M8 16H3v5"],
  clock: ["M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z", "M12 6v6l4 2"],
};

/** @param {keyof typeof ICONS} name @param {string} [cls] */
function icon(name, cls = "icon") {
  const svg = document.createElementNS(SVG, "svg");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", class: cls, fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(key, value);
  for (const d of ICONS[name]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

/** Google's "G", drawn as Google's sign-in guidelines ask for a button of one's own. */
function googleMark() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 48 48");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  for (const [fill, d] of [
    ["#EA4335", "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"],
    ["#4285F4", "M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"],
    ["#FBBC05", "M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"],
    ["#34A853", "M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"],
  ]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("fill", fill);
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

/** @param {"warn"|"ok"|"wait"|"bad"} tone @param {keyof typeof ICONS} name @param {string} title @param {any} [text] */
function banner(tone, name, title, text) {
  return h("div", { class: `banner tone-${tone}`, role: tone === "bad" ? "alert" : "status" }, icon(name), h("p", {}, h("strong", {}, title), text ?? null));
}

// ───────────────────────────── Talking to the server ─────────────────────────────

class Trouble extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/** @param {Response} response */
async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * The sign-in function's routes. No apikey header: the function needs none, and the browser would
 * have to ask leave for it first (corsHeaders allows authorization and content-type only).
 * @param {string} path @param {{ method?: string, body?: any, token?: string }} [init]
 */
async function fn(path, init = {}) {
  /** @type {Record<string, string>} */
  const headers = {};
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  let response;
  try {
    response = await fetch(FN + path, { method: init.method ?? "POST", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), credentials: "omit", cache: "no-store" });
  } catch {
    throw new Trouble("OFFLINE");
  }
  return { status: response.status, ok: response.ok, data: await readJson(response) };
}

/** Supabase's own services: Auth and the database's entry points. @param {string} path @param {{ body?: any, token?: string }} [init] */
async function api(path, init = {}) {
  /** @type {Record<string, string>} */
  const headers = { apikey: BACKEND.key, "Content-Type": "application/json" };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  let response;
  try {
    response = await fetch(BACKEND.url + path, { method: "POST", headers, body: JSON.stringify(init.body ?? {}), credentials: "omit", cache: "no-store" });
  } catch {
    throw new Trouble("OFFLINE");
  }
  return { status: response.status, ok: response.ok, data: await readJson(response) };
}

/** A database refusal carries its rule as the message (raise exception 'TERMS_REQUIRED'). */
function refusal(result) {
  const message = result.data && typeof result.data.message === "string" ? result.data.message : "";
  if (/^[A-Z_]+$/.test(message)) return new Trouble(message);
  if (result.status === 401) return new Trouble("SESSION_EXPIRED");
  return new Trouble("SERVER_ERROR");
}

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed.accessToken === "string" && typeof parsed.refreshToken === "string") return parsed;
  } catch {
    /* A private window or blocked storage: the owner signs in again. */
  }
  return null;
}

/** @param {Session | null} next */
function saveSession(next) {
  page.session = next;
  try {
    if (next) sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* Kept in memory for this visit only. */
  }
}

/** @param {any} data @returns {Session} */
function toSession(data) {
  if (!data || typeof data.access_token !== "string" || typeof data.refresh_token !== "string") throw new Trouble("SERVER_ERROR");
  const phone = typeof data.user?.phone === "string" ? data.user.phone : "";
  const lifetime = typeof data.expires_in === "number" ? data.expires_in : 3600;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + lifetime * 1000,
    phone: !phone ? "" : phone.startsWith("+") ? phone : `+${phone}`,
    email: L.googleEmail(data.user),
  };
}

/** A token that will last the next call, renewed first when it is about to run out. */
async function token() {
  const current = page.session;
  if (!current) throw new Trouble("SESSION_EXPIRED");
  if (current.expiresAt - Date.now() > 60_000) return current.accessToken;
  const result = await api("/auth/v1/token?grant_type=refresh_token", { body: { refresh_token: current.refreshToken } });
  if (!result.ok) {
    if (result.status >= 500) throw new Trouble("SERVER_ERROR");
    saveSession(null);
    throw new Trouble("SESSION_EXPIRED");
  }
  saveSession(toSession(result.data));
  return /** @type {Session} */ (page.session).accessToken;
}

/** Whether ZainCash can be offered now; null when the server cannot be asked. */
async function payAvailable() {
  try {
    const result = await fn("/pay/available", { method: "GET" });
    if (result.ok) return result.data?.available === true;
    return result.status === 404 ? false : null;
  } catch {
    return null;
  }
}

/**
 * The account's balance and its payments. shop_state reads the books; /pay/state first asks ZainCash
 * about every attempt still open, so it is used when the owner comes back and while one is waiting.
 * @param {boolean} askGateway
 */
async function readAccount(askGateway) {
  if (askGateway) {
    const result = await fn("/pay/state", { method: "GET", token: await token() });
    if (result.status === 401) {
      saveSession(null);
      throw new Trouble("SESSION_EXPIRED");
    }
    if (!result.ok) throw new Trouble("SERVER_ERROR");
    if (!result.data || typeof result.data !== "object") throw new Trouble("NOT_SIGNED_IN");
    return result.data;
  }
  const result = await api("/rest/v1/rpc/shop_state", { token: await token() });
  if (!result.ok) throw refusal(result);
  if (!result.data || typeof result.data !== "object") throw new Trouble("NOT_SIGNED_IN");
  return result.data;
}

async function refreshAccount() {
  page.accountTrouble = null;
  try {
    let account = await readAccount(page.returned !== null);
    if (page.returned === null && P.waitingFee(account)) account = await readAccount(true);
    page.account = account;
  } catch (error) {
    const code = error instanceof Trouble ? error.code : "SERVER_ERROR";
    page.account = null;
    if (code === "SESSION_EXPIRED") {
      saveSession(null);
      page.signin.error = L.errorWords(code);
    } else page.accountTrouble = code;
  }
}

// ───────────────────────────── Signing in with Google ─────────────────────────────

/**
 * Goes to Google's page on CAPTAIN's Firebase address, which hands a token back only to a page it
 * knows (firebase/public/google/rules.js). Only the nonce's hash leaves this tab; the raw one waits here.
 */
async function goToGoogle() {
  page.signin.error = "";
  page.signin.busy = true;
  renderSignin();
  const nonce = await L.makeNonce();
  try {
    sessionStorage.setItem(GOOGLE_KEY, JSON.stringify({ raw: nonce.raw, search: location.search }));
  } catch {
    page.signin.busy = false;
    page.signin.error = L.errorWords("GOOGLE_RETRY");
    return renderSignin();
  }
  location.assign(L.googlePageAddress(GOOGLE_PAGE, nonce.hashed, location.origin + location.pathname));
}

/**
 * The token Google's page handed back in the fragment, with the raw nonce this tab kept for it.
 * The fragment leaves the address bar at once. Null when the page was not opened that way.
 * @returns {{ credential: string, raw: string } | null}
 */
function takeGoogleHandoff() {
  const credential = L.handedToken(location.hash);
  if (credential === null) return null;
  let kept = null;
  try {
    kept = JSON.parse(sessionStorage.getItem(GOOGLE_KEY) ?? "null");
    sessionStorage.removeItem(GOOGLE_KEY);
  } catch {
    kept = null;
  }
  const search = typeof kept?.search === "string" && kept.search.startsWith("?") ? kept.search : "";
  history.replaceState(null, "", location.pathname + search);
  page.returned = L.returnedPayment(search);
  return { credential, raw: typeof kept?.raw === "string" ? kept.raw : "" };
}

/**
 * Trades Google's token at Supabase Auth for a session, as the app does. A Google account with no
 * CAPTAIN account is told to sign up in the app, and the empty account Supabase Auth made for it is
 * forgotten at once (supabase/migrations/20261125100000_shop_forgets_unused_google.sql).
 * @param {{ credential: string, raw: string }} handed
 */
async function signInWithGoogle(handed) {
  page.signin.error = "";
  page.signin.busy = true;
  renderSignin();
  try {
    if (!handed.raw) throw new Trouble("GOOGLE_RETRY");
    const result = await api("/auth/v1/token?grant_type=id_token", { body: { provider: "google", id_token: handed.credential, nonce: handed.raw } });
    if (!result.ok) throw new Trouble(L.googleRefusal(result.status, result.data));
    const session = toSession(result.data);
    saveSession(session);
    await refreshAccount();
    if (page.accountTrouble === "NOT_SIGNED_IN") {
      await api("/rest/v1/rpc/forget_unused_google_account", { token: session.accessToken }).catch(() => null);
      saveSession(null);
      page.account = null;
      page.accountTrouble = null;
      page.signin.error = L.errorWords("GOOGLE_NO_ACCOUNT");
    }
  } catch (error) {
    page.signin.error = L.errorWords(error instanceof Trouble ? error.code : "SERVER_ERROR");
  }
  page.signin.busy = false;
}

async function signOut() {
  const current = page.session;
  saveSession(null);
  page.account = null;
  page.accountTrouble = null;
  render();
  // Ends the session on the server too; the page has already forgotten it either way.
  if (current) api("/auth/v1/logout", { token: current.accessToken }).catch(() => {});
}

// ───────────────────────────── Paying ─────────────────────────────

/** Opens ZainCash for the whole balance. The page sends only what is paid; the server prices it. */
async function pay() {
  page.paying = { busy: true, error: "" };
  renderBalance();
  try {
    const result = await fn("/pay/start", { body: { kind: P.FEE.kind, subject: P.FEE.subject, parent_consent: false }, token: await token() });
    if (result.status === 401) throw new Trouble("SESSION_EXPIRED");
    if (!result.ok) throw new Trouble("SERVER_ERROR");
    if (typeof result.data?.error === "string") throw new Trouble(result.data.error);
    const url = L.safePayUrl(result.data?.url);
    if (!url) throw new Trouble("BAD_PAY_URL");
    location.assign(url);
    return;
  } catch (error) {
    const code = error instanceof Trouble ? error.code : "SERVER_ERROR";
    page.paying = { busy: false, error: L.errorWords(code) };
    if (code === "SESSION_EXPIRED") {
      saveSession(null);
      page.account = null;
      page.signin.error = L.errorWords(code);
    } else if (code === "PAYMENT_UNAVAILABLE") page.payAvailable = false;
    else if (code === "NOTHING_DUE") await refreshAccount();
  }
  render();
}

async function checkAgain() {
  page.checking = true;
  renderReturned();
  renderBalance();
  try {
    page.account = await readAccount(true);
    page.accountTrouble = null;
  } catch (error) {
    page.accountTrouble = error instanceof Trouble ? error.code : "SERVER_ERROR";
  }
  page.checking = false;
  render();
}

// ───────────────────────────── The page ─────────────────────────────

function renderChip() {
  const slot = /** @type {HTMLElement} */ (document.querySelector("#account-chip"));
  slot.replaceChildren();
  if (!page.session) return;
  const name = page.account?.name ? String(page.account.name) : "";
  slot.append(h("div", { class: "chip" },
    h("span", { class: "who" }, name ? `${name} · ` : "", h("span", { class: "ltr" }, page.session.email || L.formatPhone(page.session.phone))),
    h("button", { type: "button", onclick: signOut }, "خروج")));
}

function renderBanner() {
  const box = /** @type {HTMLElement} */ (document.querySelector("#banner"));
  box.replaceChildren();
  if (page.session && page.accountTrouble) box.append(banner("bad", "alert", "تعذّر فتح رصيدك", L.errorWords(page.accountTrouble)));
}

function renderReturned() {
  const box = /** @type {HTMLElement} */ (document.querySelector("#returned"));
  box.replaceChildren();
  if (!page.returned) return;
  if (!page.session) {
    box.append(banner("wait", "info", "عدت من زين كاش", "ادخل بحسابك لنتحقق من عملية الدفع مع زين كاش."));
    return;
  }
  if (!page.account) return;
  const payment = P.feePayments(page.account).find((p) => p.id === page.returned) ?? null;
  const note = P.feeReturnNote(payment);
  const title = payment ? `رصيد رسوم الحجوزات · ${L.formatIQD(payment.amount_iqd)}` : "عملية غير معروفة";
  const again = note.tone === "wait"
    ? h("button", { class: "btn small", type: "button", onclick: checkAgain, disabled: page.checking }, page.checking ? icon("loader", "icon spin") : icon("refresh"), "تحقّق مرة أخرى")
    : null;
  box.append(h("div", { class: `banner tone-${note.tone}`, role: "status" }, icon(note.tone === "ok" ? "check" : note.tone === "wait" ? "clock" : "alert"),
    h("div", {}, h("p", {}, h("strong", {}, title), note.text, payment ? ` رقم العملية: ${L.paymentRef(payment.id)}.` : ""), again ? h("div", { class: "row" }, again) : null)));
}

function renderSignin() {
  const box = /** @type {HTMLElement} */ (document.querySelector("#signin"));
  box.hidden = page.session !== null;
  if (page.session) return;
  const busy = page.signin.busy;
  box.replaceChildren(
    h("h2", {}, icon("lock"), "ادخل لترى رصيدك وتدفعه"),
    h("p", { class: "sub" }, "ادخل بحساب Google نفسه الذي تدخل به تطبيق كابتن وتدير منه ملعبك."),
    h("button", { id: "google-button", class: "btn google", type: "button", onclick: goToGoogle, disabled: busy }, busy ? icon("loader", "icon spin") : googleMark(), "الدخول بحساب Google"),
    h("p", { class: "error", role: "alert" }, page.signin.error),
  );
}

function renderBalance() {
  const box = /** @type {HTMLElement} */ (document.querySelector("#balance"));
  box.hidden = !page.session || !page.account;
  box.replaceChildren();
  if (box.hidden) return;
  const due = P.dueOf(page.account);
  const waiting = P.waitingFee(page.account);
  box.append(
    h("h2", {}, icon("wallet"), "المستحق عليك"),
    h("p", { class: "due", id: "due" }, L.formatIQD(due)),
  );
  if (waiting && waiting.id !== page.returned) {
    box.append(h("div", { class: "banner tone-wait", role: "status" }, icon("clock"),
      h("div", {},
        h("p", {}, h("strong", {}, `دفعة بانتظار تأكيد زين كاش · ${L.formatIQD(waiting.amount_iqd)}`), `بدأتها في ${L.formatDate(waiting.created_at)}. إن أكملت الدفع فاضغط «تحقّق مرة أخرى»، وإن لم تكمله فاضغط «ادفع الرصيد عبر زين كاش» لتكمله على صفحة زين كاش نفسها. رقم العملية: ${L.paymentRef(waiting.id)}.`),
        h("div", { class: "row" }, h("button", { class: "btn small ghost", type: "button", onclick: checkAgain, disabled: page.checking }, page.checking ? icon("loader", "icon spin") : icon("refresh"), "تحقّق مرة أخرى")))));
  }
  if (due <= 0) {
    box.append(h("p", { class: "state ok" }, icon("check"), L.errorWords("NOTHING_DUE")));
    return;
  }
  if (page.payAvailable === false) {
    box.append(banner("warn", "info", "الدفع غير متاح الآن", "لا يمكن فتح الدفع عبر زين كاش في هذه اللحظة. حاول مرة أخرى لاحقاً."));
    return;
  }
  const busy = page.paying.busy;
  box.append(
    h("button", { id: "pay-button", class: "btn full pay-button", type: "button", onclick: pay, disabled: busy || !page.payChecked },
      busy ? icon("loader", "icon spin") : icon("wallet"), busy ? "نفتح صفحة زين كاش…" : "ادفع الرصيد عبر زين كاش"),
    h("p", { class: "error", role: "alert" }, page.paying.error),
    h("p", { class: "small-print" }, "تنتقل إلى صفحة زين كاش لتدفع من محفظتك، ثم تعود إلى هنا. يُدفع الرصيد كاملاً كما يحسبه خادم كابتن، ولا يُحسب مدفوعاً قبل أن يؤكد زين كاش الدفع. بالدفع توافق على ", h("a", { href: "../terms/#shop" }, "شروط الدفع والاسترداد"), "."),
  );
  if (!page.payChecked) box.append(h("p", { class: "hint" }, "نتحقق من توفر الدفع…"));
}

function render() {
  renderChip();
  renderBanner();
  renderReturned();
  renderSignin();
  renderBalance();
}

async function start() {
  const contact = document.querySelector("#contact");
  if (contact) {
    contact.setAttribute("href", `mailto:${CONTACT}`);
    contact.textContent = CONTACT;
  }
  const handed = takeGoogleHandoff();
  page.session = handed ? null : loadSession();
  if (handed) page.signin.busy = true;
  render();
  page.payAvailable = await payAvailable();
  page.payChecked = true;
  if (handed) await signInWithGoogle(handed);
  else if (page.session) await refreshAccount();
  render();
  // The hint stays in memory until the owner has signed in; a reload should not show the note again.
  if (page.returned && page.session) history.replaceState(null, "", location.pathname);
}

start();
