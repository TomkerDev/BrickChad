// ============================================================
// BrickChad - Détail d'une annonce
// Affiche les infos complètes + achat avec quantité
// et simulation de paiement Moov / Konoom Money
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
  Keyboard,
  Platform,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../supabase';
import Colors from '../../constants/Colors';

// ---------------------------------------------------------------
// Écran de détail d'une annonce
// ---------------------------------------------------------------
export default function AnnonceDetailScreen() {
  const { id } = useLocalSearchParams();

  const [annonce, setAnnonce] = useState(null);
  const [vendeur, setVendeur] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Quantité souhaitée par l'acheteur
  const [quantiteInput, setQuantiteInput] = useState('');
  const [paying, setPaying] = useState(false);

  // ---------------------------------------------------------------
  // Chargement de l'annonce
  // ---------------------------------------------------------------
  const fetchAnnonce = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);

      // 1. Récupérer l'annonce
      const { data: annonceData, error: annonceError } = await supabase
        .from('annonces')
        .select('*')
        .eq('id', id)
        .single();

      if (annonceError) throw annonceError;
      if (!annonceData) throw new Error('Annonce introuvable');

      setAnnonce(annonceData);

      // 2. Récupérer les infos du vendeur
      const { data: vendeurData, error: vendeurError } = await supabase
        .from('profiles')
        .select('full_name, phone, email')
        .eq('id', annonceData.vendeur_id)
        .single();

      if (!vendeurError && vendeurData) {
        setVendeur(vendeurData);
      }
    } catch (err) {
      console.error('Erreur chargement annonce :', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchAnnonce();
  }, [fetchAnnonce]);

  // ---------------------------------------------------------------
  // Calcul du prix total (temps réel)
  // ---------------------------------------------------------------
  const quantite = parseInt(quantiteInput, 10) || 0;
  const prixUnitaire = annonce ? parseFloat(annonce.prix_unitaire) : 0;
  const prixTotal = quantite * prixUnitaire;
  const commission = (prixTotal * 0.05).toFixed(2);

  // ---------------------------------------------------------------
  // Validation avant paiement
  // ---------------------------------------------------------------
  const validatePurchase = () => {
    if (!quantite || quantite <= 0) {
      Alert.alert('Quantité invalide', 'Veuillez entrer une quantité valide (supérieure à 0).');
      return false;
    }
    if (quantite > annonce.quantite) {
      Alert.alert(
        'Stock insuffisant',
        `Il ne reste que ${annonce.quantite} unités disponibles. Veuillez réduire la quantité.`
      );
      return false;
    }
    return true;
  };

  // ---------------------------------------------------------------
  // Paiement simulé Moov / Konoom Money
  // ---------------------------------------------------------------
  const handlePayment = async () => {
    Keyboard.dismiss();

    if (!validatePurchase()) return;

    const montantTotal = quantite * prixUnitaire;

    // Confirmation utilisateur
    Alert.alert(
      'Confirmation de paiement',
      `Souhaitez-vous procéder au paiement de ${montantTotal.toLocaleString('fr-FR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })} FCFA ?\n\n💰 Commission BrickChad (5 %) : ${(montantTotal * 0.05).toLocaleString('fr-FR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })} FCFA`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Payer', style: 'default', onPress: () => executePayment(montantTotal) },
      ]
    );
  };

  // ---------------------------------------------------------------
  // Exécution du paiement simulé
  // ---------------------------------------------------------------
  const executePayment = async (montantTotal) => {
    setPaying(true);

    try {
      // -----------------------------------------------------------
      // SIMULATION : appel à une passerelle de paiement
      // (Moov Money / Konoom Money)
      // -----------------------------------------------------------
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // SIMULATION : succès
      const referencePaiement = `BRICK-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      console.log(`✅ Paiement réussi - Réf : ${referencePaiement}`);

      // -----------------------------------------------------------
      // Récupération de l'utilisateur connecté
      // -----------------------------------------------------------
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert('Session expirée', 'Veuillez vous reconnecter.');
        router.replace('/(auth)/login');
        return;
      }

      // -----------------------------------------------------------
      // Insertion dans la table transactions
      // Les triggers calculeront automatiquement :
      //   - commission_app (5%)
      //   - code_otp_livraison (4 chiffres aléatoires)
      // -----------------------------------------------------------
      const { data: transaction, error: insertError } = await supabase
        .from('transactions')
        .insert({
          annonce_id: annonce.id,
          acheteur_id: user.id,
          quantite_achetee: quantite,
          montant_total: montantTotal,
          statut: 'en_attente', // en attente de confirmation du vendeur
        })
        .select()
        .single();

      if (insertError) throw insertError;

      console.log('✅ Transaction créée :', transaction.id);

      // -----------------------------------------------------------
      // Succès : afficher un message avec le code OTP et les infos
      // -----------------------------------------------------------
      Alert.alert(
        '✅ Paiement réussi !',
        `Votre commande a été enregistrée avec succès.\n\n` +
          `🧾 Réf : ${referencePaiement}\n` +
          `🧱 ${quantite} unité${quantite > 1 ? 's' : ''} × ${prixUnitaire.toLocaleString('fr-FR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          })} FCFA\n` +
          `💵 Total : ${montantTotal.toLocaleString('fr-FR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          })} FCFA\n` +
          `🔑 Code OTP livraison : ${transaction.code_otp_livraison}\n\n` +
          `📌 Présentez ce code OTP au vendeur lors de la livraison.`,
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );

      // Réinitialiser le champ quantité
      setQuantiteInput('');
    } catch (err) {
      console.error('Erreur lors du paiement :', err.message);
      Alert.alert(
        'Erreur de paiement',
        'Une erreur est survenue lors du paiement. Veuillez réessayer.'
      );
    } finally {
      setPaying(false);
    }
  };

  // ---------------------------------------------------------------
  // État de chargement
  // ---------------------------------------------------------------
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Chargement de l'annonce...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------
  // État d'erreur
  // ---------------------------------------------------------------
  if (error || !annonce) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Annonce introuvable</Text>
          <Text style={styles.errorMessage}>{error || "Cette annonce n'existe pas ou a été supprimée."}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => router.back()}>
            <Text style={styles.retryButtonText}>Retour</Text>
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
        keyboardShouldPersistTaps="handled"
      >
        {/* ---------- Image / Bannière ---------- */}
        <View style={styles.imageContainer}>
          <View style={styles.imagePlaceholder}>
            <Text style={styles.imageEmoji}>🧱</Text>
          </View>

          {/* Badge Premium */}
          {annonce.is_premium && (
            <View style={styles.premiumBadge}>
              <Text style={styles.premiumBadgeText}>⭐ Premium</Text>
            </View>
          )}

          {/* Bouton retour */}
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>← Retour</Text>
          </TouchableOpacity>
        </View>

        {/* ---------- Informations principales ---------- */}
        <View style={styles.contentSection}>
          {/* Titre et type */}
          <View style={styles.titleRow}>
            <View style={styles.titleContainer}>
              <Text style={styles.title}>{annonce.titre}</Text>
              <Text style={styles.type}>{annonce.type_brique}</Text>
            </View>
            {annonce.is_verified && (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedText}>✅ Vérifié</Text>
              </View>
            )}
          </View>

          {/* Localisation */}
          <Text style={styles.location}>
            📍 {annonce.quartier}, {annonce.ville}
          </Text>

          {/* Infos vendeur */}
          {vendeur && (
            <View style={styles.sellerCard}>
              <Text style={styles.sellerLabel}>Vendeur</Text>
              <Text style={styles.sellerName}>{vendeur.full_name}</Text>
              {vendeur.phone && <Text style={styles.sellerPhone}>📞 {vendeur.phone}</Text>}
            </View>
          )}

          {/* Prix et stock */}
          <View style={styles.priceSection}>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Prix unitaire</Text>
              <Text style={styles.priceValue}>
                {prixUnitaire.toLocaleString('fr-FR', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}{' '}
                FCFA
              </Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Stock disponible</Text>
              <Text style={styles.stockValue}>
                {annonce.quantite.toLocaleString('fr-FR')} unités
              </Text>
            </View>
          </View>

          {/* Description */}
          {annonce.description ? (
            <View style={styles.descriptionSection}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.description}>{annonce.description}</Text>
            </View>
          ) : null}

          {/* ---------- Section achat ---------- */}
          <View style={styles.purchaseSection}>
            <Text style={styles.sectionTitle}>Acheter</Text>

            {/* Sélecteur de quantité */}
            <View style={styles.quantityRow}>
              <Text style={styles.quantityLabel}>Quantité souhaitée</Text>
              <View style={styles.quantityInputWrapper}>
                <TouchableOpacity
                  style={styles.quantityBtn}
                  onPress={() => {
                    const val = parseInt(quantiteInput, 10) || 0;
                    if (val > 1) setQuantiteInput(String(val - 1));
                  }}
                >
                  <Text style={styles.quantityBtnText}>−</Text>
                </TouchableOpacity>

                <TextInput
                  style={styles.quantityInput}
                  value={quantiteInput}
                  onChangeText={(text) => {
                    const cleaned = text.replace(/[^0-9]/g, '');
                    setQuantiteInput(cleaned);
                  }}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textLight}
                  editable={!paying}
                  selectTextOnFocus
                />

                <TouchableOpacity
                  style={styles.quantityBtn}
                  onPress={() => {
                    const val = parseInt(quantiteInput, 10) || 0;
                    if (val < annonce.quantite) setQuantiteInput(String(val + 1));
                  }}
                >
                  <Text style={styles.quantityBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Résumé du panier */}
            {quantite > 0 && (
              <View style={styles.cartSummary}>
                <View style={styles.cartRow}>
                  <Text style={styles.cartLabel}>
                    {quantite} unité{quantite > 1 ? 's' : ''}
                  </Text>
                  <Text style={styles.cartValue}>
                    {prixTotal.toLocaleString('fr-FR', {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}{' '}
                    FCFA
                  </Text>
                </View>
                <View style={styles.cartRow}>
                  <Text style={styles.cartLabel}>Commission BrickChad (5 %)</Text>
                  <Text style={styles.cartValueLight}>
                    {commission.replace('.', ',')} FCFA
                  </Text>
                </View>
                <View style={[styles.cartRow, styles.cartRowTotal]}>
                  <Text style={styles.cartLabelTotal}>Total à payer</Text>
                  <Text style={styles.cartValueTotal}>
                    {(prixTotal + parseFloat(commission)).toLocaleString('fr-FR', {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}{' '}
                    FCFA
                  </Text>
                </View>
              </View>
            )}

            {/* Bouton de paiement */}
            <TouchableOpacity
              style={[
                styles.payButton,
                (!quantite || quantite <= 0 || paying) && styles.payButtonDisabled,
              ]}
              onPress={handlePayment}
              disabled={!quantite || quantite <= 0 || paying}
              activeOpacity={0.85}
            >
              {paying ? (
                <View style={styles.payingRow}>
                  <ActivityIndicator color={Colors.white} size="small" />
                  <Text style={styles.payButtonText}>Paiement en cours...</Text>
                </View>
              ) : (
                <View style={styles.payButtonContent}>
                  <Text style={styles.payButtonText}>💳 Payer via Moov / Konoom Money</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Informations de sécurité */}
            <View style={styles.securityNote}>
              <Text style={styles.securityText}>
                🔒 Paiement sécurisé. Votre argent est protégé jusqu'à la confirmation de livraison
                avec le code OTP.
              </Text>
            </View>
          </View>

          {/* Date de publication */}
          <Text style={styles.date}>
            Publiée le{' '}
            {new Date(annonce.created_at).toLocaleDateString('fr-FR', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </Text>
        </View>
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
    paddingBottom: 40,
  },

  // --- Image / Bannière ---
  imageContainer: {
    height: 240,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  imagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageEmoji: {
    fontSize: 60,
  },
  premiumBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: Colors.premium,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  premiumBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  backButton: {
    position: 'absolute',
    top: 12,
    left: 16,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },

  // --- Contenu ---
  contentSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  titleContainer: {
    flex: 1,
    marginRight: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textDark,
    marginBottom: 4,
  },
  type: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.primary,
  },
  verifiedBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.success,
  },
  location: {
    fontSize: 14,
    color: Colors.textLight,
    marginBottom: 16,
  },

  // --- Vendeur ---
  sellerCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  sellerLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  sellerName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 2,
  },
  sellerPhone: {
    fontSize: 14,
    color: Colors.textLight,
  },

  // --- Prix ---
  priceSection: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  priceLabel: {
    fontSize: 14,
    color: Colors.textLight,
  },
  priceValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  stockValue: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.success,
  },

  // --- Description ---
  descriptionSection: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: Colors.textLight,
  },

  // --- Achat ---
  purchaseSection: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  quantityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  quantityLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textDark,
  },
  quantityInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quantityBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quantityBtnText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textDark,
  },
  quantityInput: {
    width: 64,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.border,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textDark,
  },

  // --- Résumé panier ---
  cartSummary: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  cartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  cartRowTotal: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginTop: 4,
    paddingTop: 10,
  },
  cartLabel: {
    fontSize: 13,
    color: Colors.textLight,
  },
  cartValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textDark,
  },
  cartValueLight: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.textLight,
  },
  cartLabelTotal: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textDark,
  },
  cartValueTotal: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.primary,
  },

  // --- Bouton paiement ---
  payButton: {
    backgroundColor: Colors.success,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    shadowColor: Colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  payButtonDisabled: {
    backgroundColor: Colors.border,
    shadowOpacity: 0,
    elevation: 0,
  },
  payButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  payButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  payingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  // --- Sécurité ---
  securityNote: {
    marginTop: 12,
    paddingHorizontal: 4,
  },
  securityText: {
    fontSize: 12,
    color: Colors.textLight,
    lineHeight: 17,
    textAlign: 'center',
  },

  // --- Date ---
  date: {
    fontSize: 12,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: 8,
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