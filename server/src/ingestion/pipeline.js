import { supabase } from '../db.js';
import { hashBase, filterNew } from './dedupe.js';
import { normalizeMerchant } from './normalize.js';
import { categorize, categoryIdByName } from './categorize.js';

const ISSUER_HINTS = [
  { re: /ישראכרט|isracard/i, hint: 'isracard' },
  { re: /מקס|max|ויזה/i, hint: 'max' },
  { re: /כאל|cal\b|כ\.א\.ל/i, hint: 'cal' },
  { re: /אמריקן|amex/i, hint: 'amex' },
];

// Transfers imported before their card account existed stay unlinked —
// re-resolve by description whenever accounts change or new data lands.
export async function relinkTransfers(userId) {
  const { data: unlinked, error } = await supabase
    .from('transactions')
    .select('id, merchant_raw')
    .eq('user_id', userId)
    .eq('kind', 'transfer')
    .is('counterparty_account_id', null);
  if (error) throw error;
  if (!unlinked?.length) return 0;

  const { data: cards } = await supabase
    .from('accounts')
    .select('id, name, institution')
    .eq('user_id', userId)
    .in('type', ['credit_card', 'payment_app']);
  if (!cards?.length) return 0;

  let linked = 0;
  for (const t of unlinked) {
    const issuer = ISSUER_HINTS.find((i) => i.re.test(t.merchant_raw || ''));
    if (!issuer) continue;
    const h = issuer.hint.toLowerCase();
    const card = cards.find((a) =>
      [a.name, a.institution].filter(Boolean).some((n) => n.toLowerCase().includes(h))
    );
    if (!card) continue;
    // eslint-disable-next-line no-await-in-loop
    await supabase.from('transactions').update({ counterparty_account_id: card.id }).eq('id', t.id);
    linked += 1;
  }
  return linked;
}

// Source-agnostic ingestion. Rows are NormalizedTransactions:
// { date, description, amount_original, amount_base, currency, kind,
//   installment_current?, installment_total?, category_name?, card_last4?,
//   recurring_hint?, notes? }
// Amounts stay SIGNED — refunds are negative expenses, not income.
export async function ingestTransactions({ userId, accountId, accountCurrency, rows, source }) {
  const hashed = rows
    .filter((r) => r.date && Number.isFinite(Number(r.amount_base ?? r.amount_original)))
    .map((r) => {
      const base = Number(r.amount_base ?? r.amount_original);
      const normalized = {
        ...r,
        amount_base: base,
        amount_original: Number(r.amount_original ?? base),
        currency: r.currency || accountCurrency || 'USD',
      };
      return { ...normalized, _baseHash: hashBase(accountId, normalized) };
    });

  const fresh = await filterNew(accountId, hashed);

  // Card-payment transfers carry a counterparty_hint (e.g. 'isracard') —
  // resolve it to the user's matching card account for reconciliation.
  let cardAccounts = null;
  const resolveCounterparty = async (hint) => {
    if (!cardAccounts) {
      const { data } = await supabase
        .from('accounts')
        .select('id, name, institution')
        .eq('user_id', userId)
        .in('type', ['credit_card', 'payment_app']);
      cardAccounts = data || [];
    }
    const h = String(hint).toLowerCase();
    return cardAccounts.find((a) =>
      [a.name, a.institution].filter(Boolean).some((n) => n.toLowerCase().includes(h))
    )?.id ?? null;
  };

  const prepared = [];
  for (const r of fresh) {
    // eslint-disable-next-line no-await-in-loop
    const merchant = await normalizeMerchant(r.description);
    // eslint-disable-next-line no-await-in-loop
    const category_id = r.category_name
      ? (await categoryIdByName(r.category_name))
        ?? await categorize({ userId, merchantId: merchant?.id, description: r.description })
      : await categorize({ userId, merchantId: merchant?.id, description: r.description });
    prepared.push({
      user_id: userId,
      account_id: accountId,
      date: r.date,
      amount_original: r.amount_original,
      currency: r.currency,
      amount_base: r.amount_base,
      kind: r.kind || 'expense',
      merchant_raw: r.description,
      merchant_id: merchant?.id ?? null,
      category_id,
      source,
      counterparty_account_id: r.counterparty_hint
        // eslint-disable-next-line no-await-in-loop
        ? await resolveCounterparty(r.counterparty_hint)
        : null,
      installment_current: r.installment_current ?? null,
      installment_total: r.installment_total ?? null,
      notes: r.notes ?? r.reference ? [r.notes, r.reference].filter(Boolean).join(' · ') : null,
      dedup_hash: r.dedup_hash,
    });
  }

  if (prepared.length) {
    const { data, error } = await supabase.from('transactions').insert(prepared).select('id');
    if (error) throw error;
    return { inserted: data.length, skipped: hashed.length - fresh.length };
  }
  return { inserted: 0, skipped: hashed.length };
}
