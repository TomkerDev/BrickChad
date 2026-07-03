// ============================================================
// BrickChad - Administration : Modération & Publicités
// Tableau des annonces à vérifier + formulaire publicités
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../supabase';
import Colors from '../../constants/Colors';

// ---------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------
const ZONES_DISPONIBLES = [
  'nationale', 'NDjamena', 'Moundou', 'Sarh', 'Abeche',
  'Kelo', 'Koumra', 'Pala', 'AmTiman', 'Bongor',
  'Mongo', 'Doba', 'Ati', 'Lai', 'OumHadjer',
  'Bitkine', 'Mao', 'Massaguet', 'Dourbali', 'Mbikou',
];

const STATUT_OPTIONS = [
  { label: 'Tous', value: 'all' },
  { label: 'En attente', value: 'pending' },
  { label: 'Vérifiée', value: 'verified' },
  { label: 'Premium', value: 'premium' },
];

// ---------------------------------------------------------------
// Écran d'administration
// ---------------------------------------------------------------
export default function AdminDashboardScreen() {
  // --- État : Annonces ---
  const [annonces, setAnnonces] = useState([]);
  const [annoncesLoading, setAnnoncesLoading] = useState(true);
  const [vendeursMap, setVendeursMap] = useState({});
  const [filterStatut, setFilterStatut] = useState('pending');
  const [moderatingId, setModeratingId] = useState(null);

  // --- État : Publicités ---
  const [pubName, setPubName] = useState('');
  const [pubType, setPubType] = useState('');
  const [pubPhone, setPubPhone] = useState('');
  const [pubZone, setPubZone] = useState('');
  const [pubExpireDate, setPubExpireDate] = useState('');
  const [pubImageUri, setPubImageUri] = useState(null);
  const [pubImageUploading, setPubImageUploading] = useState(false);
  const [pubSubmitting, setPubSubmitting] = useState(false);
  const [showZonePicker, setShowZonePicker] = useState(false);

  // ---------------------------------------------------------------
  // Chargement des annonces
  // ---------------------------------------------------------------
  const fetchAnnonces = useCallback(async () => {
    setAnnoncesLoading(true);
    try {
      let query = supabase
        .from('annonces')
        .select('*')
        .order('created_at', { ascending: false });

      if (filterStatut === 'pending') {
        query = query.eq('is_verified', false);
      } else if (filterStatut === 'verified') {
        query = query.eq('is_verified', true).eq('is_premium', false);
      } else if (filterStatut === 'premium') {
        query = query.eq('is_premium', true);
      }

      const { data, error } = await query;
      if (error) throw error;

      setAnnonces(data || []);

      // Récupérer les infos des vendeurs
      const vendeurIds = [...new Set((data || []).map((a) => a.vendeur_id))];
      if (vendeurIds.length > 0) {
        const { data: vendeursData } = await supabase
          .from('profiles')
          .select('id, full_name, phone, email')
          .in('id', vendeurIds);

        const map = {};
        vendeursData?.forEach((v) => {
          map[v.id] = v;
        });
        setVendeursMap(map);
      }
    } catch (err) {
      console.error('Erreur chargement annonces :', err.message);
      Alert.alert('Erreur', 'Impossible de charger les annonces.');
    } finally {
      setAnnoncesLoading(false);
    }
  }, [filterStatut]);

  useEffect(() => {
    fetchAnnonces();
  }, [fetchAnnonces]);

  // ---------------------------------------------------------------
  // Modération : Valider ou Rejeter une annonce
  // ---------------------------------------------------------------
  const handleModerate = async (annonceId, action) => {
    setModeratingId(annonceId);

    try {
      if (action === 'valider') {
        const { error } = await supabase
          .from('annonces')
          .update({ is_verified: true })
          .eq('id', annonceId);

        if (error) throw error;

        setAnnonces((prev) => prev.filter((a) => a.id !== annonceId));

        Alert.alert('✅ Annonce validée', 'L\'annonce est maintenant visible pour les acheteurs.');
      } else if (action === 'rejeter') {
        const { error } = await supabase
          .from('annonces')
          .update({ is_verified: false })
          .eq('id', annonceId);

        if (error) throw error;

        setAnnonces((prev) => prev.filter((a) => a.id !== annonceId));

        Alert.alert('Annonce rejetée', 'L\'annonce a été rejetée et n\'est pas visible.');
      }
    } catch (err) {
      console.error('Erreur modération :', err.message);
      Alert.alert('Erreur', 'Impossible de modérer l\'annonce.');
    } finally {
      setModeratingId(null);
    }
  };

  // ---------------------------------------------------------------
  // Supprimer une annonce
  // ---------------------------------------------------------------
  const handleDelete = async (annonceId, titre) => {
    Alert.alert(
      '🗑️ Supprimer l\'annonce',
      `Êtes-vous sûr de vouloir supprimer "${titre}" ?\n\nCette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setModeratingId(annonceId);
            try {
              const { error } = await supabase
                .from('annonces')
                .delete()
                .eq('id', annonceId);

              if (error) throw error;

              setAnnonces((prev) => prev.filter((a) => a.id !== annonceId));
              Alert.alert('✅ Supprimée', 'L\'annonce a été supprimée définitivement.');
            } catch (err) {
              Alert.alert('Erreur', 'Impossible de supprimer l\'annonce.');
            } finally {
              setModeratingId(null);
            }
          },
        },
      ]
    );
  };

  // ---------------------------------------------------------------
  // Upload image publicitaire
  // ---------------------------------------------------------------
  const handlePickPubImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', 'Accès à la galerie requis.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]) {
      setPubImageUri(result.assets[0].uri);
    }
  };

  // ---------------------------------------------------------------
  // Upload de l'image vers Supabase Storage
  // ---------------------------------------------------------------
  const uploadPubImage = async () => {
    if (!pubImageUri) return null;

    setPubImageUploading(true);
    try {
      const response = await fetch(pubImageUri);
      const blob = await response.blob();

      const fileExt = pubImageUri.split('.').pop() || 'jpg';
      const fileName = `publicites/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('annonces_images') // Réutilise le même bucket
        .upload(fileName, blob, {
          contentType: `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('annonces_images')
        .getPublicUrl(fileName);

      return urlData?.publicUrl || null;
    } catch (err) {
      console.error('Erreur upload image pub :', err.message);
      Alert.alert('Erreur', 'Impossible d\'uploader l\'image.');
      return null;
    } finally {
      setPubImageUploading(false);
    }
  };

  // ---------------------------------------------------------------
  // Ajout d'une publicité
  // ---------------------------------------------------------------
  const handleAddPublicite = async () => {
    // Validations
    if (!pubName.trim()) {
      Alert.alert('Champ requis', 'Veuillez entrer le nom du partenaire.');
      return;
    }
    if (!pubType.trim()) {
      Alert.alert('Champ requis', 'Veuillez entrer le type de partenaire.');
      return;
    }
    if (!pubPhone.trim()) {
      Alert.alert('Champ requis', 'Veuillez entrer un téléphone de contact.');
      return;
    }
    if (!pubZone) {
      Alert.alert('Champ requis', 'Veuillez sélectionner une zone cible.');
      return;
    }
    if (!pubExpireDate.trim()) {
      Alert.alert('Champ requis', 'Veuillez entrer une date d\'expiration (AAAA-MM-JJ).');
      return;
    }

    // Validation date
    const expireDate = new Date(pubExpireDate);
    if (isNaN(expireDate.getTime())) {
      Alert.alert('Date invalide', 'Utilisez le format AAAA-MM-JJ (ex: 2026-12-31).');
      return;
    }

    setPubSubmitting(true);

    try {
      // Upload image si présente
      let imageUrl = null;
      if (pubImageUri) {
        imageUrl = await uploadPubImage();
      }

      // Insertion
      const { error } = await supabase.from('publicites').insert({
        partenaire_name: pubName.trim(),
        type_partenaire: pubType.trim(),
        image_url: imageUrl,
        lien_contact: pubPhone.trim(),
        zone_cible: pubZone,
        est_actif: true,
        expire_le: expireDate.toISOString(),
      });

      if (error) throw error;

      Alert.alert('✅ Publicité ajoutée', `La publicité pour "${pubName}" a été créée avec succès.`);

      // Réinitialiser le formulaire
      setPubName('');
      setPubType('');
      setPubPhone('');
      setPubZone('');
      setPubExpireDate('');
      setPubImageUri(null);
    } catch (err) {
      console.error('Erreur ajout publicité :', err.message);
      Alert.alert('Erreur', 'Impossible d\'ajouter la publicité.');
    } finally {
      setPubSubmitting(false);
    }
  };

  // ---------------------------------------------------------------
  // Filtrer les annonces selon le statut
  // ---------------------------------------------------------------
  const annoncesFiltrees = annonces;

  // ---------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* ============================================================ */}
      {/* SECTION 1 : MODÉRATION DES ANNONCES */}
      {/* ============================================================ */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📋 Modération des annonces</Text>
          <Text style={styles.sectionCount}>
            {annonces.length} annonce{annonces.length > 1 ? 's' : ''}
          </Text>
        </View>

        {/* Filtres */}
        <View style={styles.filterRow}>
          {STATUT_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.filterChip,
                filterStatut === opt.value && styles.filterChipActive,
              ]}
              onPress={() => setFilterStatut(opt.value)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  filterStatut === opt.value && styles.filterChipTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tableau */}
        {annoncesLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Chargement des annonces...</Text>
          </View>
        ) : annoncesFiltrees.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>✅</Text>
            <Text style={styles.emptyTitle}>Toutes les annonces sont modérées</Text>
            <Text style={styles.emptyText}>
              Aucune annonce en attente de vérification.
            </Text>
          </View>
        ) : (
          <View style={styles.table}>
            {/* En-tête du tableau */}
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, styles.colTitre]}>Titre</Text>
              <Text style={[styles.tableHeaderCell, styles.colVendeur]}>Vendeur</Text>
              <Text style={[styles.tableHeaderCell, styles.colType]}>Type</Text>
              <Text style={[styles.tableHeaderCell, styles.colQuantite]}>Qté</Text>
              <Text style={[styles.tableHeaderCell, styles.colPrix]}>Prix</Text>
              <Text style={[styles.tableHeaderCell, styles.colVille]}>Ville</Text>
              <Text style={[styles.tableHeaderCell, styles.colPremium]}>Premium</Text>
              <Text style={[styles.tableHeaderCell, styles.colActions]}>Actions</Text>
            </View>

            {/* Lignes du tableau */}
            {annoncesFiltrees.map((annonce, index) => (
              <View
                key={annonce.id}
                style={[
                  styles.tableRow,
                  index % 2 === 0 && styles.tableRowEven,
                ]}
              >
                <Text style={[styles.tableCell, styles.colTitre]} numberOfLines={1}>
                  {annonce.titre}
                </Text>
                <Text style={[styles.tableCell, styles.colVendeur]} numberOfLines={1}>
                  {vendeursMap[annonce.vendeur_id]?.full_name || 'Inconnu'}
                </Text>
                <Text style={[styles.tableCell, styles.colType]}>
                  {annonce.type_brique}
                </Text>
                <Text style={[styles.tableCell, styles.colQuantite]}>
                  {annonce.quantite.toLocaleString('fr-FR')}
                </Text>
                <Text style={[styles.tableCell, styles.colPrix]}>
                  {parseFloat(annonce.prix_unitaire).toLocaleString('fr-FR', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 0,
                  })}
                </Text>
                <Text style={[styles.tableCell, styles.colVille]}>
                  {annonce.ville}
                </Text>
                <Text style={[styles.tableCell, styles.colPremium]}>
                  {annonce.is_premium ? (
                    <Text style={styles.premiumCell}>⭐ Oui</Text>
                  ) : (
                    'Non'
                  )}
                </Text>
                <View style={[styles.tableCell, styles.colActions]}>
                  <View style={styles.actionButtons}>
                    {/* Valider */}
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.actionValider]}
                      onPress={() => handleModerate(annonce.id, 'valider')}
                      disabled={moderatingId === annonce.id}
                    >
                      {moderatingId === annonce.id ? (
                        <ActivityIndicator size="small" color={Colors.white} />
                      ) : (
                        <Text style={styles.actionBtnText}>✓ Valider</Text>
                      )}
                    </TouchableOpacity>

                    {/* Rejeter */}
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.actionRejeter]}
                      onPress={() => handleModerate(annonce.id, 'rejeter')}
                      disabled={moderatingId === annonce.id}
                    >
                      <Text style={styles.actionBtnText}>✕ Rejeter</Text>
                    </TouchableOpacity>

                    {/* Supprimer */}
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.actionSupprimer]}
                      onPress={() => handleDelete(annonce.id, annonce.titre)}
                      disabled={moderatingId === annonce.id}
                    >
                      <Text style={styles.actionBtnText}>🗑️</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* ============================================================ */}
      {/* SECTION 2 : AJOUT DE PUBLICITÉ */}
      {/* ============================================================ */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📢 Ajouter une publicité partenaire</Text>
        <Text style={styles.sectionSubtitle}>
          Créez une bannière publicitaire pour les quincailleries partenaires.
        </Text>

        <View style={styles.formGrid}>
          {/* Nom du partenaire */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Nom du partenaire</Text>
            <TextInput
              style={styles.formInput}
              value={pubName}
              onChangeText={setPubName}
              placeholder="Ex: Quincaillerie du Centre"
              placeholderTextColor={Colors.textLight}
              editable={!pubSubmitting}
            />
          </View>

          {/* Type de partenaire */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Type de partenaire</Text>
            <TextInput
              style={styles.formInput}
              value={pubType}
              onChangeText={setPubType}
              placeholder="Ex: Quincaillerie, Transporteur, etc."
              placeholderTextColor={Colors.textLight}
              editable={!pubSubmitting}
            />
          </View>

          {/* Téléphone de contact */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Téléphone de contact</Text>
            <TextInput
              style={styles.formInput}
              value={pubPhone}
              onChangeText={setPubPhone}
              placeholder="+235 XX XX XX XX"
              placeholderTextColor={Colors.textLight}
              keyboardType="phone-pad"
              editable={!pubSubmitting}
            />
          </View>

          {/* Zone cible */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Zone cible</Text>
            <TouchableOpacity
              style={styles.formSelect}
              onPress={() => setShowZonePicker(!showZonePicker)}
            >
              <Text
                style={[
                  styles.formSelectText,
                  !pubZone && styles.formSelectPlaceholder,
                ]}
              >
                {pubZone || 'Sélectionnez une zone'}
              </Text>
              <Text style={styles.formSelectArrow}>
                {showZonePicker ? '▲' : '▼'}
              </Text>
            </TouchableOpacity>
            {showZonePicker && (
              <View style={styles.zonePickerContainer}>
                <ScrollView
                  style={styles.zonePickerScroll}
                  nestedScrollEnabled
                >
                  {ZONES_DISPONIBLES.map((zone) => (
                    <TouchableOpacity
                      key={zone}
                      style={[
                        styles.zonePickerItem,
                        pubZone === zone && styles.zonePickerItemActive,
                      ]}
                      onPress={() => {
                        setPubZone(zone);
                        setShowZonePicker(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.zonePickerItemText,
                          pubZone === zone && styles.zonePickerItemTextActive,
                        ]}
                      >
                        {zone}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          {/* Date d'expiration */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Date d'expiration</Text>
            <TextInput
              style={styles.formInput}
              value={pubExpireDate}
              onChangeText={setPubExpireDate}
              placeholder="AAAA-MM-JJ (ex: 2026-12-31)"
              placeholderTextColor={Colors.textLight}
              editable={!pubSubmitting}
            />
          </View>

          {/* Image publicitaire */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Image publicitaire</Text>
            <View style={styles.imageUploadArea}>
              {pubImageUri ? (
                <Image source={{ uri: pubImageUri }} style={styles.pubPreviewImage} />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Text style={styles.imagePlaceholderIcon}>🖼️</Text>
                  <Text style={styles.imagePlaceholderText}>
                    Cliquez pour sélectionner
                  </Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.imageUploadButton}
                onPress={handlePickPubImage}
                disabled={pubImageUploading || pubSubmitting}
              >
                {pubImageUploading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text style={styles.imageUploadButtonText}>
                    {pubImageUri ? 'Changer l\'image' : 'Sélectionner une image'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Bouton d'ajout */}
        <TouchableOpacity
          style={[styles.submitButton, pubSubmitting && styles.submitButtonDisabled]}
          onPress={handleAddPublicite}
          disabled={pubSubmitting}
          activeOpacity={0.85}
        >
          {pubSubmitting ? (
            <View style={styles.submitLoadingRow}>
              <ActivityIndicator color={Colors.white} size="small" />
              <Text style={styles.submitButtonText}>Création en cours...</Text>
            </View>
          ) : (
            <Text style={styles.submitButtonText}>➕ Ajouter la publicité</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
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
  scrollContent: {
    padding: Platform.OS === 'web' ? 0 : 16,
    gap: 24,
  },

  // --- Sections ---
  section: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: Colors.textLight,
    marginBottom: 20,
    marginTop: -4,
  },
  sectionCount: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textLight,
  },

  // --- Filtres ---
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textLight,
  },
  filterChipTextActive: {
    color: Colors.white,
  },

  // --- Loading ---
  loadingRow: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textLight,
  },

  // --- Empty State ---
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textLight,
  },

  // --- Tableau ---
  table: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tableHeaderCell: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textDark,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    alignItems: 'center',
  },
  tableRowEven: {
    backgroundColor: '#FAFBFC',
  },
  tableCell: {
    fontSize: 13,
    color: Colors.textDark,
  },
  colTitre: { flex: 2.5 },
  colVendeur: { flex: 2 },
  colType: { flex: 1 },
  colQuantite: { flex: 0.8, textAlign: 'right' },
  colPrix: { flex: 0.8, textAlign: 'right' },
  colVille: { flex: 1 },
  colPremium: { flex: 0.8, textAlign: 'center' },
  colActions: { flex: 2.5 },
  premiumCell: {
    color: Colors.premium,
    fontWeight: '600',
  },

  // --- Actions ---
  actionButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionValider: {
    backgroundColor: Colors.success,
  },
  actionRejeter: {
    backgroundColor: Colors.error,
  },
  actionSupprimer: {
    backgroundColor: Colors.textLight,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },

  // --- Formulaire ---
  formGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 20,
  },
  formGroup: {
    flex: 1,
    minWidth: 280,
    gap: 6,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textDark,
    marginLeft: 2,
  },
  formInput: {
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.textDark,
  },
  formSelect: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  formSelectText: {
    fontSize: 14,
    color: Colors.textDark,
  },
  formSelectPlaceholder: {
    color: Colors.textLight,
  },
  formSelectArrow: {
    fontSize: 12,
    color: Colors.textLight,
  },

  // --- Zone Picker ---
  zonePickerContainer: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 10,
    maxHeight: 200,
    overflow: 'hidden',
    marginTop: 2,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  zonePickerScroll: {
    maxHeight: 200,
  },
  zonePickerItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  zonePickerItemActive: {
    backgroundColor: '#FFF5F0',
  },
  zonePickerItemText: {
    fontSize: 14,
    color: Colors.textDark,
  },
  zonePickerItemTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },

  // --- Image Upload ---
  imageUploadArea: {
    gap: 8,
  },
  pubPreviewImage: {
    width: 200,
    height: 112,
    borderRadius: 10,
    backgroundColor: Colors.background,
  },
  imagePlaceholder: {
    width: 200,
    height: 112,
    borderRadius: 10,
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePlaceholderIcon: {
    fontSize: 32,
    marginBottom: 4,
  },
  imagePlaceholderText: {
    fontSize: 11,
    color: Colors.textLight,
  },
  imageUploadButton: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  imageUploadButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },

  // --- Submit ---
  submitButton: {
    backgroundColor: Colors.secondary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    alignSelf: 'flex-start',
    paddingHorizontal: 32,
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,
  },
  submitLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});