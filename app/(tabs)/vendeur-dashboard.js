// ============================================================
// BrickChad - Dashboard Vendeur
// Utilise useVendeurDashboard + useDeliveryValidation hooks
// et useAuth pour l'authentification
// ============================================================
import React, { useCallback, useEffect } from 'react';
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
import { useAuth } from '../../contexts/AuthContext';
import { useVendeurDashboard, useDeliveryValidation } from '../../hooks/useTransactions';
import Colors from '../../constants/Colors';

// ---------------------------------------------------------------
// Écran Dashboard Vendeur
// ---------------------------------------------------------------
export default function VendeurDashboardScreen() {
  const { user, profile, isAuthenticated } = useAuth();
  const {
    transactions,
    solde,
    stats,
    loading,
    error,
    refresh,
    updateLocalTransaction,
  } = useVendeurDashboard(user?.id);

  const {
    otpInputs,
    validating,
    updateOtpInput,
    validateDelivery,
  } = useDeliveryValidation();

  // Redirection si non connecté
  useEffect(() => {
    if (!isAuthenticated && !loading) {
      router.replace('/(auth)/login');
    }
  }, [isAuthenticated, loading]);

  // ---------------------------------------------------------------
  // Validation OTP livraison
  // ---------------------------------------------------------------
  const handleValidateDelivery = useCallback(async (transaction) => {
    const otpSaisi = otpInputs[transaction.id] || '';

    if (otpSaisi.length !== 4) {
      Alert.alert('Code invalide', 'Veuillez entrer un code OTP à 4 chiffres.');
      return;
    }

    if (otpSaisi !== transaction.code_otp_livraison) {
      Alert.alert('❌ Code incorrect', 'Le code OTP saisi ne correspond pas.');
      return;
    }

    Alert.alert(
      'Confirmer la livraison',
      `Êtes-vous sûr d'avoir livré ${transaction.quantite_achetee} unité${transaction.quantite_achetee > 1 ? 's' : ''} à ${transaction.acheteur_nom} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: '✅ Confirmer',
          style: 'destructive',
          onPress: async () => {
            try {
              const success = await validateDelivery(transaction);
              if (success) {
                updateLocalTransaction(transaction.id, { statut: 'livree' });
                Alert.alert('✅ Livraison confirmée !', 'La commande a été marquée comme livrée.');
              }
            } catch (err) {
              Alert.alert('Erreur', err.message);
            }
          },
        },
      ]
    );
  }, [otpInputs, validateDelivery, updateLocalTransaction]);

  // ---------------------------------------------------------------
  // Commandes filtrées
  // ---------------------------------------------------------------
  const commandesEnAttente = transactions.filter(
    (t) => t.statut === 'en_attente' || t.statut === 'confirmee'
  );
  const commandesLivrees = transactions.filter((t) => t.statut === 'livree');

  // ---------------------------------------------------------------
  // États
  // ---------------------------------------------------------------
  if (loading && transactions.length === 0) {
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

  if (error && transactions.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Erreur de chargement</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={refresh}>
            <Text style={styles.retryButtonText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} colors={[Colors.primary]} tintColor={Colors.primary} />}
      >
        {/* En-tête */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Tableau de bord</Text>
          <Text style={styles.headerSubtitle}>{profile?.full_name || 'Vendeur'}</Text>
        </View>

        {/* Cartes stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{solde.totalGagne.toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0})}</Text>
            <Text style={styles.statLabel}>Solde (FCFA)</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{solde.totalCommission.toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0})}</Text>
            <Text style={styles.statLabel}>Commission</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          {[
            { label: 'En attente', value: stats.en_attente, color: Colors.textDark },
            { label: 'Confirmées', value: stats.confirmee, color: Colors.secondary },
            { label: 'Livrées', value: stats.livree, color: Colors.success },
            { label: 'Annulées', value: stats.annulee, color: Colors.error },
          ].map((s) => (
            <View key={s.label} style={styles.statCardSmall}>
              <Text style={[styles.statValueSmall, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabelSmall}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Commandes en cours */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📦 Commandes en cours ({commandesEnAttente.length})</Text>

          {commandesEnAttente.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyText}>Aucune commande en attente.</Text>
            </View>
          ) : (
            commandesEnAttente.map((transaction) => (
              <View key={transaction.id} style={styles.orderCard}>
                <View style={styles.orderHeader}>
                  <View style={styles.orderHeaderLeft}>
                    <Text style={styles.orderTitle} numberOfLines={1}>{transaction.annonce_titre}</Text>
                    <Text style={styles.orderStatus}>{transaction.statut === 'en_attente' ? '⏳ En attente' : '✅ Confirmée'}</Text>
                  </View>
                  <View style={[styles.statusBadge, transaction.statut === 'en_attente' ? styles.statusBadgeWarning : styles.statusBadgeSuccess]}>
                    <Text style={[styles.statusBadgeText, transaction.statut === 'en_attente' ? styles.statusBadgeTextWarning : styles.statusBadgeTextSuccess]}>
                      {transaction.statut === 'en_attente' ? 'En attente' : 'Confirmée'}
                    </Text>
                  </View>
                </View>

                <View style={styles.orderInfo}>
                  <View style={styles.orderInfoRow}><Text style={styles.orderInfoLabel}>Acheteur</Text><Text style={styles.orderInfoValue}>{transaction.acheteur_nom}</Text></View>
                  {transaction.acheteur_phone ? <View style={styles.orderInfoRow}><Text style={styles.orderInfoLabel}>Téléphone</Text><Text style={styles.orderInfoValue}>📞 {transaction.acheteur_phone}</Text></View> : null}
                  <View style={styles.orderInfoRow}><Text style={styles.orderInfoLabel}>Quantité</Text><Text style={styles.orderInfoValue}>{transaction.quantite_achetee} unité{transaction.quantite_achetee > 1 ? 's' : ''}</Text></View>
                  <View style={styles.orderInfoRow}><Text style={styles.orderInfoLabel}>Montant</Text><Text style={styles.orderInfoValue}>{parseFloat(transaction.montant_total).toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0})} FCFA</Text></View>
                  <View style={styles.orderInfoRow}><Text style={styles.orderInfoLabel}>Votre gain</Text><Text style={styles.orderInfoValueGain}>{(parseFloat(transaction.montant_total)-parseFloat(transaction.commission_app)).toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0})} FCFA</Text></View>
                </View>

                {/* Validation OTP */}
                <View style={styles.otpSection}>
                  <Text style={styles.otpTitle}>🔑 Validation livraison</Text>
                  <Text style={styles.otpDescription}>Saisissez le code OTP à 4 chiffres fourni par l'acheteur.</Text>
                  <View style={styles.otpRow}>
                    <TextInput
                      style={styles.otpInput}
                      value={otpInputs[transaction.id] || ''}
                      onChangeText={(text) => updateOtpInput(transaction.id, text.replace(/[^0-9]/g, '').slice(0, 4))}
                      placeholder="0000" placeholderTextColor={Colors.textLight}
                      keyboardType="number-pad" maxLength={4}
                      editable={!validating[transaction.id]} selectTextOnFocus
                    />
                    <TouchableOpacity
                      style={[styles.validateButton, ((otpInputs[transaction.id]||'').length !== 4 || validating[transaction.id]) && styles.validateButtonDisabled]}
                      onPress={() => handleValidateDelivery(transaction)}
                      disabled={(otpInputs[transaction.id]||'').length !== 4 || validating[transaction.id]}
                    >
                      {validating[transaction.id] ? <ActivityIndicator color={Colors.white} size="small" /> : <Text style={styles.validateButtonText}>✅ Valider</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Dernières livraisons */}
        {commandesLivrees.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>✅ Dernières livraisons ({commandesLivrees.length})</Text>
            {commandesLivrees.slice(0, 5).map((transaction) => (
              <View key={transaction.id} style={styles.deliveredCard}>
                <View style={styles.deliveredHeader}>
                  <Text style={styles.deliveredTitle} numberOfLines={1}>{transaction.annonce_titre}</Text>
                  <Text style={styles.deliveredBadge}>✅ Livrée</Text>
                </View>
                <View style={styles.deliveredInfo}>
                  <Text style={styles.deliveredText}>{transaction.acheteur_nom} • {transaction.quantite_achetee} unité{transaction.quantite_achetee > 1 ? 's' : ''}</Text>
                  <Text style={styles.deliveredGain}>+{(parseFloat(transaction.montant_total)-parseFloat(transaction.commission_app)).toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0})} FCFA</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Bouton ajouter */}
        <TouchableOpacity style={styles.addButton} onPress={() => router.push('/vendeur/ajouter')}>
          <Text style={styles.addButtonText}>+ Publier une nouvelle annonce</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// Styles
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  scrollContent: { paddingBottom: 32 },
  header: { backgroundColor: Colors.primary, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: Colors.white },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginTop: -12, marginBottom: 10 },
  statCard: { flex: 1, backgroundColor: Colors.white, borderRadius: 14, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 4 },
  statValue: { fontSize: 22, fontWeight: '800', color: Colors.primary, marginBottom: 4 },
  statLabel: { fontSize: 12, color: Colors.textLight, fontWeight: '500' },
  statCardSmall: { flex: 1, backgroundColor: Colors.white, borderRadius: 12, padding: 12, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  statValueSmall: { fontSize: 20, fontWeight: '800', marginBottom: 2 },
  statLabelSmall: { fontSize: 10, color: Colors.textLight, fontWeight: '500' },
  section: { paddingHorizontal: 16, marginTop: 16 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.textDark, marginBottom: 12 },
  emptyCard: { backgroundColor: Colors.white, borderRadius: 14, padding: 24, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  emptyIcon: { fontSize: 40, marginBottom: 8 },
  emptyText: { fontSize: 14, color: Colors.textLight, textAlign: 'center' },
  orderCard: { backgroundColor: Colors.white, borderRadius: 16, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  orderHeaderLeft: { flex: 1, marginRight: 10 },
  orderTitle: { fontSize: 16, fontWeight: '700', color: Colors.textDark, marginBottom: 4 },
  orderStatus: { fontSize: 12, color: Colors.textLight },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusBadgeWarning: { backgroundColor: '#FFFBEB' },
  statusBadgeSuccess: { backgroundColor: '#ECFDF5' },
  statusBadgeText: { fontSize: 11, fontWeight: '600' },
  statusBadgeTextWarning: { color: Colors.premium },
  statusBadgeTextSuccess: { color: Colors.success },
  orderInfo: { backgroundColor: Colors.background, borderRadius: 12, padding: 12, marginBottom: 14 },
  orderInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
  orderInfoLabel: { fontSize: 13, color: Colors.textLight },
  orderInfoValue: { fontSize: 13, fontWeight: '600', color: Colors.textDark },
  orderInfoValueGain: { fontSize: 13, fontWeight: '700', color: Colors.success },
  otpSection: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 14 },
  otpTitle: { fontSize: 14, fontWeight: '700', color: Colors.textDark, marginBottom: 4 },
  otpDescription: { fontSize: 12, color: Colors.textLight, lineHeight: 17, marginBottom: 12 },
  otpRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  otpInput: { flex: 1, backgroundColor: Colors.background, borderWidth: 1.5, borderColor: Colors.border, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 20, fontWeight: '700', color: Colors.textDark, textAlign: 'center', letterSpacing: 8 },
  validateButton: { backgroundColor: Colors.success, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 12, minWidth: 100, alignItems: 'center', justifyContent: 'center' },
  validateButtonDisabled: { backgroundColor: Colors.border },
  validateButtonText: { fontSize: 14, fontWeight: '700', color: Colors.white },
  deliveredCard: { backgroundColor: Colors.white, borderRadius: 14, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  deliveredHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  deliveredTitle: { fontSize: 14, fontWeight: '600', color: Colors.textDark, flex: 1, marginRight: 8 },
  deliveredBadge: { fontSize: 12, fontWeight: '600', color: Colors.success },
  deliveredInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  deliveredText: { fontSize: 12, color: Colors.textLight },
  deliveredGain: { fontSize: 14, fontWeight: '700', color: Colors.success },
  addButton: { backgroundColor: Colors.primary, marginHorizontal: 16, marginTop: 20, paddingVertical: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 },
  addButtonText: { fontSize: 16, fontWeight: '700', color: Colors.white },
  loadingText: { marginTop: 12, fontSize: 15, color: Colors.textLight },
  errorIcon: { fontSize: 48, marginBottom: 12 },
  errorTitle: { fontSize: 20, fontWeight: '700', color: Colors.textDark, marginBottom: 8 },
  errorMessage: { fontSize: 14, color: Colors.textLight, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  retryButton: { backgroundColor: Colors.primary, paddingHorizontal: 32, paddingVertical: 12, borderRadius: 12 },
  retryButtonText: { fontSize: 15, fontWeight: '700', color: Colors.white },
});