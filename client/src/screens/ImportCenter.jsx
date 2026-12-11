import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/client.js';
import { fetchAccounts } from '../store/dataSlice.js';
import EmptyState from '../components/EmptyState.jsx';

export default function ImportCenter() {
  const dispatch = useDispatch();
  const accounts = useSelector((s) => s.data.accounts);
  const [imports, setImports] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const refresh = () => api.get('/imports').then(({ data }) => setImports(data.data)).catch(() => {});
  useEffect(() => { dispatch(fetchAccounts()); refresh(); }, [dispatch]);

  const upload = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('account_id', accountId);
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

  const importable = accounts.filter((a) => a.type !== 'cash');

  return (
    <div className="screen">
      <header className="screen__head">
        <h2>Import</h2>
        <span className="muted">statements & receipts</span>
      </header>

      <div className="card import-form">
        <h3>Upload a statement</h3>
        <p className="muted">CSV or Excel export from your card app — card statements give per-transaction detail, bank statements cover income and direct debits.</p>
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          <option value="">Choose account…</option>
          {importable.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.type})</option>)}
        </select>
        <input type="file" accept=".csv,.xlsx,.xls,.ofx,.txt" onChange={(e) => setFile(e.target.files[0])} />
        <button type="button" className="btn btn--primary" disabled={!file || !accountId || busy} onClick={upload}>
          {busy ? 'Importing…' : 'Import'}
        </button>
        {msg && <p className="form-note">{msg}</p>}
      </div>

      <div className="card import-form">
        <h3>Upload a receipt</h3>
        <ReceiptUpload onDone={() => setMsg('Receipt saved — parsing coming soon')} />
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

function ReceiptUpload({ onDone }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const upload = async () => {
    setBusy(true);
    setErr(null);
    try {
      const form = new FormData();
      form.append('file', file);
      await api.post('/receipts', form);
      setFile(null);
      onDone?.();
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
    </>
  );
}
