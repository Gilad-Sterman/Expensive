import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/client.js';
import { fetchAccounts } from '../store/dataSlice.js';
import EmptyState from '../components/EmptyState.jsx';

const NEW_ACCOUNT = '__new__';

export default function ImportCenter() {
  const dispatch = useDispatch();
  const accounts = useSelector((s) => s.data.accounts);
  const [imports, setImports] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('credit_card');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const refresh = () => api.get('/imports').then(({ data }) => setImports(data.data)).catch(() => {});
  useEffect(() => { dispatch(fetchAccounts()); refresh(); }, [dispatch]);

  const upload = async () => {
    setBusy(true);
    setMsg(null);
    try {
      let id = accountId;
      if (id === NEW_ACCOUNT) {
        const { data } = await api.post('/accounts', { name: newName, type: newType });
        id = data.data.id;
        dispatch(fetchAccounts());
      }
      const form = new FormData();
      form.append('file', file);
      form.append('account_id', id);
      const { data } = await api.post('/imports', form);
      setMsg(`Imported ${data.data.inserted} transactions (${data.data.skipped} duplicates skipped)`);
      setFile(null);
      await api.post('/insights/run');
      refresh();
    } catch (e) {
      setMsg(e.response?.data?.error || e.message);
    } finally {
      setBusy(false);
    }
  };

  const canUpload = file && accountId && (accountId !== NEW_ACCOUNT || newName.trim()) && !busy;

  return (
    <div className="screen">
      <header className="screen__head">
        <h2>Import</h2>
        <span className="muted">statements & receipts</span>
      </header>

      <div className="card import-form">
        <h3>Upload a statement</h3>
        <p className="muted">
          Export a CSV / Excel / PDF from your card app. Card statements give
          per-transaction detail; bank statements cover income and direct debits.
        </p>

        <label className="field-label">Which account does this statement belong to?</label>
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          <option value="">Choose an account…</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.type.replace('_', ' ')})</option>)}
          <option value={NEW_ACCOUNT}>+ New account…</option>
        </select>

        {accountId === NEW_ACCOUNT && (
          <div className="import-form__new">
            <input
              type="text"
              placeholder="Name it (e.g. Max •3326, Isracard •4522)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <select value={newType} onChange={(e) => setNewType(e.target.value)}>
              <option value="credit_card">Credit card</option>
              <option value="bank">Bank account</option>
              <option value="payment_app">Payment app</option>
            </select>
          </div>
        )}

        <input type="file" accept=".csv,.xlsx,.xls,.pdf,.ofx,.txt" onChange={(e) => setFile(e.target.files[0])} />
        <button type="button" className="btn btn--primary" disabled={!canUpload} onClick={upload}>
          {busy ? 'Importing…' : 'Import'}
        </button>
        {msg && <p className="form-note">{msg}</p>}
      </div>

      <div className="card import-form">
        <h3>Upload a receipt</h3>
        <ReceiptUpload />
      </div>

      {imports.length === 0 ? (
        <EmptyState title="No imports yet" body="Your statement history will appear here with parse results." />
      ) : (
        <div className="card card--list">
          {imports.map((i) => (
            <div key={i.id} className="txn-row">
              <div className="txn-row__main">
                <span className="txn-row__merchant">{i.filename}</span>
                <span className="txn-row__meta">
                  {i.accounts?.name} · {new Date(i.created_at).toLocaleDateString()}
                </span>
              </div>
              <span className={`import-status import-status--${i.status}`}>
                {i.status === 'done' ? `${i.inserted_count ?? 0} in / ${i.skipped_dupes ?? 0} dupes` : i.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ReceiptUpload() {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [list, setList] = useState([]);

  const refresh = () => api.get('/receipts').then(({ data }) => setList(data.data)).catch(() => {});
  useEffect(() => { refresh(); }, []);

  const upload = async () => {
    setBusy(true);
    setErr(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const { data } = await api.post('/receipts', form);
      setFile(null);
      setList((l) => [data.data, ...l]);
    } catch (e) {
      setErr(e.response?.data?.error || e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="muted">Snap a photo or upload — OCR turns it into an expense.</p>
      <input type="file" accept="image/*,.pdf" capture="environment" onChange={(e) => setFile(e.target.files[0])} />
      <button type="button" className="btn btn--primary" disabled={!file || busy} onClick={upload}>
        {busy ? 'Uploading…' : 'Upload receipt'}
      </button>
      {err && <p className="form-error">{err}</p>}

      {list.length > 0 && (
        <div className="receipt-list">
          {list.map((r) => (
            <div key={r.id} className="txn-row">
              <div className="txn-row__main">
                <span className="txn-row__merchant">Receipt</span>
                <span className="txn-row__meta">{new Date(r.created_at).toLocaleString()}</span>
              </div>
              <span className={`import-status import-status--${r.ocr_status === 'done' ? 'done' : 'processing'}`}>
                {r.ocr_status}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
