// ============================================================
// BrickChad - Hook : Transactions
// Gère les transactions, le solde vendeur et les stats
// ============================================================
import { useState, useEffect, useCallback } from 'react';
import { fetchTransactionsEnriched, calculateVendeurSolde, getTransactionStats, updateTransactionStatut } from '../services/transactions';

// ---------------------------------------------------------------
// Hook : Dashboard vendeur (transactions enrichies + solde + stats)
// ---------------------------------------------------------------
export const useVendeurDashboard = (vendeurId) => {
  const [transactions, setTransactions] = useState([]);
  const [solde, setSolde] = useState({ totalGagne: 0, totalCommission: 0 });
  const [stats, setStats] = useState({ en_attente: 0, confirmee: 0, livree: 0, annulee: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    if (!vendeurId) return;
    try {
      setLoading(true);
      setError(null);

      const [transactionsData, soldeData, statsData] = await Promise.all([
        fetchTransactionsEnriched(vendeurId),
        calculateVendeurSolde(vendeurId),
        getTransactionStats(vendeurId),
      ]);

      setTransactions(transactionsData);
      setSolde(soldeData);
      setStats(statsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [vendeurId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const updateLocalTransaction = useCallback((id, updates) => {
    setTransactions((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
  }, []);

  return {
    transactions,
    solde,
    stats,
    loading,
    error,
    refresh: loadDashboard,
    setTransactions,
    updateLocalTransaction,
  };
};

// ---------------------------------------------------------------
// Hook : Validation de livraison OTP
// ---------------------------------------------------------------
export const useDeliveryValidation = () => {
  const [otpInputs, setOtpInputs] = useState({});
  const [validating, setValidating] = useState({});

  const updateOtpInput = useCallback((transactionId, value) => {
    setOtpInputs((prev) => ({ ...prev, [transactionId]: value }));
  }, []);

  const validateDelivery = useCallback(async (transaction) => {
    const otpSaisi = otpInputs[transaction.id] || '';

    if (otpSaisi.length !== 4) {
      throw new Error('Veuillez entrer un code OTP à 4 chiffres.');
    }

    setValidating((prev) => ({ ...prev, [transaction.id]: true }));

    try {
      const { validateDelivery: validate } = await import('../services/transactions');
      await validate(transaction.id, otpSaisi);

      // Nettoyer le champ OTP
      setOtpInputs((prev) => {
        const newInputs = { ...prev };
        delete newInputs[transaction.id];
        return newInputs;
      });

      return true;
    } finally {
      setValidating((prev) => ({ ...prev, [transaction.id]: false }));
    }
  }, [otpInputs]);

  return {
    otpInputs,
    validating,
    updateOtpInput,
    validateDelivery,
  };
};