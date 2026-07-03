// ============================================================
// BrickChad - Mes commandes (Acheteur)
// Historique des achats effectués
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView,
  StatusBar, FlatList, ActivityIndicator, RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../supabase';
import { fetchTransactionsByAcheteur } from '../../services/transactions';
import Colors from '../../constants/Colors';

const STATUT_LABELS = {
  en_attente: { label: 'En attente', color: Colors.premium, bg: '#FFFBEB' },
  confirmee: { label: 'Confirmée', color: Colors.secondary, bg: '#EFF6FF' },
  livree: { label: 'Livrée', color: Colors.success, bg: '#ECFDF5' },
  annulee: { label: 'Annulée', color: Colors.error, bg: '#FEF2F2' },
};

export default function MesCommandesScreen() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [annoncesMap, setAnnoncesMap] = useState({});

  const fetchCommandes = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await fetchTransactionsByAcheteur(user.id);

      // Récupérer les titres des annonces
      const annonceIds = [...new Set(data.map((t) => t.annonce_id))];
      if (annonceIds.length > 0) {
        const { data: annonces } = await supabase
          .from('annonces')
          .select('id, titre, type_brique')
          .in('id', annonceIds);

        const map = {};
        annonces?.forEach((a) => { map[a.id] = a; });
        setAnnoncesMap(map);
      }

      setTransactions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchCommandes(); }, [fetchCommandes]);

  const getStatutStyle = (statut) => STATUT_LABELS[statut] || STATUT_LABELS.en_attente;

  const renderItem = ({ item }) => {
    const annonce = annoncesMap[item.annonce_id];
    const statutStyle = getStatutStyle(item.statut);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/annonce/${item.annonce_id}`)}
        activeOpacity={0.9}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {annonce?.titre || 'Annonce supprimée'}
            </Text>
            <Text style={styles.cardType}>{annonce?.type_brique || ''}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statutStyle.bg }]}>
            <Text style={[styles.statusText, { color: statutStyle.color }]}>
              {statutStyle.label}
            </Text>
          </View>
        </View>

        <View style={styles.cardInfo}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Quantité</Text>
            <Text style={styles.infoValue}>{item.quantite_achetee} unité{item.quantite_achetee > 1 ? 's' : ''}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Montant total</Text>
            <Text style={styles.infoValue}>
              {parseFloat(item.montant_total).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} FCFA
            </Text>
          </View>
          {item.statut === 'livree' && item.code_otp_livraison && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Code OTP</Text>
              <Text style={styles.otpValue}>{item.code_otp_livraison}</Text>
            </View>
          )}
        </View>

        <Text style={styles.cardDate}>
          {new Date(item.created_at).toLocaleDateString('fr-FR', {
            day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
          })}
        </Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}><ActivityIndicator size="large" color={Colors.primary} /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mes commandes</Text>
        <Text style={styles.headerSubtitle}>{transactions.length} commande{transactions.length > 1 ? 's' : ''}</Text>
      </View>

      <FlatList
        data={transactions}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={false} onRefresh={fetchCommandes} colors={[Colors.primary]} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🛒</Text>
            <Text style={styles.emptyTitle}>Aucune commande</Text>
            <Text style={styles.emptyText}>Parcourez les annonces et effectuez votre premier achat.</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/(tabs)')}>
              <Text style={styles.emptyBtnText}>Voir les annonces</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: Colors.textDark },
  headerSubtitle: { fontSize: 13, color: Colors.textLight, marginTop: 2 },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  card: { backgroundColor: Colors.white, borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  cardTitleRow: { flex: 1, marginRight: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: Colors.textDark },
  cardType: { fontSize: 12, color: Colors.primary, fontWeight: '600', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: '600' },
  cardInfo: { backgroundColor: Colors.background, borderRadius: 10, padding: 10, marginBottom: 8, gap: 6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel: { fontSize: 13, color: Colors.textLight },
  infoValue: { fontSize: 13, fontWeight: '600', color: Colors.textDark },
  otpValue: { fontSize: 13, fontWeight: '700', color: Colors.primary, letterSpacing: 2 },
  cardDate: { fontSize: 11, color: Colors.textLight, textAlign: 'right' },
  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 64, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.textDark, marginBottom: 4 },
  emptyText: { fontSize: 14, color: Colors.textLight, textAlign: 'center', marginBottom: 20 },
  emptyBtn: { backgroundColor: Colors.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  emptyBtnText: { fontSize: 15, fontWeight: '700', color: Colors.white },
});