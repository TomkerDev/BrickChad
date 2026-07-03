// ============================================================
// BrickChad - Service : Profils
// Toutes les opérations sur la table profiles
// ============================================================
import { supabase } from '../supabase';

// ---------------------------------------------------------------
// Récupérer un profil par son ID
// ---------------------------------------------------------------
export const fetchProfileById = async (userId) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Mettre à jour un profil
// ---------------------------------------------------------------
export const updateProfile = async (userId, updates) => {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Changer le rôle d'un utilisateur
// ---------------------------------------------------------------
export const changeUserRole = async (userId, newRole) => {
  if (!['acheteur', 'vendeur', 'admin'].includes(newRole)) {
    throw new Error('Rôle invalide');
  }
  return updateProfile(userId, { role: newRole });
};

// ---------------------------------------------------------------
// Récupérer tous les profils (admin)
// ---------------------------------------------------------------
export const fetchAllProfiles = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Compter les utilisateurs par rôle
// ---------------------------------------------------------------
export const countUsersByRole = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('role');

  if (error) throw error;

  const counts = { acheteur: 0, vendeur: 0, admin: 0 };
  (data || []).forEach((p) => {
    if (counts[p.role] !== undefined) counts[p.role]++;
  });

  return counts;
};