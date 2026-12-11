import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { fetchMe } from '../store/authSlice.js';

export default function ProtectedRoute({ children }) {
  const dispatch = useDispatch();
  const { token, user, status } = useSelector((s) => s.auth);

  useEffect(() => {
    if (token && !user) dispatch(fetchMe());
  }, [token, user, dispatch]);

  if (!token) return <Navigate to="/login" replace />;
  if (!user && status !== 'error') return <div className="page-loading">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
