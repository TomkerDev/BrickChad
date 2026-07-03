// ============================================================
// BrickChad - Dashboard Vendeur
// Solde, commandes en cours, validation OTP livraison
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../supabase';
import Colors from '../../constants/Colors';

// ---------------------------------------------------------------
// Écran Dashboard Vendeur
// ---------------------------------------------------------------
export default function VendeurDashboardScreen() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Données
  const [transactions, setTransactions] = useState([]);
  const [soldeTotal, setSoldeTotal] = useState(0);
  const [totalCommission, setTotalCommission] = useState(0);
  const [stats, setStats] = useState({
    en_attente: 0,
    confirmee: 0,
    livree: 0,
    annulee: 0,
  });

  // OTP saisi pour chaque transaction
  const [otpInputs, setOtpInputs] = useState({});
  const [validatingOtp, setValidatingOtp] = useState({});

  // ---------------------------------------------------------------
  // Chargement des données
  // ---------------------------------------------------------------
  const fetchData = useCallback(async () => {
    try {
      setError(null);

      // 1. Récupérer l'utilisateur connecté
      const { data: authData } = await supabase.auth.getUser();
      if (!authData?.user) {
        router.replace('/(auth)/login');
        return;
      }
      setUser(authData.user);

      // 2. Récupérer le profil (vérifier le rôle)
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);

      // 3. Récupérer les annonces du vendeur
      const { data: annoncesData, error: annoncesError } = await supabase
        .from('annonces')
        .select('id, titre')
        .eq('vendeur_id', authData.user.id);

      if (annoncesError) throw annoncesError;

      const annonceIds = annoncesData?.map((a) => a.id) || [];
      const annoncesMap = {};
      annoncesData?.forEach((a) => {
        annoncesMap[a.id] = a.titre;
      });

      if (annonceIds.length === 0) {
        setTransactions([]);
        setSoldeTotal(0);
        setTotalCommission(0);
        setStats({ en_attente: 0, confirmee: 0, livree: 0, annulee: 0 });
        setLoading(false);
        setRefreshing(false);
        return;
      }

      // 4. Récupérer les transactions liées aux annonces du vendeur
      const { data: transactionsData, error: transactionsError } = await supabase
        .from('transactions')
        .select('*')
        .in('annonce_id', annonceIds)
        .order('created_at', { ascending: false });

      if (transactionsError) throw transactionsError;

      // 5. Récupérer les infos des acheteurs
      const acheteurIds = [...new Set(transactionsData?.map((t) => t.acheteur_id) || [])];
      let acheteursMap = {};

      if (acheteurIds.length > 0) {
        const { data: acheteursData } = await supabase
          .from('profiles')
          .select('id, full_name, phone')
          .in('id', acheteurIds);

        acheteursData?.forEach((a) => {
          acheteursMap[a.id] = a;
        });
      }

      // 6. Enrichir les transactions avec les infos
      const enrichedTransactions = (transactionsData || []).map((t) => ({
        ...t,
        annonce_titre: annoncesMap[t.annonce_id] || 'Annonce inconnue',
        acheteur_nom: acheteursMap[t.acheteur_id]?.full_name || 'Acheteur',
        acheteur_phone: acheteursMap[t.acheteur_id]?.phone || '',
      }));

      setTransactions(enrichedTransactions);

      // 7. Calculer les stats
      const statsCalc = { en_attente: 0, confirmee: 0, livree: 0, annulee: 0 };
      let totalGagne = 0;
      let totalComm = 0;

      enrichedTransactions.forEach((t) => {
        if (statsCalc[t.statut] !== undefined) {
          statsCalc[t.statut]++;
        }
        if (t.statut === 'livree') {
          totalGagne += parseFloat(t.montant_total) - parseFloat(t.commission_app);
          totalComm += parseFloat(t.commission_app);
        }
      });

      setStats(statsCalc);
      setSoldeTotal(totalGagne);
      setTotalCommission(totalComm);
    } catch (err) {
      console.error('Erreur chargement dashboard :', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ---------------------------------------------------------------
  // Pull-to-refresh
  // ---------------------------------------------------------------
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // ---------------------------------------------------------------
  // Validation OTP et livraison
  // ---------------------------------------------------------------
  const handleValidateDelivery = async (transaction) => {
    const otpSaisi = otpInputs[transaction.id] || '';

    if (otpSaisi.length !== 4) {
      Alert.alert('Code invalide', 'Veuillez entrer un code OTP à 4 chiffres.');
      return;
    }

    if (otpSaisi !== transaction.code_otp_livraison) {
      Alert.alert(
        '❌ Code incorrect',
        'Le code OTP saisi ne correspond pas. Veuillez demander le code à l\'acheteur.'
      );
      return;
    }

    // Confirmation
    Alert.alert(
      'Confirmer la livraison',
      `Êtes-vous sûr d'avoir livré ${transaction.quantite_achetee} unité${transaction.quantite_achetee > 1 ? 's' : ''} à ${transaction.acheteur_nom} ?\n\nCette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: '✅ Confirmer la livraison',
          style: 'destructive',
          onPress: () => executeDelivery(transaction),
        },
      ]
    );
  };

  // ---------------------------------------------------------------
  // Exécution de la validation de livraison
  // ---------------------------------------------------------------
  const executeDelivery = async (transaction) => {
    setValidatingOtp((prev) => ({ ...prev, [transaction.id]: true }));

    try {
      const { error } = await supabase
        .from('transactions')
        .update({ statut: 'livree' })
        .eq('id', transaction.id);

      if (error) throw error;

      // Mise à jour locale
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === transaction.id ? { ...t, statut: 'livree' } : t
        )
      );

      // Mise à jour des stats
      setStats((prev) => ({
        ...prev,
        confirmee: Math.max(0, prev.confirmee - 1),
        livree: prev.livree + 1,
      }));

      // Mise à jour du solde
      const gain = parseFloat(transaction.montant_total) - parseFloat(transaction.commission_app);
      setSoldeTotal((prev) => prev + gain);
      setTotalCommission((prev) => prev + parseFloat(transaction.commission_app));

      // Nettoyer le champ OTP
      setOtpInputs((prev) => {
        const newInputs = { ...prev };
        delete newInputs[transaction.id];
        return newInputs;
      });

      Alert.alert(
        '✅ Livraison confirmée !',
        `La commande de ${transaction.quantite_achetee} unité${transaction.quantite_achetee > 1 ? 's' : ''} a été marquée comme livrée.\n\n` +
          `💰 ${gain.toLocaleString('fr-FR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          })} FCFA ont été crédités sur votre solde.`
      );
    } catch (err) {
      console.error('Erreur validation livraison :', err.message);
      Alert.alert('Erreur', 'Impossible de valider la livraison. Veuillez réessayer.');
    } finally {
      setValidatingOtp((prev) => ({ ...prev, [transaction.id]: false }));
    }
  };

  // ---------------------------------------------------------------
  // Commandes en attente de livraison
  // ---------------------------------------------------------------
  const commandesEnAttente = transactions.filter(
    (t) => t.statut === 'en_attente' || t.statut === 'confirmee'
  );

  const commandesLivrees = transactions.filter((t) => t.statut === 'livree');

  // ---------------------------------------------------------------
  // État de chargement
  // ---------------------------------------------------------------
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Chargement du tableau de bord...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------
  // État d'erreur
  // ---------------------------------------------------------------
  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Erreur de chargement</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchData}>
            <Text style={styles.retryButtonText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------
  // Rendu principal
  // ---------------------------------------------------------------
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      >
        {/* ---------- En-tête ---------- */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Tableau de bord</Text>
          <Text style={styles.headerSubtitle}>
            {profile?.full_name || 'Vendeur'}
          </Text>
        </View>

        {/* ---------- Cartes de statistiques ---------- */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardPrimary]}>
            <Text style={styles.statValue}>
              {soldeTotal.toLocaleString('fr-FR', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              })}
            </Text>
            <Text style={styles.statLabel}>Solde disponible (FCFA)</Text>
          </View>
          <View style={[styles.statCard, styles.statCardSecondary]}>
            <Text style={styles.statValue}>
              {totalCommission.toLocaleString('fr-FR', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              })}
            </Text>
            <Text style={styles.statLabel}>Commission BrickChad</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCardSmall}>
            <Text style={styles.statValueSmall}>{stats.en_attente}</Text>
            <Text style={styles.statLabelSmall}>En attente</Text>
          </View>
          <View style={styles.statCardSmall}>
            <Text style={[styles.statValueSmall, { color: Colors.secondary }]}>
              {stats.confirmee}
            </Text>
            <Text style={styles.statLabelSmall}>Confirmées</Text>
          </View>
          <View style={styles.statCardSmall}>
            <Text style={[styles.statValueSmall, { color: Colors.success }]}>
              {stats.livree}
            </Text>
            <Text style={styles.statLabelSmall}>Livrées</Text>
          </View>
          <View style={styles.statCardSmall}>
            <Text style={[styles.statValueSmall, { color: Colors.error }]}>
              {stats.annulee}
            </Text>
            <Text style={styles.statLabelSmall}>Annulées</Text>
          </View>
        </View>

        {/* ---------- Commandes en attente ---------- */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            📦 Commandes en cours ({commandesEnAttente.length})
          </Text>

          {commandesEnAttente.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyText}>
                Aucune commande en attente pour le moment.
              </Text>
            </View>
          ) : (
            commandesEnAttente.map((transaction) => (
              <View key={transaction.id} style={styles.orderCard}>
                {/* En-tête de la commande */}
                <View style={styles.orderHeader}>
                  <View style={styles.orderHeaderLeft}>
                    <Text style={styles.orderTitle} numberOfLines={1}>
                      {transaction.annonce_titre}
                    </Text>
                    <Text style={styles.orderStatus}>
                      {transaction.statut === 'en_attente'
                        ? '⏳ En attente de confirmation'
                        : '✅ Confirmée'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      transaction.statut === 'en_attente'
                        ? styles.statusBadgeWarning
                        : styles.statusBadgeSuccess,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        transaction.statut === 'en_attente'
                          ? styles.statusBadgeTextWarning
                          : styles.statusBadgeTextSuccess,
                      ]}
                    >
                      {transaction.statut === 'en_attente'
                        ? 'En attente'
                        : 'Confirmée'}
                    </Text>
                  </View>
                </View>

                {/* Infos acheteur */}
                <View style={styles.orderInfo}>
                  <View style={styles.orderInfoRow}>
                    <Text style={styles.orderInfoLabel}>Acheteur</Text>
                    <Text style={styles.orderInfoValue}>
                      {transaction.acheteur_nom}
                    </Text>
                  </View>
                  {transaction.acheteur_phone ? (
                    <View style={styles.orderInfoRow}>
                      <Text style={styles.orderInfoLabel}>Téléphone</Text>
                      <Text style={styles.orderInfoValue}>
                        📞 {transaction.acheteur_phone}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.orderInfoRow}>
                    <Text style={styles.orderInfoLabel}>Quantité</Text>
                    <Text style={styles.orderInfoValue}>
                      {transaction.quantite_achetee} unité
                      {transaction.quantite_achetee > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <View style={styles.orderInfoRow}>
                    <Text style={styles.orderInfoLabel}>Montant</Text>
                    <Text style={styles.orderInfoValue}>
                      {parseFloat(transaction.montant_total).toLocaleString(
                        'fr-FR',
                        {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        }
                      )}{' '}
                      FCFA
                    </Text>
                  </View>
                  <View style={styles.orderInfoRow}>
                    <Text style={styles.orderInfoLabel}>Votre gain</Text>
                    <Text style={styles.orderInfoValueGain}>
                      {(
                        parseFloat(transaction.montant_total) -
                        parseFloat(transaction.commission_app)
                      ).toLocaleString('fr-FR', {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                      })}{' '}
                      FCFA
                    </Text>
                  </View>
                  <View style={styles.orderInfoRow}>
                    <Text style={styles.orderInfoLabel}>Date</Text>
                    <Text style={styles.orderInfoValue}>
                      {new Date(transaction.created_at).toLocaleDateString(
                        'fr-FR',
                        {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )}
                    </Text>
                  </View>
                </View>

                {/* Section validation OTP */}
                <View style={styles.otpSection}>
                  <Text style={styles.otpTitle}>
                    🔑 Validation livraison
                  </Text>
                  <Text style={styles.otpDescription}>
                    Saisissez le code OTP à 4 chiffres fourni par l'acheteur
                    pour confirmer la livraison.
                  </Text>

                  <View style={styles.otpRow}>
                    <TextInput
                      style={styles.otpInput}
                      value={otpInputs[transaction.id] || ''}
                      onChangeText={(text) => {
                        const cleaned = text.replace(/[^0-9]/g, '').slice(0, 4);
                        setOtpInputs((prev) => ({
                          ...prev,
                          [transaction.id]: cleaned,
                        }));
                      }}
                      placeholder="0000"
                      placeholderTextColor={Colors.textLight}
                      keyboardType="number-pad"
                      maxLength={4}
                      editable={!validatingOtp[transaction.id]}
                      selectTextOnFocus
                    />

                    <TouchableOpacity
                      style={[
                        styles.validateButton,
                        ((otpInputs[transaction.id] || '').length !== 4 ||
                          validatingOtp[transaction.id]) &&
                          styles.validateButtonDisabled,
                      ]}
                      onPress={() => handleValidateDelivery(transaction)}
                      disabled={
                        (otpInputs[transaction.id] || '').length !== 4 ||
                        validatingOtp[transaction.id]
                      }
                      activeOpacity={0.85}
                    >
                      {validatingOtp[transaction.id] ? (
                        <ActivityIndicator color={Colors.white} size="small" />
                      ) : (
                        <Text style={styles.validateButtonText}>
                          ✅ Valider
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>

        {/* ---------- Dernières livraisons ---------- */}
        {commandesLivrees.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              ✅ Dernières livraisons ({commandesLivrees.length})
            </Text>

            {commandesLivrees.slice(0, 5).map((transaction) => (
              <View key={transaction.id} style={styles.deliveredCard}>
                <View style={styles.deliveredHeader}>
                  <Text style={styles.deliveredTitle} numberOfLines={1}>
                    {transaction.annonce_titre}
                  </Text>
                  <Text style={styles.deliveredBadge}>✅ Livrée</Text>
                </View>
                <View style={styles.deliveredInfo}>
                  <Text style={styles.deliveredText}>
                    {transaction.acheteur_nom} • {transaction.quantite_achetee}{' '}
                    unité{transaction.quantite_achetee > 1 ? 's' : ''}
                  </Text>
                  <Text style={styles.deliveredGain}>
                    +
                    {(
                      parseFloat(transaction.montant_total) -
                      parseFloat(transaction.commission_app)
                    ).toLocaleString('fr-FR', {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}{' '}
                    FCFA
                  </Text>
                </View>
                <Text style={styles.deliveredDate}>
                  {new Date(transaction.created_at).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* ---------- Bouton ajouter une annonce ---------- */}
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/vendeur/ajouter')}
          activeOpacity={0.85}
        >
          <Text style={styles.addButtonText}>+ Publier une nouvelle annonce</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------
// Styles
// ---------------------------------------------------------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },

  // --- Header ---
  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.white,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },

  // --- Stats ---
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: -12,
    marginBottom: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  statCardPrimary: {
    backgroundColor: Colors.white,
  },
  statCardSecondary: {
    backgroundColor: Colors.white,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.primary,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textLight,
    fontWeight: '500',
  },
  statCardSmall: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statValueSmall: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textDark,
    marginBottom: 2,
  },
  statLabelSmall: {
    fontSize: 10,
    color: Colors.textLight,
    fontWeight: '500',
  },

  // --- Sections ---
  section: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 12,
  },

  // --- Empty ---
  emptyCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textLight,
    textAlign: 'center',
  },

  // --- Carte commande ---
  orderCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderHeaderLeft: {
    flex: 1,
    marginRight: 10,
  },
  orderTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 4,
  },
  orderStatus: {
    fontSize: 12,
    color: Colors.textLight,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeWarning: {
    backgroundColor: '#FFFBEB',
  },
  statusBadgeSuccess: {
    backgroundColor: '#ECFDF5',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusBadgeTextWarning: {
    color: Colors.premium,
  },
  statusBadgeTextSuccess: {
    color: Colors.success,
  },

  // --- Infos commande ---
  orderInfo: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  orderInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  orderInfoLabel: {
    fontSize: 13,
    color: Colors.textLight,
  },
  orderInfoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textDark,
  },
  orderInfoValueGain: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.success,
  },

  // --- OTP ---
  otpSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 14,
  },
  otpTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 4,
  },
  otpDescription: {
    fontSize: 12,
    color: Colors.textLight,
    lineHeight: 17,
    marginBottom: 12,
  },
  otpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  otpInput: {
    flex: 1,
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textDark,
    textAlign: 'center',
    letterSpacing: 8,
  },
  validateButton: {
    backgroundColor: Colors.success,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  validateButtonDisabled: {
    backgroundColor: Colors.border,
  },
  validateButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },

  // --- Livraisons effectuées ---
  deliveredCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  deliveredHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  deliveredTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textDark,
    flex: 1,
    marginRight: 8,
  },
  deliveredBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.success,
  },
  deliveredInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  deliveredText: {
    fontSize: 12,
    color: Colors.textLight,
  },
  deliveredGain: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.success,
  },
  deliveredDate: {
    fontSize: 11,
    color: Colors.textLight,
    textAlign: 'right',
  },

  // --- Bouton ajouter ---
  addButton: {
    backgroundColor: Colors.primary,
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },

  // --- Loading / Error ---
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: Colors.textLight,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: Colors.textLight,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,
  },
});