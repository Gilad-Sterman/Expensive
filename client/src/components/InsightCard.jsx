import { useDispatch } from 'react-redux';
import { setInsightStatus } from '../store/insightsSlice.js';
import MoneyText from './MoneyText.jsx';

export default function InsightCard({ insight }) {
  const dispatch = useDispatch();
  const setStatus = (status) => dispatch(setInsightStatus({ id: insight.id, status }));

  return (
    <div className={`card insight insight--${insight.status}`}>
      <div className="insight__head">
        <h4>{insight.title}</h4>
        {insight.estimated_annual_savings != null && (
          <span className="insight__savings">
            save <MoneyText amount={insight.estimated_annual_savings} />/yr
          </span>
        )}
      </div>
      <p>{insight.body}</p>
      {insight.status === 'new' || insight.status === 'seen' ? (
        <div className="insight__actions">
          <button type="button" className="btn btn--primary" onClick={() => setStatus('acted')}>Done</button>
          <button type="button" className="btn" onClick={() => setStatus('remind')}>Remind me</button>
          <button type="button" className="btn btn--ghost" onClick={() => setStatus('dismissed')}>Dismiss</button>
        </div>
      ) : (
        <span className="insight__badge">{insight.status === 'acted' ? '✓ done' : insight.status}</span>
      )}
    </div>
  );
}
