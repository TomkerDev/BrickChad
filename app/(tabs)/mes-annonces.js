// ============================================================
// BrickChad - Mes annonces (Vendeur)
// Liste les annonces du vendeur connecté avec stats
// ============================================================
import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView,
  StatusBar, FlatList, ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { useAnnoncesVendeur } from '../../hooks/useAnnonces';
import { deleteAnnonce } from '../../services/annonces';
import Colors from '../../constants/Colors';

export default function MesAnnoncesScreen() {
  const { user } = useAuth();
  const { annonces, loading, error, refresh } = useAnnoncesVendeur(user?.id);
  const [deletingId, setDeletingId] = useState(null);

  // Stats
  const stats = {
    total: annonces.length,
    verified: annonces.filter((a) => a.is_verified).length,
    pending: annonces.filter((a) => !a.is_verified).length,
    premium: annonces.filter((a) => a.is_premium).length,
  };

  const handleDelete = useCallback((annonce) => {
    Alert.alert('Supprimer', `Supprimer "${annonce.titre}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive',
        onPress: async () => {
          setDeletingId(annonce.id);
          try {
            await deleteAnnonce(annonce.id);
            refresh();
          } catch (err) {
            Alert.alert('Erreur', err.message);
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  }, [refresh]);

  const renderAnnonce = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.titre}</Text>
          {item.is_premium && <Text style={styles.premiumIcon}>⭐</Text>}
        </View>
        <View style={[styles.statusBadge, item.is_verified ? styles.statusVerified : styles.statusPending]}>
          <Text style={[styles.statusText, item.is_verified ? styles.statusTextVerified : styles.statusTextPending]}>
            {item.is_verified ? '✅ Vérifiée' : '⏳ En attente'}
          </Text>
        </View>
      </View>

      <View style={styles.cardInfo}>
        <Text style={styles.infoText}>{item.type_brique} • {item.quantite.toLocaleString('fr-FR')} unités</Text>
        <Text style={styles.infoText}>{parseFloat(item.prix_unitaire).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} FCFA/unité</Text>
        <Text style={styles.infoText}>📍 {item.quartier}, {item.ville}</Text>
      </View>

      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => router.push(`/annonce/${item.id}`)}>
          <Text style={styles.actionBtnText}>👁️ Voir</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionDelete]}
          onPress={() => handleDelete(item)}
          disabled={deletingId === item.id}
        >
          {deletingId === item.id ? <ActivityIndicator size="small" color={Colors.white} /> : <Text style={styles.actionBtnText}>🗑️</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );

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
        <Text style={styles.headerTitle}>Mes annonces</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => router.push('/vendeur/ajouter')}>
          <Text style={styles.addBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        {[
          { label: 'Total', value: stats.total, color: Colors.textDark },
          { label: 'Vérifiées', value: stats.verified, color: Colors.success },
          { label: 'En attente', value: stats.pending, color: Colors.premium },
          { label: 'Premium', value: stats.premium, color: Colors.premium },
        ].map((s) => (
          <View key={s.label} style={styles.statCard}>
            <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <FlatList
        data={annonces}
        renderItem={renderAnnonce}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} colors={[Colors.primary]} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={styles.emptyTitle}>Aucune annonce</Text>
            <Text style={styles.emptyText}>Publiez votre première annonce.</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/vendeur/ajouter')}>
              <Text style={styles.emptyBtnText}>+ Publier une annonce</Text>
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: Colors.textDark },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center' },
  addBtnText: { fontSize: 22, fontWeight: '700', color: Colors.white, marginTop: -2 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 12 },
  statCard: { flex: 1, backgroundColor: Colors.white, borderRadius: 12, padding: 10, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  statValue: { fontSize: 20, fontWeight: '800', marginBottom: 2 },
  statLabel: { fontSize: 10, color: Colors.textLight, fontWeight: '500' },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  card: { backgroundColor: Colors.white, borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, marginRight: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: Colors.textDark, flexShrink: 1 },
  premiumIcon: { fontSize: 14 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusVerified: { backgroundColor: '#ECFDF5' },
  statusPending: { backgroundColor: '#FFFBEB' },
  statusText: { fontSize: 11, fontWeight: '600' },
  statusTextVerified: { color: Colors.success },
  statusTextPending: { color: Colors.premium },
  cardInfo: { backgroundColor: Colors.background, borderRadius: 10, padding: 10, marginBottom: 10, gap: 4 },
  infoText: { fontSize: 13, color: Colors.textLight },
  cardActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1, backgroundColor: Colors.secondary, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  actionDelete: { flex: 0, paddingHorizontal: 16, backgroundColor: Colors.error },
  actionBtnText: { fontSize: 13, fontWeight: '600', color: Colors.white },
  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 64, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.textDark, marginBottom: 4 },
  emptyText: { fontSize: 14, color: Colors.textLight, marginBottom: 20 },
  emptyBtn: { backgroundColor: Colors.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  emptyBtnText: { fontSize: 15, fontWeight: '700', color: Colors.white },
});