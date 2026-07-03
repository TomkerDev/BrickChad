// ============================================================
// BrickChad - Layout d'administration PC
// Vérification du rôle admin + sidebar sombre (web)
// ============================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  ScrollView,
} from 'react-native';
import { Stack, Slot, router, usePathname } from 'expo-router';
import { supabase } from '../../supabase';
import Colors from '../../constants/Colors';

// ---------------------------------------------------------------
// Données de la navigation sidebar
// ---------------------------------------------------------------
const SIDEBAR_ITEMS = [
  {
    section: 'Général',
    items: [
      { label: 'Tableau de bord', icon: '📊', route: '/admin' },
      { label: 'Annonces', icon: '🧱', route: '/admin/annonces' },
      { label: 'Utilisateurs', icon: '👥', route: '/admin/utilisateurs' },
    ],
  },
  {
    section: 'Gestion',
    items: [
      { label: 'Transactions', icon: '💳', route: '/admin/transactions' },
      { label: 'Publicités', icon: '📢', route: '/admin/publicites' },
      { label: 'Premium', icon: '⭐', route: '/admin/premium' },
    ],
  },
  {
    section: 'Système',
    items: [
      { label: 'Notifications', icon: '🔔', route: '/admin/notifications' },
      { label: 'Paramètres', icon: '⚙️', route: '/admin/parametres' },
    ],
  },
];

