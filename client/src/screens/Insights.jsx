import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchInsights, runInsights } from '../store/insightsSlice.js';
import InsightCard from '../components/InsightCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import MoneyText from '../components/MoneyText.jsx';

export default function Insights() {
  const dispatch = useDispatch();
  const items = useSelector((s) => s.insights.items);

  useEffect(() => {
    dispatch(runInsights()).finally(() => dispatch(fetchInsights()));
  }, [dispatch]);

  const active = items.filter((i) => i.status === 'new' || i.status === 'seen' || i.status === 'remind');
  const totalSavings = active.reduce((s, i) => s + (Number(i.estimated_annual_savings) || 0), 0);

  return (
    <div className="screen">
      <header className="screen__head">
        <h2>Ways to save</h2>
        {totalSavings > 0 && <span className="muted">up to <MoneyText amount={totalSavings} />/yr</span>}
      </header>

      {active.length === 0 ? (
        <EmptyState
          title="No insights yet"
          body="The more history you import, the smarter this gets. Try adding 2–3 months of statements."
          action={<Link className="btn btn--primary" to="/import">Import more data</Link>}
        />
      ) : (
        active.map((i) => <InsightCard key={i.id} insight={i} />)
      )}
    </div>
  );
}
