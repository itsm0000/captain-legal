// @ts-check
/**
 * متجر كابتن: what the page decides by itself, kept apart from the page so that it can be tested
 * (supabase/tests/shop-page.test.ts). Nothing here decides a price, an owner or a payment: the server
 * does (supabase/migrations/20261101070000_payments.sql and the two after it). This file only words
 * what the server answers, and hides what the server would refuse anyway, with the reason.
 *
 * docs/release/ROUND_2_12.md §4 and §13; shops by subscription: docs/release/FEES_ROUND_2026-12.md §2 and §2a.
 */

/** Iraqi mobile numbers, as the app and private.normalize_iraqi_mobile read them. */
/** @param {unknown} raw @returns {string | null} */
export function normalizePhone(raw) {
  const latin = String(raw ?? "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  let digits = latin.replace(/\D/g, "");
  if (digits.startsWith("00964")) digits = digits.slice(5);
  else if (digits.startsWith("964")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^7[3-9]\d{8}$/.test(digits)) return null;
  return `+964${digits}`;
}

/** Six digits, from Latin or Arabic-Indic numerals; null for anything else. */
/** @param {unknown} raw @returns {string | null} */
export function readCode(raw) {
  const latin = String(raw ?? "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s/g, "");
  return /^\d{6}$/.test(latin) ? latin : null;
}

/** "+9647701234567" → "0770 123 4567" */
/** @param {unknown} e164 */
export function formatPhone(e164) {
  const d = String(e164 ?? "").replace(/^\+964/, "");
  return d.length === 10 ? `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : String(e164 ?? "");
}

/** @param {number} value */
export function formatNumber(value) {
  const n = Math.round(Number.isFinite(value) ? value : 0);
  const sign = n < 0 ? "-" : "";
  return sign + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** The app's way of writing money: "3,000 د.ع". */
/** @param {number} value */
export const formatIQD = (value) => `${formatNumber(value)} د.ع`;

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/** A date as Baghdad reads it (UTC+3 all year since 2008): "1 نوفمبر 2026". */
/** @param {unknown} iso */
export function formatDate(iso) {
  const at = Date.parse(String(iso ?? ""));
  if (!Number.isFinite(at)) return "";
  const baghdad = new Date(at + 3 * 3600 * 1000);
  return `${baghdad.getUTCDate()} ${MONTHS[baghdad.getUTCMonth()]} ${baghdad.getUTCFullYear()}`;
}

/**
 * Every refusal the website can meet, in the words of the page. The first six are the server's
 * rules for selling (pay_quote, quote_cosmetic); the test reads the migrations and fails if the
 * server raises a code in those functions that is missing here.
 */
export const ERRORS = Object.freeze({
  PARENT_CONSENT_REQUIRED: "حسابك لمن هو دون 18 سنة، فيلزم أن يوافق وليّ أمرك على الشراء. ضع علامة الموافقة ثم حاول مرة أخرى.",
  MONTHLY_CAP: "هذا الشراء يتجاوز الحد الشهري لمن هو دون 18 سنة، وهو 25,000 دينار. يتجدد الحد في أول الشهر.",
  ALREADY_OWNED: "هذا موجود في حسابك من قبل، فلا داعي لشرائه مرة أخرى.",
  ITEM_NOT_FOR_SALE: "هذا غير معروض للبيع الآن.",
  NOTHING_DUE: "لا يوجد مبلغ مستحق على ملاعبك الآن.",
  PAYMENT_UNAVAILABLE: "الدفع غير متاح بعد. سيظهر هنا عند تفعيل الدفع عبر زين كاش.",
  NOT_SIGNED_IN: "لا يوجد حساب في كابتن بهذا الرقم. أنشئ حسابك في تطبيق كابتن أولاً، ثم عد إلى هنا.",
  GOOGLE_NO_ACCOUNT: "لا يوجد حساب في كابتن مربوط بحساب Google هذا. إن كنت تدخل التطبيق برقم هاتفك، فافتح التطبيق ثم «حسابي» ثم «اربط حساب Google»، وعد إلى هنا. وإن لم يكن عندك حساب، فأنشئه في تطبيق كابتن أولاً.",
  GOOGLE_REJECTED: "لم نتمكن من الدخول بحساب Google هذا. حاول مرة أخرى بعد قليل.",
  GOOGLE_UNAVAILABLE: "الدخول بحساب Google غير متاح الآن. حاول مرة أخرى لاحقاً.",
  GOOGLE_RETRY: "لم تكتمل محاولة الدخول بحساب Google. اضغط «الدخول بحساب Google» مرة أخرى من هذه الصفحة.",
  TERMS_REQUIRED: "افتح تطبيق كابتن ووافق على شروط الاستخدام الجديدة، ثم عد إلى هنا.",
  ACCOUNT_SUSPENDED: "حسابك موقوف لمخالفة شروط الاستخدام، فلا يمكن الشراء به الآن.",
  STORE_NOT_FOUND: "لا يوجد متجر باسم حسابك. افتح متجرك في تطبيق كابتن أولاً.",
  STORE_SUSPENDED: "متجرك موقوف مؤقتاً للمراجعة، فلا يمكن الاشتراك له الآن.",
  SESSION_EXPIRED: "انتهت جلستك. سجّل دخولك مرة أخرى.",
  OFFLINE: "الاتصال بالإنترنت مقطوع أو ضعيف. تحقق من الشبكة وحاول مرة أخرى.",
  SERVER_ERROR: "تعذّر الوصول إلى خادم كابتن الآن. حاول بعد قليل.",
  BAD_PAY_URL: "وصل عنوان دفع غير متوقع، فلم نفتحه. حاول مرة أخرى بعد قليل، وإن تكرر فراسلنا.",
});

/**
 * The WhatsApp code (the sign-in function's /otp routes) as a second way in. Off since Google
 * sign-in (25 November 2026): OTPIQ is in trial mode and sends no codes to players, so a form
 * that promises one would only mislead. Its code stays, and turning this on brings it back
 * under the Google button.
 */
export const WHATSAPP_SIGN_IN = false;

/**
 * Why Supabase Auth refused Google's token, as the app reads it (googleFailure in
 * apps/mobile/lib/server/api.ts): Google sign-in switched off for the project, or the token refused.
 * @param {number} status @param {any} data @returns {"SERVER_ERROR" | "GOOGLE_UNAVAILABLE" | "GOOGLE_REJECTED"}
 */
export function googleRefusal(status, data) {
  if (status >= 500) return "SERVER_ERROR";
  const code = typeof data?.error_code === "string" ? data.error_code : typeof data?.code === "string" ? data.code : "";
  const message = [data?.msg, data?.message, data?.error_description].filter((part) => typeof part === "string").join(" ");
  if (code === "provider_disabled" || /not enabled|disabled/i.test(message)) return "GOOGLE_UNAVAILABLE";
  return "GOOGLE_REJECTED";
}

/**
 * A fresh nonce and its SHA-256 in hex. Google writes the hash into the token it issues; Supabase
 * Auth hashes the raw one the page sends and refuses a token whose nonce does not match, so a
 * token taken from another page cannot be replayed here.
 * @returns {Promise<{ raw: string, hashed: string }>}
 */
export async function makeNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed: await sha256Hex(raw) };
}

/** @param {string} text */
export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Google's page on CAPTAIN's Firebase address, asked for a token bound to this nonce hash and told
 * where to come back (it goes back only to a shop it knows: firebase/public/google/rules.js).
 * @param {string} googlePage @param {string} hashedNonce @param {string} back
 */
export function googlePageAddress(googlePage, hashedNonce, back) {
  const url = new URL(googlePage);
  url.search = new URLSearchParams({ n: hashedNonce, back }).toString();
  return url.toString();
}

/** The token Google's page handed back in the fragment (#google=…), or null. @param {unknown} hash */
export function handedToken(hash) {
  const text = String(hash ?? "");
  if (!text.startsWith("#google=")) return null;
  let token = "";
  try {
    token = decodeURIComponent(text.slice("#google=".length));
  } catch {
    return null;
  }
  return /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) ? token : null;
}

/** The Google account's address on a session from Supabase Auth, or "" when it has none. @param {any} user */
export function googleEmail(user) {
  const identities = Array.isArray(user?.identities) ? user.identities : [];
  const google = identities.find((/** @type {any} */ i) => i?.provider === "google");
  if (!google) return "";
  const email = google.identity_data?.email ?? user?.email;
  return typeof email === "string" ? email : "";
}

/** @param {string} code @returns {string} */
export const errorWords = (code) => ERRORS[/** @type {keyof typeof ERRORS} */ (code)] ?? ERRORS.SERVER_ERROR;

/** What /otp/start and /otp/verify answer, other than success. */
export const OTP_WORDS = Object.freeze({
  invalid_number: "اكتب رقم هاتف عراقي صحيح، مثل 0770 123 4567.",
  limit: "طلبت رموزاً كثيرة على هذا الرقم. حاول مرة أخرى لاحقاً.",
  barred: "لا يمكن الدخول بهذا الرقم. تواصل مع فريق كابتن.",
  unavailable: "تعذّر إرسال الرمز الآن. حاول بعد قليل.",
  wrong: "الرمز غير صحيح. تأكد منه وحاول مرة أخرى.",
  expired: "انتهت صلاحية الرمز. اطلب رمزاً جديداً.",
  bad_code: "اكتب الرمز المكوّن من 6 أرقام كما وصلك.",
});

/** @param {unknown} status @returns {string} */
export const otpWords = (status) => OTP_WORDS[/** @type {keyof typeof OTP_WORDS} */ (status)] ?? OTP_WORDS.unavailable;

/** Seconds as the countdown before another code: "0:45". */
/** @param {number} seconds */
export const countdown = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/**
 * The groups of the players' shelf, in order. Premium emblems are left out until job 031 gives
 * them art (ROUND_2_12.md §12): the app cannot show them yet, so the page does not sell them.
 */
export const GROUPS = Object.freeze([
  { kind: "set", title: "أطقم البطاقة", note: "بطاقة لاعب متحركة كاملة: إطار ومشهد وحركة خاصة بكل طقم، باسمك ورقمك." },
  { kind: "crest_effect", title: "تأثيرات الشعار", note: "تتحرك حول شعار فريقك أينما ظهر." },
  { kind: "title_effect", title: "تأثيرات اللقب", note: "تتحرك حول لقبك على بطاقة اللاعب." },
  { kind: "title_font", title: "خطوط اللقب", note: "يُكتب بها لقبك على بطاقتك." },
  { kind: "crest_shape", title: "أشكال الشعار", note: "شكل جديد لشعار فريقك." },
]);

/**
 * Each item's film and picture in media/, drawn by the app's own code (scripts/shop-media.mjs).
 * null for anything that has none, which the page draws as before.
 * @param {{ group: string, key: string }} entry @returns {{ video: string | null, poster: string } | null}
 */
export function mediaOf(entry) {
  const key = String(entry.key ?? "").replace(/[^a-z0-9-]/g, "");
  if (!key) return null;
  if (entry.group === "set") return { video: `media/sets/${key}.mp4`, poster: `media/sets/${key}.webp` };
  if (entry.group === "crest_effect" && EFFECT_KEYS.includes(key)) return { video: `media/effects/crest-${key}.mp4`, poster: `media/effects/crest-${key}.webp` };
  if (entry.group === "title_effect" && EFFECT_KEYS.includes(key)) return { video: `media/effects/title-${key}.mp4`, poster: `media/effects/title-${key}.webp` };
  if (entry.group === "title_font" && FONT_KEYS.includes(key)) return { video: null, poster: `media/fonts/${key}.webp` };
  if (entry.group === "crest_shape" && SHAPE_KEYS.includes(key)) return { video: null, poster: `media/shapes/${key}.webp` };
  return null;
}
const EFFECT_KEYS = ["fire", "lightning", "poison", "ice"];
const FONT_KEYS = ["lalezar", "rakkas", "reem-kufi", "aref-ruqaa"];
const SHAPE_KEYS = ["kite", "notched", "ticket", "star"];

export const HIDDEN_KINDS = Object.freeze(["crest_emblem"]);

const TIERS = { common: "عادي", rare: "نادر", epic: "ملحمي", legendary: "أسطوري" };
/** @param {unknown} tier @returns {string} */
export const tierWords = (tier) => TIERS[/** @type {keyof typeof TIERS} */ (tier)] ?? "";

/** What a minor may still spend this month; Infinity for an adult. */
/** @param {any} state @returns {number} */
export function monthRoom(state) {
  if (!state || state.minor !== true) return Infinity;
  const cap = Number(state.month_cap) || 0;
  const spent = Number(state.month_spent) || 0;
  return Math.max(0, cap - spent);
}

/**
 * The players' shelf: the catalogue's paid items and sets, grouped, each with what stops it for
 * this account (null when it can be bought). Signed out, nothing is owned and nothing is capped.
 */
/**
 * `trying` is the catalogue's own list of sets (cosmetic_sets, readable by anyone): a set still in
 * preview is free in the app for everyone while it is tried, so it shows here with its price and
 * TRYING instead of a button, and is sold from the day it turns paid.
 * @param {any} catalogue @param {any} state @param {any[]} [trying]
 */
export function shelf(catalogue, state, trying = []) {
  const owned = new Set([...(state?.items ?? []), ...(state?.sets ?? [])]);
  const room = monthRoom(state);
  /** @type {{ group: string, kind: string, subject: string, key: string, name: string, tier: unknown, price: number, trying?: boolean }[]} */
  const entries = [];
  for (const item of Array.isArray(catalogue?.items) ? catalogue.items : []) {
    if (!item || typeof item.id !== "string" || HIDDEN_KINDS.includes(item.kind)) continue;
    entries.push({ group: item.kind, kind: "item", subject: item.id, key: item.key ?? "", name: String(item.name ?? ""), tier: item.tier, price: Number(item.price_iqd) });
  }
  for (const set of Array.isArray(catalogue?.sets) ? catalogue.sets : []) {
    if (!set || typeof set.id !== "string") continue;
    entries.push({ group: "set", kind: "set", subject: set.id, key: set.id, name: String(set.name ?? ""), tier: set.tier, price: Number(set.price_iqd) });
  }
  const sold = new Set(entries.map((e) => e.subject));
  for (const set of Array.isArray(trying) ? trying : []) {
    if (!set || typeof set.id !== "string" || set.status !== "preview" || sold.has(set.id)) continue;
    entries.push({ group: "set", kind: "set", subject: set.id, key: set.id, name: String(set.name ?? ""), tier: set.tier, price: Number(set.price_iqd), trying: true });
  }
  return GROUPS.map((group) => ({
    ...group,
    entries: entries
      .filter((e) => e.group === group.kind && Number.isFinite(e.price) && e.price > 0)
      .map((e) => ({ ...e, owned: owned.has(e.subject), stop: owned.has(e.subject) ? "ALREADY_OWNED" : e.trying ? "TRYING" : e.price > room ? "MONTHLY_CAP" : null })),
  })).filter((group) => group.entries.length > 0);
}

/**
 * A store plan's name: "50 منتجاً". The plans are no longer sold (docs/release/FEES_ROUND_2026-12.md §2);
 * this names the ones already paid for on an account's list.
 */
/** @param {number} items */
export const planWords = (items) => (items === 10 ? "10 منتجات" : `${formatNumber(items)} منتجاً`);

/**
 * A number with its noun as Arabic counts it: one and two by the noun's own forms, 3 to 10 the
 * plural, 11 to 99 the singular in its counting form, and round hundreds the plain singular.
 * @param {number} n @param {{ one: string, two: string, few: string, many: string, round: string }} noun
 */
function counted(n, noun) {
  if (n === 1) return noun.one;
  if (n === 2) return noun.two;
  const tail = n % 100;
  return `${formatNumber(n)} ${tail >= 3 && tail <= 10 ? noun.few : tail >= 11 ? noun.many : noun.round}`;
}

/** A length of time: "30 يوماً", "7 أيام". @param {number} days */
export const daysWords = (days) => counted(days, { one: "يوم واحد", two: "يومين", few: "أيام", many: "يوماً", round: "يوم" });

/** An amount inside a sentence, as the terms write it: "10,000 دينار", "750 ديناراً". @param {number} amount */
export const dinarsWords = (amount) => counted(amount, { one: "دينار واحد", two: "ديناران", few: "دنانير", many: "ديناراً", round: "دينار" });

/** The customers a shop gets for free, after «أول»: "أول 10 زبائن". @param {number} count */
export const firstCustomersWords = (count) => `أول ${counted(count, { one: "زبون", two: "زبونين", few: "زبائن", many: "زبوناً", round: "زبون" })}`;

/** A whole number the server sent, or null for anything else. @param {unknown} value @param {number} least */
function whole(value, least) {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isInteger(n) && n >= least ? n : null;
}

/**
 * @typedef {{ price: number, days: number, freeContacts: number }} Subscription
 * The one thing a shop buys: `days` of being shown for `price`, after its first `freeContacts` customers.
 */

/**
 * The shop subscription as the catalogue offers it (shop_catalogue, 20261212020000_shops_by_subscription.sql),
 * or null when the server does not sell it. A server of before that migration answers the old plans
 * and a featuring price instead: the page offers neither, because the server about to replace it
 * refuses both, so against it the shops' section shows nothing at all.
 * @param {any} catalogue @returns {Subscription | null}
 */
export function subscription(catalogue) {
  const offer = catalogue?.store_subscription;
  if (!offer || typeof offer !== "object") return null;
  const price = whole(offer.price_iqd, 1);
  const days = whole(offer.days, 1);
  const freeContacts = whole(offer.free_contacts, 0);
  if (price === null || days === null || freeContacts === null) return null;
  return { price, days, freeContacts };
}

/** The subscription's name on the payment sheet and on the account's list: "اشتراك المتجر لمدة 30 يوماً". @param {number} days */
export const subscriptionName = (days) => `اشتراك المتجر لمدة ${daysWords(days)}`;

/** The price as the offer shows it: "10,000 د.ع لـ 30 يوماً". @param {Subscription} offer */
export const subscriptionPrice = (offer) => `${formatIQD(offer.price)} لـ ${daysWords(offer.days)}`;

/**
 * How shops pay, in two sentences, from the catalogue's own numbers.
 * @param {Subscription} offer @returns {string}
 */
export function subscriptionWords(offer) {
  const fee = `${offer.days === 30 ? "اشتراك شهري" : `اشتراك كل ${daysWords(offer.days)}`} قدره ${dinarsWords(offer.price)} يُدفع بزين كاش`;
  const gift = "والشهر المدفوع الذي لا يتواصل معك فيه أي زبون يليه شهر مجاني";
  if (offer.freeContacts === 0) return `تسجيل المتجر مجاني وعدد المنتجات غير محدود. يبقى متجرك ظاهراً للاعبين ب${fee}، ${gift}.`;
  return `تسجيل المتجر مجاني وعدد المنتجات غير محدود، ويبقى متجرك ظاهراً مجاناً حتى يتواصل معك عبر كابتن ${firstCustomersWords(offer.freeContacts)}. بعدها ${fee}، ${gift}.`;
}

/** @param {unknown} value */
const tally = (value) => formatNumber(Math.max(0, Number(value) || 0));

/**
 * @typedef {{
 *   state: "free" | "paid" | "gift" | "grace" | "hidden" | "suspended",
 *   tone: "ok" | "warn" | "bad",
 *   title: string,
 *   line: string,
 *   facts: [string, string][],
 *   note: string | null,
 *   verb: string,
 *   current: boolean,
 *   stop: string | null,
 * }} Standing
 */

/**
 * Where a shop stands, as its merchant reads it: the proof (views, customers who contacted it, free
 * customers left), the state with its date, and what the button says. The server decides the state
 * (store_plan_of → private.store_standing); null for a state this page does not know, so that it
 * never words a guess.
 * @param {any} store @param {Subscription} offer @returns {Standing | null}
 */
export function storeStanding(store, offer) {
  if (!store || typeof store !== "object") return null;
  const freeTotal = whole(store.free_contacts, 0) ?? offer.freeContacts;
  const freeLeft = Math.min(freeTotal, whole(store.free_left, 0) ?? 0);
  /** @type {[string, string][]} */
  const facts = [
    ["مشاهدات هذا الشهر", tally(store.views_month)],
    ["مجموع المشاهدات", tally(store.views)],
    ["زبائن تواصلوا معك هذا الشهر", tally(store.contacts_month)],
    ["مجموع من تواصل معك", tally(store.contacts)],
  ];
  if (freeTotal > 0) facts.push(["الزبائن المجانيون الباقون", `${formatNumber(freeLeft)} من ${formatNumber(freeTotal)}`]);
  const base = { facts, note: null, verb: "اشترك الآن", current: false, stop: null };
  switch (store.state) {
    case "free":
      return {
        ...base, state: "free", tone: "ok", title: "متجرك ظاهر للاعبين مجاناً",
        line: freeTotal > 0 ? `${firstCustomersWords(freeTotal)} مجاناً: بقي لك ${formatNumber(freeLeft)}.` : "",
        note: "لا تحتاج إلى الاشتراك الآن، فمتجرك ظاهر مجاناً. إن اشتركت يبدأ الشهر من يوم الدفع.",
      };
    case "paid": {
      const until = formatDate(store.paid_until);
      return {
        ...base, state: "paid", tone: "ok", title: "متجرك ظاهر للاعبين",
        line: until ? `ينتهي اشتراكك في ${until}.` : "اشتراكك سارٍ.",
        note: `الشراء يضيف ${daysWords(offer.days)} بعد نهاية اشتراكك.`, verb: "مدّد اشتراكك", current: true,
      };
    }
    case "gift": {
      const until = formatDate(store.gift_until);
      return {
        ...base, state: "gift", tone: "ok", title: "متجرك ظاهر للاعبين في شهر مجاني",
        line: `انتهى شهرك المدفوع ولم يتواصل معك أي زبون عبر كابتن، فهذا الشهر مجاني${until ? ` حتى ${until}` : ""}.`,
        note: "إن اشتركت الآن يبدأ اشتراكك بعد نهاية الشهر المجاني.",
      };
    }
    case "grace": {
      const until = formatDate(store.hide_at);
      return {
        ...base, state: "grace", tone: "warn", title: until ? `اشترك قبل ${until}` : "اشترك ليبقى متجرك ظاهراً",
        line: "لا يوجد اشتراك سارٍ لمتجرك. إن لم تشترك يُخفى المتجر ومنتجاته عن اللاعبين، ولا يُحذف شيء، ويعود فور الدفع.",
      };
    }
    case "hidden": {
      const since = formatDate(store.hide_at);
      return {
        ...base, state: "hidden", tone: "warn", title: "متجرك مخفي عن اللاعبين الآن",
        line: `${since ? `أُخفي في ${since} لأنه بلا اشتراك سارٍ. ` : ""}لم يُحذف منه شيء، ويعود ظاهراً فور تأكيد الدفع.`,
      };
    }
    case "suspended":
      return { ...base, state: "suspended", tone: "bad", title: "متجرك موقوف مؤقتاً للمراجعة", line: "لا يمكن الاشتراك له الآن.", stop: "STORE_SUSPENDED" };
    default:
      return null;
  }
}

/**
 * What there is to say to a shop's owner, or null when there is nothing: the server does not sell
 * the subscription (see `subscription`), or the signed-in account has no shop to subscribe for (the
 * server would answer STORE_NOT_FOUND). The payment page (docs/pay/) shows all of it to the merchant
 * and sells the month; the shop page shows only `words` and the way to that page, also to a visitor
 * who has not signed in. The payment page's own files never spell a shop's name for it (its guard
 * in scripts/legal-site.mjs reads them for متجر كابتن): every word about the merchant's shop is here.
 * @param {any} catalogue @param {any} account @param {boolean} signedIn
 * @returns {{ offer: Subscription, title: string, words: string, name: string, price: string, standing: Standing | null } | null}
 */
export function storeSection(catalogue, account, signedIn) {
  const offer = subscription(catalogue);
  if (!offer) return null;
  const store = signedIn ? account?.store ?? null : null;
  if (signedIn && !store) return null;
  return { offer, title: "اشتراك المتجر", words: subscriptionWords(offer), name: subscriptionName(offer.days), price: subscriptionPrice(offer), standing: store ? storeStanding(store, offer) : null };
}

/**
 * What a merchant who came back from ZainCash reads about the month he paid for, from the server's
 * own list and the shop as it stands after the payment: shown again, with the day the subscription
 * now ends. Anything but a paid month reads as any other attempt does.
 * @param {any} payment @param {any} store @returns {{ tone: "ok" | "wait" | "warn", text: string }}
 */
export function subscriptionReturnNote(payment, store) {
  if (!payment || payment.kind !== "store_subscription" || payment.status !== "paid") return returnNote(payment);
  const until = formatDate(store?.paid_until);
  const done = store?.visible === true ? "تم الدفع، ومتجرك ظاهر للاعبين." : "تم الدفع، وسُجّل اشتراك متجرك.";
  return { tone: "ok", text: until ? `${done} ينتهي اشتراكك في ${until}.` : done };
}

/** The words of an attempt's state on the account's list. */
const STATUS = {
  created: "بانتظار الدفع",
  pending: "بانتظار تأكيد زين كاش",
  paid: "تم الدفع",
  failed: "لم يكتمل",
  expired: "انتهت مهلته",
  refunded: "أُعيد المبلغ",
};
/** @param {unknown} status @returns {string} */
export const statusWords = (status) => STATUS[/** @type {keyof typeof STATUS} */ (status)] ?? "";

/**
 * What an attempt was for, in words, from the catalogue the page already has. Plans and featuring
 * are no longer sold, and an account that paid for one before still reads its name on its list.
 */
/** @param {any} payment @param {any} catalogue @returns {string} */
export function paymentSubject(payment, catalogue) {
  if (!payment) return "";
  if (payment.kind === "venue_balance") return "رصيد رسوم الحجوزات";
  if (payment.kind === "store_subscription") return subscriptionName(subscription(catalogue)?.days ?? 30);
  if (payment.kind === "store_feature") return "تمييز المتجر لمدة 30 يوماً";
  if (payment.kind === "store_plan") {
    const plan = (Array.isArray(catalogue?.plans) ? catalogue.plans : []).find((/** @type {any} */ p) => p && p.id === payment.subject);
    return plan ? `باقة ${planWords(Number(plan.items))} لمدة 30 يوماً` : "باقة المتجر";
  }
  const list = payment.kind === "set" ? catalogue?.sets : catalogue?.items;
  const found = (list ?? []).find((/** @type {any} */ x) => x && x.id === payment.subject);
  return found ? String(found.name) : payment.kind === "set" ? "طقم" : "عنصر مميز";
}

/** What the page tells a buyer who came back from the gateway, read from the server's own list. */
/** @param {any} payment @returns {{ tone: "ok" | "wait" | "warn", text: string }} */
export function returnNote(payment) {
  if (!payment) return { tone: "warn", text: "لم نجد هذه العملية في حسابك. إن كنت دفعت وأنت داخل بحساب آخر، فاخرج وادخل به." };
  if (payment.status === "paid") return { tone: "ok", text: "تم الدفع، وأصبح ما اشتريته في حسابك. افتح تطبيق كابتن لتجده." };
  if (payment.status === "pending" || payment.status === "created")
    return { tone: "wait", text: "لم يؤكد زين كاش الدفع بعد. إن كنت أكملت الدفع فانتظر قليلاً ثم اضغط «تحقّق مرة أخرى»." };
  if (payment.status === "refunded") return { tone: "warn", text: "أُعيد مبلغ هذه العملية إليك." };
  return { tone: "warn", text: "لم يكتمل الدفع. إن خُصم منك مبلغ فراسلنا مع رقم العملية، ونعيده إليك." };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The attempt the gateway's way back names, if it is well-formed. Only a hint for what to show. */
/** @param {unknown} search */
export function returnedPayment(search) {
  const id = new URLSearchParams(String(search ?? "")).get("payment");
  return id && UUID.test(id) ? id.toLowerCase() : null;
}

/** Whether the page was opened from the owner's dashboard in the app. */
/** @param {unknown} search */
export const openedForVenue = (search) => new URLSearchParams(String(search ?? "")).get("pay") === "venue_balance";

/** The short reference shown on the list and asked for in a refund request: the first eight characters. */
/** @param {unknown} id */
export const paymentRef = (id) => String(id ?? "").slice(0, 8).toUpperCase();

/** Only an https address is opened as the gateway's page; anything else is refused. */
/** @param {unknown} url @returns {string | null} */
export function safePayUrl(url) {
  try {
    const parsed = new URL(String(url));
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
