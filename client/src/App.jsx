import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppLayout from './components/AppLayout.jsx';
import Login from './screens/Login.jsx';
import Onboarding from './screens/Onboarding.jsx';
import Dashboard from './screens/Dashboard.jsx';
import Transactions from './screens/Transactions.jsx';
import Recurring from './screens/Recurring.jsx';
import Insights from './screens/Insights.jsx';
import Budgets from './screens/Budgets.jsx';
import ImportCenter from './screens/ImportCenter.jsx';
import NotFound from './screens/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/onboarding"
        element={(
          <ProtectedRoute>
            <Onboarding />
          </ProtectedRoute>
        )}
      />
      <Route
        element={(
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        )}
      >
        <Route index element={<Dashboard />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="recurring" element={<Recurring />} />
        <Route path="insights" element={<Insights />} />
        <Route path="budgets" element={<Budgets />} />
        <Route path="import" element={<ImportCenter />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
