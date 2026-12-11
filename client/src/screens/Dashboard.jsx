import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchSummary, fetchTransactions } from '../store/dataSlice.js';
import StatCard from '../components/StatCard.jsx';
import MoneyText from '../components/MoneyText.jsx';
import TransactionRow from '../components/TransactionRow.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function Dashboard() {
  const dispatch = useDispatch();
  const { summary, transactions } = useSelector((s) => s.data);

  useEffect(() => {
    dispatch(fetchSummary());
    dispatch(fetchTransactions({ limit: 8 }));
  }, [dispatch]);

  if (!summary) return <div className="page-loading">Loading…</div>;

  const hasData = summary.transaction_count > 0;

  return (
    <div className="screen">
      <header className="screen__head">
        <h2>This month</h2>
        <span className="muted">{summary.month}</span>
      </header>

      {!hasData && (
        <EmptyState
          title="No expenses tracked yet"
          body="Import a card statement to see your full picture — it takes about a minute."
          action={<Link className="btn btn--primary" to="/import">Import a statement</Link>}
        />
      )}

      <div className="stat-grid">
        <StatCard label="Spent"><MoneyText amount={summary.spend_total} /></StatCard>
        <StatCard label="Income"><MoneyText amount={summary.income_total} kind="income" showSign /></StatCard>
        <StatCard label="Transactions">{summary.transaction_count}</StatCard>
        {summary.untracked_cash > 0 && (
          <StatCard label="Untracked cash" hint="ATM withdrawals minus logged cash spend">
            <MoneyText amount={summary.untracked_cash} />
          </StatCard>
        )}
      </div>

      {summary.new_insights.length > 0 && (
        <section>
          <h3>Ways to save</h3>
          {summary.new_insights.map((i) => (
            <Link key={i.id} to="/insights" className="card insight-teaser">
              <strong>{i.title}</strong>
              {i.estimated_annual_savings != null && (
                <span className="insight__savings"><MoneyText amount={i.estimated_annual_savings} />/yr</span>
              )}
            </Link>
          ))}
        </section>
      )}

      {summary.top_categories.length > 0 && (
        <section>
          <h3>Top categories</h3>
          <div className="card">
            {summary.top_categories.map((c) => {
              const pct = summary.spend_total ? Math.round((c.total / summary.spend_total) * 100) : 0;
              return (
                <div key={c.name} className="cat-bar">
                  <span className="cat-bar__name">{c.name}</span>
                  <div className="cat-bar__track"><div className="cat-bar__fill" style={{ width: `${pct}%` }} /></div>
                  <MoneyText amount={c.total} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {transactions.data.length > 0 && (
        <section>
          <div className="section-head">
            <h3>Recent</h3>
            <Link to="/transactions" className="muted-link">View all</Link>
          </div>
          <div className="card card--list">
            {transactions.data.map((t) => <TransactionRow key={t.id} txn={t} />)}
          </div>
        </section>
      )}
    </div>
  );
}
