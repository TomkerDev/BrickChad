// ============================================================
// BrickChad - Écran principal de l'acheteur
// Liste des annonces vérifiées (premium en premier)
// avec bannières publicitaires toutes les 5 annonces
// ============================================================
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../supabase';
import Colors from '../../constants/Colors';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 32;
const BANNER_INTERVAL = 5; // Bannière toutes les 5 annonces

// ---------------------------------------------------------------
// Composant : Carte d'une annonce
// ---------------------------------------------------------------
const AnnonceCard = ({ annonce, onPress }) => {
  const prixTotal = (annonce.quantite * parseFloat(annonce.prix_unitaire)).toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress?.(annonce)}
      activeOpacity={0.92}
    >
      {/* Badge Premium */}
      {annonce.is_premium && (
        <View style={styles.premiumBadge}>
          <Text style={styles.premiumBadgeText}>⭐ Premium</Text>
        </View>
      )}

      {/* En-tête de la carte */}
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {annonce.titre}
          </Text>
          {annonce.is_verified && (
            <Text style={styles.verifiedIcon}>✅</Text>
          )}
        </View>
        <Text style={styles.cardType}>{annonce.type_brique}</Text>
      </View>

      {/* Informations principales */}
      <View style={styles.cardInfo}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Quantité</Text>
          <Text style={styles.infoValue}>
            {annonce.quantite.toLocaleString('fr-FR')} unités
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Prix unitaire</Text>
          <Text style={styles.infoValue}>
            {parseFloat(annonce.prix_unitaire).toLocaleString('fr-FR', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}{' '}
            FCFA
          </Text>
        </View>
        <View style={[styles.infoRow, styles.infoRowTotal]}>
          <Text style={styles.infoLabelTotal}>Prix total</Text>
          <Text style={styles.infoValueTotal}>{prixTotal} FCFA</Text>
        </View>
      </View>

      {/* Localisation */}
      <View style={styles.cardLocation}>
        <Text style={styles.locationText}>
          📍 {annonce.quartier}, {annonce.ville}
        </Text>
      </View>

      {/* Description (si présente) */}
      {annonce.description ? (
        <Text style={styles.cardDescription} numberOfLines={2}>
          {annonce.description}
        </Text>
      ) : null}

      {/* Date */}
      <Text style={styles.cardDate}>
        Publiée le {new Date(annonce.created_at).toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}
      </Text>
    </TouchableOpacity>
  );
};

