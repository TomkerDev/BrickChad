// ============================================================
// BrickChad - Service : Transactions
// Toutes les opérations sur la table transactions
// ============================================================
import { supabase } from '../supabase';

// ---------------------------------------------------------------
// Créer une transaction (achat)
// ---------------------------------------------------------------
export const createTransaction = async (transactionData) => {
  const { data, error } = await supabase
    .from('transactions')
    .insert(transactionData)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Récupérer les transactions d'un acheteur
// ---------------------------------------------------------------
export const fetchTransactionsByAcheteur = async (acheteurId) => {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('acheteur_id', acheteurId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Récupérer les transactions liées aux annonces d'un vendeur
// ---------------------------------------------------------------
export const fetchTransactionsByVendeur = async (vendeurId) => {
  // 1. Récupérer les IDs des annonces du vendeur
  const { data: annoncesData, error: annoncesError } = await supabase
    .from('annonces')
    .select('id')
    .eq('vendeur_id', vendeurId);

  if (annoncesError) throw annoncesError;
  if (!annoncesData || annoncesData.length === 0) return [];

  const annonceIds = annoncesData.map((a) => a.id);

  // 2. Récupérer les transactions liées
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .in('annonce_id', annonceIds)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Mettre à jour le statut d'une transaction
// ---------------------------------------------------------------
export const updateTransactionStatut = async (id, statut) => {
  const { data, error } = await supabase
    .from('transactions')
    .update({ statut })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Valider la livraison avec OTP
// ---------------------------------------------------------------
export const validateDelivery = async (transactionId, otpSaisi) => {
  // 1. Récupérer la transaction pour vérifier l'OTP
  const { data: transaction, error: fetchError } = await supabase
    .from('transactions')
    .select('code_otp_livraison')
    .eq('id', transactionId)
    .single();

  if (fetchError) throw new Error('Transaction introuvable');
  if (!transaction) throw new Error('Transaction introuvable');

  // 2. Vérifier le code OTP
  if (transaction.code_otp_livraison !== otpSaisi) {
    throw new Error('Code OTP incorrect');
  }

  // 3. Mettre à jour le statut
  return updateTransactionStatut(transactionId, 'livree');
};

// ---------------------------------------------------------------
// Calculer le solde d'un vendeur (total gagné - commission)
// ---------------------------------------------------------------
export const calculateVendeurSolde = async (vendeurId) => {
  const transactions = await fetchTransactionsByVendeur(vendeurId);
  
  let totalGagne = 0;
  let totalCommission = 0;

  transactions.forEach((t) => {
    if (t.statut === 'livree') {
      totalGagne += parseFloat(t.montant_total) - parseFloat(t.commission_app);
      totalCommission += parseFloat(t.commission_app);
    }
  });

  return { totalGagne, totalCommission, totalTransactions: transactions.length };
};

// ---------------------------------------------------------------
// Statistiques des transactions pour un vendeur
// ---------------------------------------------------------------
export const getTransactionStats = async (vendeurId) => {
  const transactions = await fetchTransactionsByVendeur(vendeurId);

  const stats = {
    en_attente: 0,
    confirmee: 0,
    livree: 0,
    annulee: 0,
  };

  transactions.forEach((t) => {
    if (stats[t.statut] !== undefined) {
      stats[t.statut]++;
    }
  });

  return stats;
};

// ---------------------------------------------------------------
// Récupérer les transactions avec les infos des annonces et acheteurs
// ---------------------------------------------------------------
export const fetchTransactionsEnriched = async (vendeurId) => {
  const transactions = await fetchTransactionsByVendeur(vendeurId);
  if (transactions.length === 0) return [];

  // Récupérer les titres des annonces
  const annonceIds = [...new Set(transactions.map((t) => t.annonce_id))];
  const { data: annoncesData } = await supabase
    .from('annonces')
    .select('id, titre')
    .in('id', annonceIds);

  const annoncesMap = {};
  annoncesData?.forEach((a) => { annoncesMap[a.id] = a.titre; });

  // Récupérer les infos des acheteurs
  const acheteurIds = [...new Set(transactions.map((t) => t.acheteur_id))];
  const { data: acheteursData } = await supabase
    .from('profiles')
    .select('id, full_name, phone')
    .in('id', acheteurIds);

  const acheteursMap = {};
  acheteursData?.forEach((a) => { acheteursMap[a.id] = a; });

  // Enrichir
  return transactions.map((t) => ({
    ...t,
    annonce_titre: annoncesMap[t.annonce_id] || 'Annonce inconnue',
    acheteur_nom: acheteursMap[t.acheteur_id]?.full_name || 'Acheteur',
    acheteur_phone: acheteursMap[t.acheteur_id]?.phone || '',
  }));
};