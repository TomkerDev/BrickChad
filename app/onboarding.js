// ============================================================
// BrickChad - Écran d'onboarding
// Carrousel de présentation avec 3 étapes
// ============================================================
import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Dimensions,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Colors from '../constants/Colors';

const { width, height } = Dimensions.get('window');

// ---------------------------------------------------------------
// Données du carrousel
// ---------------------------------------------------------------
const slides = [
  {
    id: '1',
    icon: '🧱',
    title: 'Achetez & Vendez des Briques',
    subtitle: 'La plateforme N°1 au Tchad',
    description:
      'Connectez directement acheteurs et vendeurs de briques partout au Tchad. Trouvez les meilleurs matériaux pour vos chantiers.',
  },
  {
    id: '2',
    icon: '🚚',
    title: 'Livraison & Logistique Sécurisée',
    subtitle: 'Suivi en temps réel',
    description:
      'Suivez vos commandes en temps réel. Nos transporteurs partenaires assurent une livraison rapide et sécurisée dans toutes les villes du Tchad.',
  },
  {
    id: '3',
    icon: '💳',
    title: 'Paiement 100% Garanti',
    subtitle: 'Moov Money & Konoom',
    description:
      'Payez en toute sécurité via Moov Money ou Konoom. Votre paiement est sécurisé jusqu\'à la confirmation de livraison avec notre code OTP.',
  },
];

// ---------------------------------------------------------------
// Composant : Slide individuelle
// ---------------------------------------------------------------
const Slide = ({ item }) => (
  <View style={styles.slide}>
    <Text style={styles.slideIcon}>{item.icon}</Text>
    <Text style={styles.slideTitle}>{item.title}</Text>
    <Text style={styles.slideSubtitle}>{item.subtitle}</Text>
    <Text style={styles.slideDescription}>{item.description}</Text>
  </View>
);

// ---------------------------------------------------------------
// Écran principal : Onboarding
// ---------------------------------------------------------------
export default function OnboardingScreen() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef(null);
  const isLastSlide = currentIndex === slides.length - 1;

  // ---------------------------------------------------------------
  // Scroll au slide suivant
  // ---------------------------------------------------------------
  const goToNextSlide = () => {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
    }
  };

  // ---------------------------------------------------------------
  // Sauvegarde du rôle et redirection vers la connexion
  // ---------------------------------------------------------------
  const handleRoleSelection = async (role) => {
    try {
      // Sauvegarde temporaire du rôle choisi
      await AsyncStorage.setItem('onboarding_role', role);
      await AsyncStorage.setItem('onboarding_completed', 'true');

      // Redirection vers l'écran de connexion
      router.replace('/login');
    } catch (error) {
      console.error("Erreur lors de l'enregistrement du rôle :", error);
    }
  };

  // ---------------------------------------------------------------
  // Mise à jour de l'index courant au scroll
  // ---------------------------------------------------------------
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setCurrentIndex(viewableItems[0].index);
    }
  }).current;

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 50,
  }).current;

  // ---------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      {/* ---------- Skip button (caché sur la dernière slide) ---------- */}
      {!isLastSlide && (
        <TouchableOpacity
          style={styles.skipButton}
          onPress={() =>
            flatListRef.current?.scrollToIndex({ index: slides.length - 1 })
          }
        >
          <Text style={styles.skipText}>Passer</Text>
        </TouchableOpacity>
      )}

      {/* ---------- Carrousel FlatList ---------- */}
      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={({ item }) => <Slide item={item} />}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        scrollEventThrottle={32}
      />

      {/* ---------- Pagination (indicateurs) ---------- */}
      <View style={styles.pagination}>
        {slides.map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              currentIndex === index
                ? styles.dotActive
                : styles.dotInactive,
            ]}
          />
        ))}
      </View>

      {/* ---------- Boutons d'action ---------- */}
      {!isLastSlide ? (
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.nextButton}
            onPress={goToNextSlide}
            activeOpacity={0.85}
          >
            <Text style={styles.nextButtonText}>Suivant</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.footer}>
          {/* Bouton Acheteur */}
          <TouchableOpacity
            style={[styles.roleButton, styles.buyerButton]}
            onPress={() => handleRoleSelection('acheteur')}
            activeOpacity={0.85}
          >
            <Text style={styles.roleButtonText}>Je veux acheter des briques</Text>
            <Text style={styles.roleButtonIcon}>🛒</Text>
          </TouchableOpacity>

          {/* Bouton Vendeur */}
          <TouchableOpacity
            style={[styles.roleButton, styles.sellerButton]}
            onPress={() => handleRoleSelection('vendeur')}
            activeOpacity={0.85}
          >
            <Text style={styles.roleButtonText}>Je veux vendre mes briques</Text>
            <Text style={styles.roleButtonIcon}>🧱</Text>
          </TouchableOpacity>

          {/* Note de flexibilité */}
          <Text style={styles.flexibleNote}>
            Vous pourrez changer de rôle plus tard dans vos paramètres.
          </Text>
        </View>
      )}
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

  // --- Skip ---
  skipButton: {
    position: 'absolute',
    top: 16,
    right: 20,
    zIndex: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textLight,
  },

  // --- Slide ---
  slide: {
    width,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: height * 0.1,
  },
  slideIcon: {
    fontSize: 80,
    marginBottom: 24,
  },
  slideTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textDark,
    textAlign: 'center',
    marginBottom: 8,
  },
  slideSubtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: 16,
  },
  slideDescription: {
    fontSize: 15,
    lineHeight: 24,
    color: Colors.textLight,
    textAlign: 'center',
    paddingHorizontal: 8,
  },

  // --- Pagination (dots) ---
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginHorizontal: 6,
  },
  dotActive: {
    backgroundColor: Colors.primary,
    width: 28,
    borderRadius: 5,
  },
  dotInactive: {
    backgroundColor: Colors.border,
  },

  // --- Footer ---
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    gap: 12,
  },

  // --- Bouton Suivant ---
  nextButton: {
    backgroundColor: Colors.primary,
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
  nextButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.white,
  },

  // --- Boutons de rôle ---
  roleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 14,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  buyerButton: {
    backgroundColor: Colors.primary,
  },
  sellerButton: {
    backgroundColor: Colors.secondary,
  },
  roleButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  roleButtonIcon: {
    fontSize: 22,
  },

  // --- Note ---
  flexibleNote: {
    fontSize: 12,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: 4,
  },
});