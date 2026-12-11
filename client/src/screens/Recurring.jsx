import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchRecurring } from '../store/dataSlice.js';
import MoneyText from '../components/MoneyText.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { api } from '../api/client.js';

const CADENCE_TO_MONTHLY = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, annual: 1 / 12 };

export default function Recurring() {
  const dispatch = useDispatch();
  const recurring = useSelector((s) => s.data.recurring);

  useEffect(() => {
    api.post('/insights/run').catch(() => {});
    dispatch(fetchRecurring());
  }, [dispatch]);

  const monthlyTotal = recurring
    .filter((r) => r.status === 'active')
    .reduce((s, r) => s + Number(r.expected_amount) * (CADENCE_TO_MONTHLY[r.cadence] || 1), 0);

  return (
    <div className="screen">
      <header className="screen__head">
        <h2>Recurring & subscriptions</h2>
        <span className="muted"><MoneyText amount={monthlyTotal} />/mo committed</span>
      </header>

      {recurring.length === 0 ? (
        <EmptyState
          title="No recurring charges detected yet"
          body="Import a few months of card statements — we'll spot subscriptions, bills, and price creep automatically."
          action={<Link className="btn btn--primary" to="/import">Import statements</Link>}
        />
      ) : (
        <div className="card card--list">
          {recurring.map((r) => (
            <div key={r.id} className="txn-row">
              <div className="txn-row__main">
                <span className="txn-row__merchant">{r.merchants?.display_name || 'Unknown'}</span>
                <span className="txn-row__meta">{r.cadence}{r.next_expected_date ? ` · next ${r.next_expected_date}` : ''}</span>
              </div>
              <MoneyText amount={r.expected_amount} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
