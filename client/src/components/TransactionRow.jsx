import { useSelector } from 'react-redux';
import MoneyText from './MoneyText.jsx';

export default function TransactionRow({ txn, onCategoryChange }) {
  const categories = useSelector((s) => s.data.categories);
  const cat = txn.categories || categories.find((c) => c.id === txn.category_id);

  return (
    <div className="txn-row">
      <div className="txn-row__main">
        <span className="txn-row__merchant">
          {txn.merchants?.display_name || txn.merchant_raw || 'Unknown'}
        </span>
        <span className="txn-row__meta">
          {txn.date}
          {txn.installment_total ? ` · ${txn.installment_current}/${txn.installment_total}` : ''}
          {txn.kind === 'transfer' ? ' · transfer' : ''}
        </span>
      </div>
      {onCategoryChange ? (
        <select
          className="txn-row__cat"
          style={{ borderColor: cat?.color }}
          value={txn.category_id || ''}
          onChange={(e) => onCategoryChange(txn.id, e.target.value)}
        >
          <option value="">Uncategorized</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      ) : (
        <span className="chip" style={{ borderColor: cat?.color }}>{cat?.name || '—'}</span>
      )}
      <MoneyText amount={txn.amount_base} currency={txn.currency} kind={txn.kind} showSign />
    </div>
  );
}
