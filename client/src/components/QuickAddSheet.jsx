import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { closeQuickAdd, setToast } from '../store/uiSlice.js';
import { addTransaction } from '../store/dataSlice.js';

export default function QuickAddSheet() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { accounts, categories } = useSelector((s) => s.data);
  const [mode, setMode] = useState(null); // 'cash' | 'manual' | null
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);

  const cashAccount = accounts.find((a) => a.type === 'cash');
  const leafCategories = categories.filter((c) => !categories.some((k) => k.parent_id === c.id));

  const close = () => dispatch(closeQuickAdd());

  const save = async () => {
    if (!amount || !merchant) return;
    setSaving(true);
    const result = await dispatch(addTransaction({
      account_id: cashAccount?.id,
      date: new Date().toISOString().slice(0, 10),
      amount: Number(amount),
      merchant,
      category_id: categoryId || undefined,
    }));
    setSaving(false);
    if (result.error) {
      dispatch(setToast('Could not save expense'));
    } else {
      dispatch(setToast('Expense added'));
      close();
    }
  };

  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        {!mode && (
          <div className="quick-add-options">
            <button type="button" onClick={() => { close(); navigate('/import'); }}>
              <strong>Receipt</strong>
              <span>Snap or upload — we read it for you</span>
            </button>
            <button type="button" onClick={() => setMode('cash')}>
              <strong>Cash expense</strong>
              <span>Amount + category, done in seconds</span>
            </button>
            <button type="button" onClick={() => setMode('manual')}>
              <strong>Manual</strong>
              <span>Card/payment-app charge that didn't import</span>
            </button>
          </div>
        )}

        {mode && (
          <div className="quick-add-form">
            <h3>{mode === 'cash' ? 'Cash expense' : 'Manual expense'}</h3>
            <input
              className="amount-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
            <input
              type="text"
              placeholder="Merchant / what was it?"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
            />
            <div className="chip-row">
              {leafCategories.slice(0, 12).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`chip ${categoryId === c.id ? 'chip--active' : ''}`}
                  onClick={() => setCategoryId(c.id)}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <div className="sheet-actions">
              <button type="button" className="btn" onClick={() => setMode(null)}>Back</button>
              <button type="button" className="btn btn--primary" disabled={!amount || !merchant || saving} onClick={save}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
