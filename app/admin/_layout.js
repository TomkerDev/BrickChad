// ============================================================
// BrickChad - Layout d'administration PC
// Vérification du rôle admin via AuthContext + sidebar sombre
// ============================================================
import React, { useEffect } from 'react';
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
import { useAuth } from '../../contexts/AuthContext';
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
// Composant : Sidebar
// ---------------------------------------------------------------
const Sidebar = ({ currentRoute, onLogout }) => (
  <View style={styles.sidebar}>
    <View style={styles.sidebarHeader}>
      <Text style={styles.sidebarLogo}>🧱</Text>
      <Text style={styles.sidebarTitle}>BrickChad</Text>
      <Text style={styles.sidebarSubtitle}>Administration</Text>
    </View>

    <ScrollView style={styles.sidebarNav} showsVerticalScrollIndicator={false} contentContainerStyle={styles.sidebarNavContent}>
      {SIDEBAR_ITEMS.map((section) => (
        <View key={section.section} style={styles.sidebarSection}>
          <Text style={styles.sidebarSectionTitle}>{section.section}</Text>
          {section.items.map((item) => {
            const isActive = currentRoute === item.route;
            return (
              <TouchableOpacity
                key={item.route}
                style={[styles.sidebarItem, isActive && styles.sidebarItemActive]}
                onPress={() => router.push(item.route)}
                activeOpacity={0.7}
              >
                <Text style={styles.sidebarItemIcon}>{item.icon}</Text>
                <Text style={[styles.sidebarItemLabel, isActive && styles.sidebarItemLabelActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </ScrollView>

    <View style={styles.sidebarFooter}>
      <TouchableOpacity style={styles.sidebarFooterButton} onPress={() => router.replace('/(tabs)')} activeOpacity={0.7}>
        <Text style={styles.sidebarFooterIcon}>🏠</Text>
        <Text style={styles.sidebarFooterText}>Retour à l'accueil</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.sidebarLogoutButton} onPress={onLogout} activeOpacity={0.7}>
        <Text style={styles.sidebarLogoutIcon}>🚪</Text>
        <Text style={styles.sidebarLogoutText}>Déconnexion</Text>
      </TouchableOpacity>
    </View>
  </View>
);

// ---------------------------------------------------------------
// Layout d'administration
// ---------------------------------------------------------------
export default function AdminLayout() {
  const { isAdmin, loading, profile, signOut } = useAuth();
  const currentRoute = usePathname();

  // Redirection si pas admin
  useEffect(() => {
    if (!loading && !isAdmin) {
      router.replace('/(tabs)');
    }
  }, [loading, isAdmin]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Vérification des accès...</Text>
      </View>
    );
  }

  if (!isAdmin) return null;

  // Mobile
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

  // Web : Sidebar + Slot
  return (
    <View style={styles.webContainer}>
      <Sidebar currentRoute={currentRoute} onLogout={signOut} />

      <View style={styles.mainContent}>
        <View style={styles.webHeader}>
          <View style={styles.webHeaderLeft}>
            <Text style={styles.webHeaderTitle}>{getPageTitle(currentRoute)}</Text>
          </View>
          <View style={styles.webHeaderRight}>
            <View style={styles.adminBadge}><Text style={styles.adminBadgeText}>Admin</Text></View>
            {profile && <Text style={styles.adminName}>{profile.full_name}</Text>}
          </View>
        </View>
        <View style={styles.webContent}>
          <Slot />
        </View>
      </View>
    </View>
  );
}

const getPageTitle = (route) => {
  const allItems = SIDEBAR_ITEMS.flatMap((s) => s.items);
  return allItems.find((item) => item.route === route)?.label || 'Administration';
};

const SIDEBAR_WIDTH = 260;

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  loadingText: { marginTop: 12, fontSize: 15, color: Colors.textLight },
  webContainer: { flex: 1, flexDirection: 'row', backgroundColor: Colors.background },
  sidebar: { width: SIDEBAR_WIDTH, backgroundColor: '#1E293B', flexDirection: 'column', position: 'fixed', left: 0, top: 0, bottom: 0, zIndex: 100 },
  sidebarHeader: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  sidebarLogo: { fontSize: 32, marginBottom: 8 },
  sidebarTitle: { fontSize: 22, fontWeight: '800', color: Colors.white },
  sidebarSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.5)', fontWeight: '500', marginTop: 2, textTransform: 'uppercase', letterSpacing: 1 },
  sidebarNav: { flex: 1 },
  sidebarNavContent: { paddingVertical: 16 },
  sidebarSection: { marginBottom: 8 },
  sidebarSectionTitle: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: 1.5, paddingHorizontal: 20, paddingVertical: 8 },
  sidebarItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, marginHorizontal: 8, borderRadius: 10, gap: 12 },
  sidebarItemActive: { backgroundColor: 'rgba(255,255,255,0.1)' },
  sidebarItemIcon: { fontSize: 18, width: 24, textAlign: 'center' },
  sidebarItemLabel: { fontSize: 14, fontWeight: '500', color: 'rgba(255,255,255,0.7)' },
  sidebarItemLabelActive: { color: Colors.white, fontWeight: '600' },
  sidebarFooter: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  sidebarFooterButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, gap: 10 },
  sidebarFooterIcon: { fontSize: 16 },
  sidebarFooterText: { fontSize: 13, fontWeight: '500', color: 'rgba(255,255,255,0.6)' },
  sidebarLogoutButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, gap: 10 },
  sidebarLogoutIcon: { fontSize: 16 },
  sidebarLogoutText: { fontSize: 13, fontWeight: '500', color: '#EF4444' },
  mainContent: { flex: 1, marginLeft: SIDEBAR_WIDTH, flexDirection: 'column' },
  webHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 28, paddingVertical: 16, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  webHeaderTitle: { fontSize: 20, fontWeight: '700', color: Colors.textDark },
  webHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  adminBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  adminBadgeText: { fontSize: 11, fontWeight: '700', color: Colors.premium },
  adminName: { fontSize: 14, fontWeight: '600', color: Colors.textDark },
  webContent: { flex: 1, overflowY: 'auto', padding: 28 },
});