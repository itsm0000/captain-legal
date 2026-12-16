// @ts-check
/**
 * The payment page (docs/pay/, execution plan A4 and docs/release/FEES_ROUND_2026-12.md §2): what it
 * decides by itself, kept apart so that it can be tested (supabase/tests/pay-page.test.ts). Nothing
 * here decides an amount or a payment: the server prices both (private.pay_quote) and only ZainCash's
 * answer to the server's own question makes a payment paid. Everything else (sign-in, money, dates,
 * refusals, and every word about a merchant's subscription) is the shop's tested logic
 * (docs/shop/logic.js), so both pages word the same thing the same way.
 *
 * Why a page of its own: the app may open a payment page for what a business owes (a fee on a
 * physical service), but the page it opens must lead nowhere near the shop's digital goods, nor to
 * a listing's subscription (Google Play's payments rule, read again on 15 December 2026:
 * docs/release/SHOP_FEE_OUT_OF_APP.md). So the plain address, the one the app opens, shows what the
 * account's pitches owe and nothing else. The listing's subscription needs LISTING_SEARCH, which
 * only the website and an e-mail to the merchant carry, never the app.
 */
import * as L from "../shop/logic.js";

/** An owner's whole balance, as the server prices it. */
export const FEE = Object.freeze({ kind: "venue_balance", subject: "balance" });

/** A merchant's month, as the server prices it (20261212020000_shops_by_subscription.sql). */
export const SUBSCRIPTION = Object.freeze({ kind: "store_subscription", subject: "month" });

/** What the address ends with when the page is opened for a listing's subscription. */
export const LISTING_SEARCH = "?for=listing";

/** Whether the address asks for the listing's subscription. @param {unknown} search */
export const openedForListing = (search) => new URLSearchParams(String(search ?? "")).get("for") === "listing";

/** The two things this page pays, and the only two kinds of payment it ever shows. */
const KINDS = [FEE.kind, SUBSCRIPTION.kind];

/** The account's payments of one kind, newest first as the server lists them. @param {any} account @param {string} kind @returns {any[]} */
export function paymentsOf(account, kind) {
  const list = Array.isArray(account?.payments) ? account.payments : [];
  return list.filter((/** @type {any} */ p) => p && p.kind === kind);
}

/** The account's own fee payments. @param {any} account @returns {any[]} */
export const feePayments = (account) => paymentsOf(account, FEE.kind);

/** A payment of one kind still waiting on ZainCash, or null. @param {any} account @param {string} kind */
export function waitingOf(account, kind) {
  return paymentsOf(account, kind).find((p) => p.status === "created" || p.status === "pending") ?? null;
}

/** A fee payment still waiting on ZainCash, or null. @param {any} account */
export const waitingFee = (account) => waitingOf(account, FEE.kind);

/** Whether anything this page pays is still waiting on ZainCash, so the server is asked to ask it. @param {any} account */
export const anyWaiting = (account) => KINDS.some((kind) => waitingOf(account, kind) !== null);

/**
 * The attempt the way back names, if it is one this page pays. A player's purchase is never found
 * here, whatever the address says.
 * @param {any} account @param {string | null} id
 */
export function returnedPayment(account, id) {
  if (!id) return null;
  return KINDS.flatMap((kind) => paymentsOf(account, kind)).find((p) => p.id === id) ?? null;
}

/** What is owed now, in whole dinars; never negative. @param {any} account */
export function dueOf(account) {
  const due = Math.round(Number(account?.venue_due));
  return Number.isFinite(due) && due > 0 ? due : 0;
}

/**
 * What the page shows a signed-in account. The merchant's part needs a shop and a server that
 * sells the subscription (L.storeSection); without it the page is the owner's balance alone, as it
 * was. With it, the balance stays for an account that owes a fee or has ever paid one, and leaves
 * for an account with a shop and no sign of a pitch, which would otherwise read "nothing due on
 * your pitches" about pitches it does not have. Not opened for the listing, it is the balance alone,
 * whoever signs in.
 * @param {any} catalogue @param {any} account @param {boolean} listing
 * @returns {{ balance: boolean, store: ReturnType<typeof L.storeSection> }}
 */
export function sections(catalogue, account, listing) {
  if (!account || typeof account !== "object") return { balance: false, store: null };
  if (!listing) return { balance: true, store: null };
  const store = L.storeSection(catalogue, account, true);
  const owner = dueOf(account) > 0 || feePayments(account).length > 0;
  return { balance: owner || store === null, store };
}

/**
 * What the page tells an owner who came back from ZainCash, from the server's own list. An attempt
 * that is not a fee of this account reads "not found", whatever the address says.
 * @param {any} payment @returns {{ tone: "ok" | "wait" | "warn", text: string }}
 */
export function feeReturnNote(payment) {
  if (!payment || payment.kind !== FEE.kind) return { tone: "warn", text: "لم نجد عملية الدفع هذه في حسابك. إن كنت دفعت وأنت داخل بحساب آخر، فاخرج وادخل به." };
  if (payment.status === "paid") return { tone: "ok", text: "تم الدفع، وسُدّد رصيد ملاعبك. يظهر السداد في لوحة ملعبك في تطبيق كابتن." };
  if (payment.status === "pending" || payment.status === "created")
    return { tone: "wait", text: "لم يؤكد زين كاش الدفع بعد. إن كنت أكملت الدفع فانتظر قليلاً ثم اضغط «تحقّق مرة أخرى»." };
  if (payment.status === "refunded") return { tone: "warn", text: "أُعيد مبلغ هذه العملية إليك." };
  return { tone: "warn", text: "لم يكتمل الدفع. إن خُصم منك مبلغ فراسلنا مع رقم العملية، ونعيده إليك." };
}

/**
 * What the page tells whoever came back from ZainCash: a fee as above, a merchant's month in the
 * shop logic's words (shown again, with the day the subscription now ends), anything else "not found".
 * @param {any} payment @param {any} account @returns {{ tone: "ok" | "wait" | "warn", text: string }}
 */
export function returnNote(payment, account) {
  if (payment && payment.kind === SUBSCRIPTION.kind) return L.subscriptionReturnNote(payment, account?.store ?? null);
  return feeReturnNote(payment);
}
