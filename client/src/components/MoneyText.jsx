import { useBaseCurrency } from '../hooks/useBaseCurrency.js';

const fmt = (currency) => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: currency || 'USD',
});

// amount_base is always the user's base currency — foreign purchases show the
// original amount separately (see TransactionRow).
export default function MoneyText({ amount, currency, kind, showSign }) {
  const base = useBaseCurrency();
  const n = Number(amount) || 0;
  // Negative expense = refund → money back, shown like income.
  const positive = kind === 'income' || n < 0;
  const sign = !showSign ? '' : positive ? '+' : kind === 'expense' ? '−' : '';
  const cls = positive ? 'money money--income' : 'money';
  return <span className={cls}>{sign}{fmt(currency || base).format(Math.abs(n))}</span>;
}
