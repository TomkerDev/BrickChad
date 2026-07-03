// ============================================================
// BrickChad - Formulaire d'ajout d'annonce (Vendeur)
// Type de brique, quantité, prix, quartier, image, premium
// ============================================================
import React, { useState, useEffect, useRef } from 'react';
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
  Image,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../../supabase';
import Colors from '../../constants/Colors';

// ---------------------------------------------------------------
// Données des listes déroulantes
// ---------------------------------------------------------------
const TYPES_BRIQUE = ['Ciment', 'Terre cuite'];

const QUARTIERS_PAR_VILLE = {
  "N'Djamena": [
    'Chagoua', 'Diguel', 'Djambalbar', 'Farcha', 'Gardolé',
    'Gassi', 'Goudji', 'Habena', 'Kabalaye', 'Klemat',
    'Koundoul', 'Lamadji', 'Madjoré', 'Mardjandé', 'Moursal',
    'Ndjari', 'Paris-Congo', 'République', 'Ridina', 'Sabangali',
    'Toukoura', 'Walia', 'Zafaye',
  ],
  Moundou: [
    'Béré', 'Dembé', 'Dingamna', 'Dombao', 'Gondjé',
    'Guélengdeng', 'Koutou', 'Mambalé', 'Mbalkabra', 'Moundou Centre',
    'Ndoukou', 'Ngon', 'Sah', 'Sido', 'Toumou',
  ],
  Sarh: [
    'Balbala', 'Banda', 'Bédaya', 'Béhour', 'Békamba',
    'Békourou', 'Bembadjé', 'Béré', 'Dindjébo', 'Koumra',
    'Madjio', 'Mbaïkoro', 'Mbaïmara', 'Moyen-Chari', 'Sarh Centre',
  ],
  "Abéché": [
    'Abéché Centre', 'Abougoudam', 'Alfou', 'Amdjarass', 'Amédé',
    'Biltine', 'Bourtaïl', 'Chokoyan', 'Djadé', 'Farcha',
    'Goz Beïda', 'Guéréda', 'Hadjer Hadid', 'Kassiré', 'Mabrone',
    'Matadjana', 'Moubi', "N'Djamena", 'Ouara', 'Tourane',
  ],
  Autre: ['Autre quartier'],
};

const VILLES = Object.keys(QUARTIERS_PAR_VILLE);