// ---------------------------------------------------------------
// Composant : Bannière publicitaire
// ---------------------------------------------------------------
const PubliciteBanner = ({ publicite }) => {
  if (!publicite) return null;

  return (
    <TouchableOpacity
      style={styles.bannerCard}
      onPress={() => {
        if (publicite.lien_contact) {
          // Ouvrir le lien de contact (WhatsApp, téléphone, etc.)
          // À implémenter avec Linking.openURL
          console.log('Ouvrir lien :', publicite.lien_contact);
        }
      }}
      activeOpacity={0.9}
    >
      <View style={styles.bannerContent}>
        <View style={styles.bannerTextContainer}>
          <Text style={styles.bannerLabel}>Publicité</Text>
          <Text style={styles.bannerName} numberOfLines={1}>
            {publicite.partenaire_name}
          </Text>
          <Text style={styles.bannerType}>{publicite.type_partenaire}</Text>
        </View>
        {publicite.image_url ? (
          <Image
            source={{ uri: publicite.image_url }}
            style={styles.bannerImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.bannerImagePlaceholder}>
            <Text style={styles.bannerPlaceholderIcon}>📢</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

// ---------------------------------------------------------------
// Écran principal
// ---------------------------------------------------------------
export default function HomeScreen() {
  const [annonces, setAnnonces] = useState([]);
  const [publicites, setPublicites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const publiciteIndexRef = useRef(0);

  // ---------------------------------------------------------------
  // Chargement des données
  // ---------------------------------------------------------------
  const fetchData = useCallback(async () => {
    try {
      setError(null);

      // 1. Récupérer les annonces vérifiées, triées (premium en premier)
      const { data: annoncesData, error: annoncesError } = await supabase
        .from('annonces')
        .select('*')
        .eq('is_verified', true)
        .order('is_premium', { ascending: false }) // true en premier
        .order('created_at', { ascending: false }); // puis les plus récentes

      if (annoncesError) throw annoncesError;

      // 2. Récupérer les publicités actives
      const { data: publicitesData, error: publicitesError } = await supabase
        .from('publicites')
        .select('*')
        .eq('est_actif', true)
        .gt('expire_le', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (publicitesError) throw publicitesError;

      setAnnonces(annoncesData || []);
      setPublicites(publicitesData || []);
      publiciteIndexRef.current = 0;
    } catch (err) {
      console.error('Erreur de chargement :', err.message);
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
  // Construction de la liste avec bannières intercalées
  // ---------------------------------------------------------------
  const buildListData = useCallback(() => {
    const items = [];
    let pubIndex = 0;

    annonces.forEach((annonce, index) => {
      items.push({ type: 'annonce', data: annonce, key: `annonce-${annonce.id}` });

      // Toutes les BANNER_INTERVAL annonces, insérer une bannière
      if ((index + 1) % BANNER_INTERVAL === 0 && publicites.length > 0) {
        const pub = publicites[pubIndex % publicites.length];
        pubIndex++;
        items.push({ type: 'publicite', data: pub, key: `pub-${pub.id}-${index}` });
      }
    });

    return items;
  }, [annonces, publicites]);

  // ---------------------------------------------------------------
  // Rendu d'un item de la liste
  // ---------------------------------------------------------------
  const renderItem = useCallback(
    ({ item }) => {
      if (item.type === 'publicite') {
        return <PubliciteBanner publicite={item.data} />;
      }
      return (
        <AnnonceCard
          annonce={item.data}
          onPress={(annonce) => {
            // Navigation vers le détail de l'annonce
            router.push(`/annonce/${annonce.id}`);
          }}
        />
      );
    },
    []
  );

  // ---------------------------------------------------------------
  // État de chargement
  // ---------------------------------------------------------------
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Chargement des annonces...</Text>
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
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      {/* ---------- En-tête ---------- */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>BrickChad</Text>
          <Text style={styles.headerSubtitle}>
            {annonces.length} annonce{annonces.length > 1 ? 's' : ''} disponible
            {annonces.length > 1 ? 's' : ''}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.profileButton}
          onPress={() => router.push('/profile')}
        >
          <Text style={styles.profileIcon}>👤</Text>
        </TouchableOpacity>
      </View>

      {/* ---------- Liste des annonces ---------- */}
      <FlatList
        data={buildListData()}
        renderItem={renderItem}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={styles.emptyTitle}>Aucune annonce pour le moment</Text>
            <Text style={styles.emptyMessage}>
              Revenez bientôt, de nouvelles annonces seront publiées.
            </Text>
          </View>
        }
      />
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

  // --- Header ---
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: Colors.background,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textDark,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textLight,
    marginTop: 2,
  },
  profileButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileIcon: {
    fontSize: 22,
  },

  // --- Liste ---
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
  },

  // --- Carte annonce ---
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    position: 'relative',
  },
  premiumBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: Colors.premium,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    zIndex: 1,
  },
  premiumBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.white,
  },
  cardHeader: {
    marginBottom: 12,
    paddingRight: 80, // Espace pour le badge premium
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textDark,
    flexShrink: 1,
  },
  verifiedIcon: {
    fontSize: 14,
  },
  cardType: {
    fontSize: 13,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: 4,
  },
  cardInfo: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  infoRowTotal: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginTop: 4,
    paddingTop: 8,
  },
  infoLabel: {
    fontSize: 13,
    color: Colors.textLight,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textDark,
  },
  infoLabelTotal: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textDark,
  },
  infoValueTotal: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primary,
  },
  cardLocation: {
    marginBottom: 6,
  },
  locationText: {
    fontSize: 13,
    color: Colors.textLight,
  },
  cardDescription: {
    fontSize: 13,
    color: Colors.textLight,
    lineHeight: 19,
    marginBottom: 6,
  },
  cardDate: {
    fontSize: 11,
    color: Colors.textLight,
    textAlign: 'right',
  },

  // --- Bannière publicitaire ---
  bannerCard: {
    backgroundColor: Colors.secondary,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bannerTextContainer: {
    flex: 1,
    marginRight: 12,
  },
  bannerLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  bannerName: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.white,
    marginBottom: 2,
  },
  bannerType: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
  bannerImage: {
    width: 64,
    height: 64,
    borderRadius: 12,
  },
  bannerImagePlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerPlaceholderIcon: {
    fontSize: 28,
  },

  // --- Loading ---
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: Colors.textLight,
  },

  // --- Error ---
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

  // --- Empty ---
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textDark,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 14,
    color: Colors.textLight,
    textAlign: 'center',
    lineHeight: 20,
  },
});