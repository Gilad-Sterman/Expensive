const fmt = (currency) => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: currency || 'USD',
});

export default function MoneyText({ amount, currency, kind, showSign }) {
  const n = Number(amount) || 0;
  const sign = showSign ? (kind === 'income' ? '+' : kind === 'expense' ? '−' : '') : '';
  const cls = kind === 'income' ? 'money money--income' : 'money';
  return <span className={cls}>{sign}{fmt(currency).format(Math.abs(n))}</span>;
}
