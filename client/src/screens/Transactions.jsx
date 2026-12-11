import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchTransactions, updateTxnCategory } from '../store/dataSlice.js';
import TransactionRow from '../components/TransactionRow.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function Transactions() {
  const dispatch = useDispatch();
  const { transactions, accounts } = useSelector((s) => s.data);
  const [filters, setFilters] = useState({ q: '', account_id: '', kind: '' });

  useEffect(() => {
    dispatch(fetchTransactions({ ...filters, limit: 100 }));
  }, [dispatch, filters]);

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="screen">
      <header className="screen__head">
        <h2>Transactions</h2>
        <span className="muted">{transactions.total} total</span>
      </header>

      <div className="filter-bar">
        <input type="search" placeholder="Search merchant…" value={filters.q} onChange={set('q')} />
        <select value={filters.account_id} onChange={set('account_id')}>
          <option value="">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select value={filters.kind} onChange={set('kind')}>
          <option value="">All kinds</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
          <option value="transfer">Transfers</option>
        </select>
      </div>

      {transactions.data.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          body="Import a statement or add an expense with the + button."
          action={<Link className="btn btn--primary" to="/import">Import</Link>}
        />
      ) : (
        <div className="card card--list">
          {transactions.data.map((t) => (
            <TransactionRow key={t.id} txn={t} onCategoryChange={(id, category_id) => dispatch(updateTxnCategory({ id, category_id }))} />
          ))}
        </div>
      )}
    </div>
  );
}
