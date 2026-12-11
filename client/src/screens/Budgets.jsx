import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../api/client.js';
import MoneyText from '../components/MoneyText.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function Budgets() {
  const categories = useSelector((s) => s.data.categories);
  const summary = useSelector((s) => s.data.summary);
  const [budgets, setBudgets] = useState([]);
  const [edits, setEdits] = useState({});

  useEffect(() => {
    api.get('/budgets').then(({ data }) => setBudgets(data.data)).catch(() => {});
  }, []);

  const budgetFor = (id) => budgets.find((b) => b.category_id === id);
  const spentFor = (name) => summary?.top_categories.find((c) => c.name === name)?.total || 0;

  const save = async (category_id) => {
    const monthly_limit = Number(edits[category_id]);
    if (!monthly_limit) return;
    const { data } = await api.put('/budgets', { category_id, monthly_limit });
    setBudgets((b) => [...b.filter((x) => x.category_id !== category_id), data.data]);
  };

  const top = categories.filter((c) => !c.parent_id && !['Income', 'Transfers'].includes(c.name));

  return (
    <div className="screen">
      <header className="screen__head">
        <h2>Budgets</h2>
        <span className="muted">monthly limits per category</span>
      </header>

      {top.length === 0 ? (
        <EmptyState title="Loading…" body="" />
      ) : (
        <div className="card card--list">
          {top.map((c) => {
            const b = budgetFor(c.id);
            const spent = spentFor(c.name);
            const pct = b ? Math.min(100, Math.round((spent / b.monthly_limit) * 100)) : 0;
            return (
              <div key={c.id} className="budget-row">
                <span className="budget-row__name" style={{ borderLeftColor: c.color }}>{c.name}</span>
                <div className="budget-row__bar">
                  <div className={`cat-bar__fill ${b && spent > b.monthly_limit ? 'cat-bar__fill--over' : ''}`} style={{ width: `${b ? pct : 0}%` }} />
                </div>
                <span className="budget-row__nums">
                  <MoneyText amount={spent} /> /
                  <input
                    type="number"
                    min="0"
                    placeholder="limit"
                    value={edits[c.id] ?? b?.monthly_limit ?? ''}
                    onChange={(e) => setEdits((x) => ({ ...x, [c.id]: e.target.value }))}
                    onBlur={() => edits[c.id] && save(c.id)}
                  />
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