// ---------------------------------------------------------------
// Composant : Sidebar de navigation
// ---------------------------------------------------------------
const Sidebar = ({ currentRoute }) => {
  return (
    <View style={styles.sidebar}>
      {/* Logo / Titre */}
      <View style={styles.sidebarHeader}>
        <Text style={styles.sidebarLogo}>🧱</Text>
        <Text style={styles.sidebarTitle}>BrickChad</Text>
        <Text style={styles.sidebarSubtitle}>Administration</Text>
      </View>

      {/* Navigation */}
      <ScrollView
        style={styles.sidebarNav}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sidebarNavContent}
      >
        {SIDEBAR_ITEMS.map((section) => (
          <View key={section.section} style={styles.sidebarSection}>
            <Text style={styles.sidebarSectionTitle}>{section.section}</Text>
            {section.items.map((item) => {
              const isActive = currentRoute === item.route;
              return (
                <TouchableOpacity
                  key={item.route}
                  style={[
                    styles.sidebarItem,
                    isActive && styles.sidebarItemActive,
                  ]}
                  onPress={() => router.push(item.route)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.sidebarItemIcon}>{item.icon}</Text>
                  <Text
                    style={[
                      styles.sidebarItemLabel,
                      isActive && styles.sidebarItemLabelActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {/* Bouton retour à l'accueil */}
      <View style={styles.sidebarFooter}>
        <TouchableOpacity
          style={styles.sidebarFooterButton}
          onPress={() => router.replace('/(tabs)')}
          activeOpacity={0.7}
        >
          <Text style={styles.sidebarFooterIcon}>🏠</Text>
          <Text style={styles.sidebarFooterText}>Retour à l'accueil</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.sidebarLogoutButton}
          onPress={async () => {
            await supabase.auth.signOut();
            router.replace('/(auth)/login');
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.sidebarLogoutIcon}>🚪</Text>
          <Text style={styles.sidebarLogoutText}>Déconnexion</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ---------------------------------------------------------------
// Layout d'administration
// ---------------------------------------------------------------
export default function AdminLayout() {
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState(null);
  const currentRoute = usePathname();

  // ---------------------------------------------------------------
  // Vérification du rôle admin
  // ---------------------------------------------------------------
  const checkAdminRole = useCallback(async () => {
    try {
      // 1. Vérifier l'utilisateur connecté
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData?.user) {
        router.replace('/(auth)/login');
        return;
      }

      // 2. Récupérer le profil et vérifier le rôle
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

      if (profileError) {
        console.error('Erreur récupération profil :', profileError.message);
        router.replace('/(tabs)');
        return;
      }

      setProfile(profileData);

      // 3. Vérifier le rôle admin
      if (profileData.role !== 'admin') {
        // Rediriger vers l'accueil si pas admin
        router.replace('/(tabs)');
        return;
      }

      setIsAdmin(true);
    } catch (err) {
      console.error('Erreur vérification admin :', err);
      router.replace('/(tabs)');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkAdminRole();
  }, [checkAdminRole]);

  // ---------------------------------------------------------------
  // État de vérification
  // ---------------------------------------------------------------
  if (checking) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Vérification des accès...</Text>
      </View>
    );
  }

  // ---------------------------------------------------------------
  // Si pas admin, ne rien afficher (la redirection est déjà faite)
  // ---------------------------------------------------------------
  if (!isAdmin) {
    return null;
  }

  // ---------------------------------------------------------------
  // Rendu : Mobile (Stack classique)
  // ---------------------------------------------------------------
  if (Platform.OS !== 'web') {
    return (
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: Colors.primary },
          headerTintColor: Colors.white,
          headerTitleStyle: { fontWeight: '700' },
        }}
      />
    );
  }

  // ---------------------------------------------------------------
  // Rendu : Web (Sidebar + Slot)
  // ---------------------------------------------------------------
  return (
    <View style={styles.webContainer}>
      {/* Sidebar fixe à gauche */}
      <Sidebar currentRoute={currentRoute} />

      {/* Zone de contenu principal à droite */}
      <View style={styles.mainContent}>
        {/* Barre d'en-tête web */}
        <View style={styles.webHeader}>
          <View style={styles.webHeaderLeft}>
            <Text style={styles.webHeaderTitle}>
              {getPageTitle(currentRoute)}
            </Text>
          </View>
          <View style={styles.webHeaderRight}>
            <View style={styles.adminBadge}>
              <Text style={styles.adminBadgeText}>Admin</Text>
            </View>
            {profile && (
              <Text style={styles.adminName}>{profile.full_name}</Text>
            )}
          </View>
        </View>

        {/* Contenu de la page */}
        <View style={styles.webContent}>
          <Slot />
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------
// Fonction utilitaire : titre de page
// ---------------------------------------------------------------
const getPageTitle = (route) => {
  const allItems = SIDEBAR_ITEMS.flatMap((s) => s.items);
  const found = allItems.find((item) => item.route === route);
  return found?.label || 'Administration';
};

// ---------------------------------------------------------------
// Styles
// ---------------------------------------------------------------
const SIDEBAR_WIDTH = 260;

const styles = StyleSheet.create({
  // --- Loading ---
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: Colors.textLight,
  },

  // --- Web Container ---
  webContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.background,
  },

  // --- Sidebar ---
  sidebar: {
    width: SIDEBAR_WIDTH,
    backgroundColor: '#1E293B',
    flexDirection: 'column',
    position: 'fixed',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 100,
  },
  sidebarHeader: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  sidebarLogo: {
    fontSize: 32,
    marginBottom: 8,
  },
  sidebarTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.white,
  },
  sidebarSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '500',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  // --- Navigation ---
  sidebarNav: {
    flex: 1,
  },
  sidebarNavContent: {
    paddingVertical: 16,
  },
  sidebarSection: {
    marginBottom: 8,
  },
  sidebarSectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.35)',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginHorizontal: 8,
    borderRadius: 10,
    gap: 12,
  },
  sidebarItemActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  sidebarItemIcon: {
    fontSize: 18,
    width: 24,
    textAlign: 'center',
  },
  sidebarItemLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.7)',
  },
  sidebarItemLabelActive: {
    color: Colors.white,
    fontWeight: '600',
  },

  // --- Footer sidebar ---
  sidebarFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  sidebarFooterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 10,
  },
  sidebarFooterIcon: {
    fontSize: 16,
  },
  sidebarFooterText: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.6)',
  },
  sidebarLogoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 10,
  },
  sidebarLogoutIcon: {
    fontSize: 16,
  },
  sidebarLogoutText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#EF4444',
  },

  // --- Main Content ---
  mainContent: {
    flex: 1,
    marginLeft: SIDEBAR_WIDTH,
    flexDirection: 'column',
  },

  // --- Web Header ---
  webHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  webHeaderLeft: {},
  webHeaderTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textDark,
  },
  webHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adminBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  adminBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.premium,
  },
  adminName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textDark,
  },

  // --- Web Content ---
  webContent: {
    flex: 1,
    overflowY: 'auto',
    padding: 28,
  },
});