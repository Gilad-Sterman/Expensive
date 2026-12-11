import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink, Outlet } from 'react-router-dom';
import { fetchAccounts, fetchCategories } from '../store/dataSlice.js';
import { openQuickAdd } from '../store/uiSlice.js';
import QuickAddSheet from './QuickAddSheet.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/transactions', label: 'Transactions' },
  { to: '/recurring', label: 'Recurring' },
  { to: '/insights', label: 'Insights' },
  { to: '/import', label: 'Import' },
];

export default function AppLayout() {
  const dispatch = useDispatch();
  const quickAddOpen = useSelector((s) => s.ui.quickAddOpen);

  useEffect(() => {
    dispatch(fetchAccounts());
    dispatch(fetchCategories());
  }, [dispatch]);

  return (
    <div className="app-shell">
      <nav className="side-nav">
        <div className="brand">Expensive</div>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="nav-link">
            {n.label}
          </NavLink>
        ))}
      </nav>

      <main className="page">
        <Outlet />
      </main>

      <nav className="bottom-nav">
        {NAV.slice(0, 4).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="bottom-nav__link">
            {n.label}
          </NavLink>
        ))}
        <button type="button" className="quick-add-btn" onClick={() => dispatch(openQuickAdd())}>
          +
        </button>
      </nav>

      {quickAddOpen && <QuickAddSheet />}
    </div>
  );
}
