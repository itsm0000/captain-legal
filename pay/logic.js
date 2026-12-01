// @ts-check
/**
 * The owner-fee page (docs/pay/, execution plan A4): what it decides by itself, kept apart so that it
 * can be tested (supabase/tests/pay-page.test.ts). Nothing here decides an amount or a payment: the
 * server prices the balance (private.pay_quote) and only ZainCash's answer to the server's own
 * question makes a payment paid. Everything else (sign-in, money, dates, refusals) is the shop's
 * tested logic (docs/shop/logic.js), so both pages word the same thing the same way.
 *
 * Why a page of its own: the app's owner pay button may open a payment page for a fee on a physical
 * service, but the page it opens must lead nowhere near the shop's digital goods (Google Play's
 * payments rule). This page shows the balance and the ZainCash button, and nothing else.
 */

/** The one thing this page pays: the owner's whole balance, as the server prices it. */
export const FEE = Object.freeze({ kind: "venue_balance", subject: "balance" });

/** The account's own fee payments, newest first as the server lists them. @param {any} account @returns {any[]} */
export function feePayments(account) {
  const list = Array.isArray(account?.payments) ? account.payments : [];
  return list.filter((/** @type {any} */ p) => p && p.kind === FEE.kind);
}

/** A fee payment still waiting on ZainCash, or null. @param {any} account */
export function waitingFee(account) {
  return feePayments(account).find((p) => p.status === "created" || p.status === "pending") ?? null;
}

/** What is owed now, in whole dinars; never negative. @param {any} account */
export function dueOf(account) {
  const due = Math.round(Number(account?.venue_due));
  return Number.isFinite(due) && due > 0 ? due : 0;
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
