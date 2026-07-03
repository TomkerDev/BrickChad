// ============================================================
// BrickChad - Profil utilisateur
// Affiche et modifie les informations du profil
// Permet de changer de rôle
// ============================================================
import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity,
  SafeAreaView, StatusBar, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { updateProfile, changeUserRole } from '../../services/profiles';
import Colors from '../../constants/Colors';

const ROLES = [
  { key: 'acheteur', label: 'Acheteur', icon: '🛒', desc: 'Parcourir et acheter des briques' },
  { key: 'vendeur', label: 'Vendeur', icon: '🧱', desc: 'Vendre mes briques' },
];

export default function ProfileScreen() {
  const { user, profile, loading: authLoading, signOut, refreshProfile } = useAuth();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [showRolePicker, setShowRolePicker] = useState(false);

  // ---------------------------------------------------------------
  // Sauvegarder les modifications
  // ---------------------------------------------------------------
  const handleSave = useCallback(async () => {
    if (!fullName.trim()) {
      Alert.alert('Champ requis', 'Le nom ne peut pas être vide.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile(user.id, {
        full_name: fullName.trim(),
        phone: phone.trim() || null,
      });

      await refreshProfile();
      setEditing(false);
      Alert.alert('✅ Profil mis à jour', 'Vos informations ont été enregistrées.');
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally {
      setSaving(false);
    }
  }, [user, fullName, phone, refreshProfile]);

  // ---------------------------------------------------------------
  // Changer de rôle
  // ---------------------------------------------------------------
  const handleRoleChange = useCallback(async (newRole) => {
    if (newRole === profile?.role) {
      setShowRolePicker(false);
      return;
    }

    Alert.alert(
      'Changer de rôle',
      `Souhaitez-vous passer en mode "${ROLES.find(r => r.key === newRole)?.label}" ?\n\nVous pourrez revenir à tout moment.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Changer',
          onPress: async () => {
            try {
              await changeUserRole(user.id, newRole);
              await refreshProfile();
              setShowRolePicker(false);
              Alert.alert('✅ Rôle changé', `Vous êtes maintenant en mode ${ROLES.find(r => r.key === newRole)?.label}.`);
              // Rediriger vers le bon dashboard
              router.replace('/(tabs)');
            } catch (err) {
              Alert.alert('Erreur', err.message);
            }
          },
        },
      ]
    );
  }, [user, profile, refreshProfile]);

  // ---------------------------------------------------------------
  // Déconnexion
  // ---------------------------------------------------------------
  const handleLogout = useCallback(() => {
    Alert.alert('Déconnexion', 'Êtes-vous sûr de vouloir vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: signOut },
    ]);
  }, [signOut]);

  if (authLoading || !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {profile.full_name?.charAt(0)?.toUpperCase() || '👤'}
            </Text>
          </View>
          <Text style={styles.avatarName}>{profile.full_name || 'Utilisateur'}</Text>
          <Text style={styles.avatarEmail}>{profile.email || 'Email non renseigné'}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>
              {ROLES.find(r => r.key === profile.role)?.icon} {ROLES.find(r => r.key === profile.role)?.label || profile.role}
            </Text>
          </View>
        </View>

        {/* Informations */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informations personnelles</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nom complet</Text>
            <TextInput
              style={[styles.input, !editing && styles.inputReadOnly]}
              value={fullName}
              onChangeText={setFullName}
              editable={editing && !saving}
              placeholder="Votre nom"
              placeholderTextColor={Colors.textLight}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Téléphone</Text>
            <TextInput
              style={[styles.input, !editing && styles.inputReadOnly]}
              value={phone}
              onChangeText={setPhone}
              editable={editing && !saving}
              placeholder="+235 XX XX XX XX"
              placeholderTextColor={Colors.textLight}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, styles.inputReadOnly]}
              value={profile.email || ''}
              editable={false}
            />
          </View>

          {editing ? (
            <View style={styles.editActions}>
              <TouchableOpacity
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? <ActivityIndicator color={Colors.white} size="small" /> : <Text style={styles.saveButtonText}>Enregistrer</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelButton} onPress={() => { setEditing(false); setFullName(profile.full_name); setPhone(profile.phone || ''); }}>
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.editButton} onPress={() => setEditing(true)}>
              <Text style={styles.editButtonText}>✏️ Modifier le profil</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Rôle */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Mon rôle</Text>
          <Text style={styles.sectionDesc}>Changez de rôle pour basculer entre acheteur et vendeur.</Text>

          <View style={styles.roleSelector}>
            {ROLES.map((role) => {
              const isActive = profile.role === role.key;
              return (
                <TouchableOpacity
                  key={role.key}
                  style={[styles.roleCard, isActive && styles.roleCardActive]}
                  onPress={() => {
                    if (!isActive) handleRoleChange(role.key);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.roleIcon}>{role.icon}</Text>
                  <Text style={[styles.roleLabel, isActive && styles.roleLabelActive]}>{role.label}</Text>
                  <Text style={styles.roleDesc}>{role.desc}</Text>
                  {isActive && <Text style={styles.roleCheck}>✓ Actif</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutButtonText}>🚪 Se déconnecter</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingBottom: 32 },
  avatarSection: { alignItems: 'center', paddingVertical: 28, backgroundColor: Colors.primary },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { fontSize: 32, fontWeight: '800', color: Colors.white },
  avatarName: { fontSize: 20, fontWeight: '700', color: Colors.white },
  avatarEmail: { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  roleBadge: { marginTop: 10, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20 },
  roleBadgeText: { fontSize: 13, fontWeight: '600', color: Colors.white },
  section: { marginHorizontal: 16, marginTop: 20, backgroundColor: Colors.white, borderRadius: 16, padding: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.textDark, marginBottom: 4 },
  sectionDesc: { fontSize: 13, color: Colors.textLight, marginBottom: 14 },
  inputGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: Colors.textDark, marginBottom: 6 },
  input: { backgroundColor: Colors.background, borderWidth: 1.5, borderColor: Colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: Colors.textDark },
  inputReadOnly: { backgroundColor: '#F1F5F9', color: Colors.textLight },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  saveButton: { flex: 1, backgroundColor: Colors.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', minHeight: 48 },
  saveButtonDisabled: { opacity: 0.7 },
  saveButtonText: { fontSize: 15, fontWeight: '700', color: Colors.white },
  cancelButton: { flex: 1, backgroundColor: Colors.background, paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  cancelButtonText: { fontSize: 15, fontWeight: '600', color: Colors.textLight },
  editButton: { backgroundColor: Colors.secondary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  editButtonText: { fontSize: 15, fontWeight: '600', color: Colors.white },
  roleSelector: { flexDirection: 'row', gap: 12 },
  roleCard: { flex: 1, backgroundColor: Colors.background, borderRadius: 14, padding: 16, alignItems: 'center', borderWidth: 2, borderColor: Colors.border },
  roleCardActive: { borderColor: Colors.primary, backgroundColor: '#FFF5F0' },
  roleIcon: { fontSize: 28, marginBottom: 8 },
  roleLabel: { fontSize: 14, fontWeight: '700', color: Colors.textDark, marginBottom: 4 },
  roleLabelActive: { color: Colors.primary },
  roleDesc: { fontSize: 11, color: Colors.textLight, textAlign: 'center', lineHeight: 15 },
  roleCheck: { fontSize: 12, fontWeight: '700', color: Colors.primary, marginTop: 6 },
  logoutButton: { backgroundColor: '#FEF2F2', paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#FECACA' },
  logoutButtonText: { fontSize: 15, fontWeight: '600', color: Colors.error },
});