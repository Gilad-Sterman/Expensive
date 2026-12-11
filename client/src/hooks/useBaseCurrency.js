import { useSelector } from 'react-redux';

export function useBaseCurrency() {
  return useSelector((s) => s.auth.profile?.base_currency) || 'USD';
}