// ---------------------------------------------------------------
// Écran d'ajout d'annonce
// ---------------------------------------------------------------
export default function AjouterAnnonceScreen() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // --- Champs du formulaire ---
  const [titre, setTitre] = useState('');
  const [typeBrique, setTypeBrique] = useState('');
  const [quantite, setQuantite] = useState('');
  const [prixUnitaire, setPrixUnitaire] = useState('');
  const [ville, setVille] = useState('');
  const [quartier, setQuartier] = useState('');
  const [description, setDescription] = useState('');
  const [isPremium, setIsPremium] = useState(false);
  const [imageUri, setImageUri] = useState(null);
  const [imageUploading, setImageUploading] = useState(false);

  // --- État des sélecteurs ---
  const [showTypePicker, setShowTypePicker] = useState(false);
  const [showVillePicker, setShowVillePicker] = useState(false);
  const [showQuartierPicker, setShowQuartierPicker] = useState(false);

  const scrollRef = useRef(null);

  // ---------------------------------------------------------------
  // Vérification de l'utilisateur connecté
  // ---------------------------------------------------------------
  useEffect(() => {
    const checkUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (!data?.user) {
        router.replace('/(auth)/login');
        return;
      }
      setUser(data.user);
      setLoading(false);
    };
    checkUser();
  }, []);

  // ---------------------------------------------------------------
  // Sélection d'une image depuis la galerie
  // ---------------------------------------------------------------
  const handlePickImage = async () => {
    // Demander la permission
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', 'Nous avons besoin d\'accéder à votre galerie pour sélectionner une image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  // ---------------------------------------------------------------
  // Upload de l'image vers Supabase Storage
  // ---------------------------------------------------------------
  const uploadImage = async (uri) => {
    if (!uri || !user) return null;

    setImageUploading(true);
    try {
      // Lire le fichier en base64
      const response = await fetch(uri);
      const blob = await response.blob();

      // Générer un nom de fichier unique
      const fileExt = uri.split('.').pop() || 'jpg';
      const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
      const filePath = `annonces_images/${fileName}`;

      // Upload vers Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('annonces_images')
        .upload(filePath, blob, {
          contentType: `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Récupérer l'URL publique
      const { data: urlData } = supabase.storage
        .from('annonces_images')
        .getPublicUrl(filePath);

      return urlData?.publicUrl || null;
    } catch (err) {
      console.error('Erreur upload image :', err.message);
      Alert.alert('Erreur', 'Impossible d\'uploader l\'image. Veuillez réessayer.');
      return null;
    } finally {
      setImageUploading(false);
    }
  };

  // ---------------------------------------------------------------
  // Simulation de paiement Premium (2000 FCFA)
  // ---------------------------------------------------------------
  const simulatePremiumPayment = async () => {
    return new Promise((resolve) => {
      Alert.alert(
        'Activation Premium',
        'Souhaitez-vous activer l\'option Premium pour 2 000 FCFA ?\n\n' +
          '⭐ Avantages Premium :\n' +
          '• Votre annonce apparaît en haut des résultats\n' +
          '• Badge "Premium" visible sur votre annonce\n' +
          '• Plus de visibilité auprès des acheteurs',
        [
          { text: 'Non', style: 'cancel', onPress: () => resolve(false) },
          {
            text: 'Payer 2 000 FCFA',
            style: 'default',
            onPress: async () => {
              // Simulation d'appel à la passerelle Mobile Money
              await new Promise((r) => setTimeout(r, 1500));
              resolve(true);
            },
          },
        ]
      );
    });
  };

  // ---------------------------------------------------------------
  // Soumission du formulaire
  // ---------------------------------------------------------------
  const handleSubmit = async () => {
    // --- Validations ---
    if (!titre.trim()) {
      Alert.alert('Champ requis', 'Veuillez entrer un titre pour votre annonce.');
      return;
    }
    if (!typeBrique) {
      Alert.alert('Champ requis', 'Veuillez sélectionner un type de brique.');
      return;
    }
    const qte = parseInt(quantite, 10);
    if (!qte || qte <= 0) {
      Alert.alert('Champ requis', 'Veuillez entrer une quantité valide (supérieure à 0).');
      return;
    }
    const prix = parseFloat(prixUnitaire);
    if (!prix || prix < 0) {
      Alert.alert('Champ requis', 'Veuillez entrer un prix unitaire valide.');
      return;
    }
    if (!ville) {
      Alert.alert('Champ requis', 'Veuillez sélectionner une ville.');
      return;
    }
    if (!quartier) {
      Alert.alert('Champ requis', 'Veuillez sélectionner un quartier.');
      return;
    }

    setSubmitting(true);

    try {
      // 1. Upload de l'image si sélectionnée
      let imageUrl = null;
      if (imageUri) {
        imageUrl = await uploadImage(imageUri);
      }

      // 2. Gestion du Premium
      let premiumActif = false;
      let premiumExpireAt = null;

      if (isPremium) {
        const paiementOk = await simulatePremiumPayment();
        if (paiementOk) {
          premiumActif = true;
          // Premium valable 30 jours
          premiumExpireAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        } else {
          // L'utilisateur a annulé le paiement premium
          setIsPremium(false);
          setSubmitting(false);
          return;
        }
      }

      // 3. Insertion de l'annonce dans Supabase
      const { data: annonce, error: insertError } = await supabase
        .from('annonces')
        .insert({
          vendeur_id: user.id,
          titre: titre.trim(),
          type_brique: typeBrique,
          quantite: qte,
          prix_unitaire: prix,
          description: description.trim() || null,
          quartier: quartier,
          ville: ville,
          is_premium: premiumActif,
          premium_expires_at: premiumExpireAt,
          is_verified: false, // En attente de vérification par l'admin
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // 4. Succès
      Alert.alert(
        '✅ Annonce publiée !',
        `Votre annonce "${titre}" a été publiée avec succès.\n\n` +
          `Elle est en attente de vérification par notre équipe.\n` +
          (premiumActif
            ? '⭐ L\'option Premium est active pour 30 jours.\n'
            : '') +
          `\n🧱 ${qte} unités • ${prix.toLocaleString('fr-FR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          })} FCFA/unité`,
        [
          {
            text: 'Voir mes annonces',
            onPress: () => router.replace('/(tabs)/mes-annonces'),
          },
          {
            text: 'Ajouter une autre',
            onPress: () => {
              // Réinitialiser le formulaire
              setTitre('');
              setTypeBrique('');
              setQuantite('');
              setPrixUnitaire('');
              setVille('');
              setQuartier('');
              setDescription('');
              setIsPremium(false);
              setImageUri(null);
              setSubmitting(false);
            },
          },
        ]
      );
    } catch (err) {
      console.error('Erreur lors de la création de l\'annonce :', err.message);
      Alert.alert('Erreur', 'Impossible de publier l\'annonce. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------------------------------------------------------
  // Rendu d'un sélecteur personnalisé (bouton + options)
  // ---------------------------------------------------------------
  const renderPicker = (label, value, options, isOpen, onToggle, onSelect, placeholder) => (
    <View style={styles.pickerGroup}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.pickerButton} onPress={onToggle} activeOpacity={0.8}>
        <Text style={[styles.pickerText, !value && styles.pickerPlaceholder]}>
          {value || placeholder}
        </Text>
        <Text style={styles.pickerArrow}>{isOpen ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {isOpen && (
        <View style={styles.pickerOptions}>
          <ScrollView
            style={styles.pickerOptionsScroll}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {options.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.pickerOption, value === opt && styles.pickerOptionSelected]}
                onPress={() => {
                  onSelect(opt);
                  onToggle();
                }}
              >
                <Text
                  style={[
                    styles.pickerOptionText,
                    value === opt && styles.pickerOptionTextSelected,
                  ]}
                >
                  {opt}
                </Text>
                {value === opt && <Text style={styles.pickerCheck}>✓</Text>}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  // ---------------------------------------------------------------
  // État de chargement initial
  // ---------------------------------------------------------------
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={Colors.primary} />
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

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* ---------- En-tête ---------- */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
            <Text style={styles.headerBackText}>← Retour</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Nouvelle annonce</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {/* ---------- Image ---------- */}
          <View style={styles.imageSection}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.previewImage} />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Text style={styles.imagePlaceholderIcon}>📸</Text>
                <Text style={styles.imagePlaceholderText}>Ajouter une photo</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.imageButton}
              onPress={handlePickImage}
              disabled={imageUploading}
              activeOpacity={0.8}
            >
              {imageUploading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.imageButtonText}>
                  {imageUri ? 'Changer l\'image' : 'Sélectionner une image'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* ---------- Formulaire ---------- */}
          <View style={styles.formSection}>
            {/* Titre */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Titre de l'annonce</Text>
              <TextInput
                style={styles.input}
                value={titre}
                onChangeText={setTitre}
                placeholder="Ex: Briques de qualité pour construction"
                placeholderTextColor={Colors.textLight}
                editable={!submitting}
              />
            </View>

            {/* Type de brique */}
            {renderPicker(
              'Type de brique',
              typeBrique,
              TYPES_BRIQUE,
              showTypePicker,
              () => {
                setShowTypePicker(!showTypePicker);
                setShowVillePicker(false);
                setShowQuartierPicker(false);
              },
              setTypeBrique,
              'Sélectionnez un type'
            )}

            {/* Quantité et Prix */}
            <View style={styles.row}>
              <View style={[styles.inputGroup, styles.halfInput]}>
                <Text style={styles.label}>Quantité disponible</Text>
                <TextInput
                  style={styles.input}
                  value={quantite}
                  onChangeText={(text) => setQuantite(text.replace(/[^0-9]/g, ''))}
                  placeholder="Ex: 5000"
                  placeholderTextColor={Colors.textLight}
                  keyboardType="number-pad"
                  editable={!submitting}
                />
              </View>
              <View style={[styles.inputGroup, styles.halfInput]}>
                <Text style={styles.label}>Prix unitaire (FCFA)</Text>
                <TextInput
                  style={styles.input}
                  value={prixUnitaire}
                  onChangeText={(text) => setPrixUnitaire(text.replace(/[^0-9]/g, ''))}
                  placeholder="Ex: 250"
                  placeholderTextColor={Colors.textLight}
                  keyboardType="number-pad"
                  editable={!submitting}
                />
              </View>
            </View>

            {/* Ville */}
            {renderPicker(
              'Ville',
              ville,
              VILLES,
              showVillePicker,
              () => {
                setShowVillePicker(!showVillePicker);
                setShowTypePicker(false);
                setShowQuartierPicker(false);
              },
              (v) => {
                setVille(v);
                setQuartier(''); // Réinitialiser le quartier quand la ville change
              },
              'Sélectionnez une ville'
            )}

            {/* Quartier */}
            {ville && renderPicker(
              'Quartier',
              quartier,
              QUARTIERS_PAR_VILLE[ville] || ['Autre quartier'],
              showQuartierPicker,
              () => {
                setShowQuartierPicker(!showQuartierPicker);
                setShowTypePicker(false);
                setShowVillePicker(false);
              },
              setQuartier,
              'Sélectionnez un quartier'
            )}

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description (optionnelle)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Décrivez vos briques, leur qualité, etc."
                placeholderTextColor={Colors.textLight}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                editable={!submitting}
              />
            </View>

            {/* ---------- Option Premium ---------- */}
            <View style={styles.premiumSection}>
              <TouchableOpacity
                style={styles.premiumCheckbox}
                onPress={() => setIsPremium(!isPremium)}
                activeOpacity={0.8}
                disabled={submitting}
              >
                <View
                  style={[
                    styles.checkbox,
                    isPremium && styles.checkboxChecked,
                  ]}
                >
                  {isPremium && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <View style={styles.premiumTextContainer}>
                  <Text style={styles.premiumTitle}>
                    ⭐ Mettre mon annonce en Premium
                  </Text>
                  <Text style={styles.premiumPrice}>2 000 FCFA (30 jours)</Text>
                  <Text style={styles.premiumDesc}>
                    Votre annonce apparaîtra en haut des résultats avec un badge
                    Premium pour plus de visibilité.
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* ---------- Bouton de soumission ---------- */}
            <TouchableOpacity
              style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <View style={styles.submitLoadingRow}>
                  <ActivityIndicator color={Colors.white} size="small" />
                  <Text style={styles.submitButtonText}>Publication en cours...</Text>
                </View>
              ) : (
                <Text style={styles.submitButtonText}>Publier l'annonce</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  flex: {
    flex: 1,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // --- Header ---
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerBack: {
    paddingRight: 12,
  },
  headerBackText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.white,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  headerSpacer: {
    width: 60,
  },

  // --- Scroll ---
  scrollContent: {
    paddingBottom: 40,
  },

  // --- Image ---
  imageSection: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    marginBottom: 12,
  },
  imagePlaceholder: {
    width: '100%',
    height: 160,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  imagePlaceholderIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  imagePlaceholderText: {
    fontSize: 14,
    color: Colors.textLight,
    fontWeight: '500',
  },
  imageButton: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    minWidth: 200,
    alignItems: 'center',
  },
  imageButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },

  // --- Formulaire ---
  formSection: {
    paddingHorizontal: 20,
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textDark,
    marginLeft: 2,
  },
  input: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.textDark,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },

  // --- Picker personnalisé ---
  pickerGroup: {
    gap: 6,
    zIndex: 10,
  },
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  pickerText: {
    fontSize: 15,
    color: Colors.textDark,
  },
  pickerPlaceholder: {
    color: Colors.textLight,
  },
  pickerArrow: {
    fontSize: 12,
    color: Colors.textLight,
  },
  pickerOptions: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    maxHeight: 200,
    overflow: 'hidden',
    marginTop: 2,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  pickerOptionsScroll: {
    maxHeight: 200,
  },
  pickerOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  pickerOptionSelected: {
    backgroundColor: '#FFF5F0',
  },
  pickerOptionText: {
    fontSize: 15,
    color: Colors.textDark,
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
    fontWeight: '600',
  },
  pickerCheck: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '700',
  },

  // --- Premium ---
  premiumSection: {
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.premium,
    padding: 14,
    marginTop: 4,
  },
  premiumCheckbox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
    backgroundColor: Colors.white,
  },
  checkboxChecked: {
    backgroundColor: Colors.premium,
    borderColor: Colors.premium,
  },
  checkmark: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  premiumTextContainer: {
    flex: 1,
  },
  premiumTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textDark,
    marginBottom: 2,
  },
  premiumPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.premium,
    marginBottom: 4,
  },
  premiumDesc: {
    fontSize: 12,
    color: Colors.textLight,
    lineHeight: 17,
  },

  // --- Bouton de soumission ---
  submitButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    marginTop: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.white,
  },
  submitLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});