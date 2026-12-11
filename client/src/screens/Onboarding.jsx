import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { fetchAccounts } from '../store/dataSlice.js';

export default function Onboarding() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const accounts = useSelector((s) => s.data.accounts);
  const [cardName, setCardName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => { dispatch(fetchAccounts()); }, [dispatch]);

  const cardAccounts = accounts.filter((a) => a.type === 'credit_card');

  const createCard = async () => {
    const { data } = await api.post('/accounts', { name: cardName, type: 'credit_card' });
    setAccountId(data.data.id);
    dispatch(fetchAccounts());
    return data.data.id;
  };

  const upload = async () => {
    setBusy(true);
    setErr(null);
    try {
      const id = accountId || await createCard();
      const form = new FormData();
      form.append('file', file);
      form.append('account_id', id);
      form.append('source_type', 'card_statement');
      const { data } = await api.post('/imports', form);
      setResult(data.data);
      await api.post('/insights/run');
    } catch (e) {
      setErr(e.response?.data?.error || e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card onboarding">
        <h1>Let's find your money</h1>
        <p className="muted">Export your credit-card statement (CSV or Excel) from your card app or site, and drop it here. We'll do the rest.</p>

        {!result && (
          <>
            {cardAccounts.length > 0 ? (
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">Choose a card…</option>
                {cardAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            ) : (
              <input type="text" placeholder="Card name (e.g. Max, Isracard, Amex)" value={cardName} onChange={(e) => setCardName(e.target.value)} />
            )}
            <input type="file" accept=".csv,.xlsx,.xls,.ofx,.txt" onChange={(e) => setFile(e.target.files[0])} />
            {err && <p className="form-error">{err}</p>}
            <button type="button" className="btn btn--primary" disabled={!file || (!accountId && !cardName) || busy} onClick={upload}>
              {busy ? 'Reading your statement…' : 'Import statement'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => navigate('/')}>Skip for now</button>
          </>
        )}

        {result && (
          <div className="onboarding__result">
            <h3>Here's what we found</h3>
            <p><strong>{result.inserted}</strong> transactions imported ({result.skipped} duplicates skipped)</p>
            <button type="button" className="btn btn--primary" onClick={() => navigate('/')}>Show me my dashboard</button>
          </div>
        )}
      </div>
    </div>
  );
}
