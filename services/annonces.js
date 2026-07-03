// ============================================================
// BrickChad - Service : Annonces
// Toutes les opérations CRUD sur la table annonces
// ============================================================
import { supabase } from '../supabase';

// ---------------------------------------------------------------
// Récupérer les annonces vérifiées (pour l'acheteur)
// Les annonces premium apparaissent en premier
// ---------------------------------------------------------------
export const fetchAnnoncesVerifiees = async ({ page = 0, limit = 20 } = {}) => {
  const from = page * limit;
  const to = from + limit - 1;

  const { data, error, count } = await supabase
    .from('annonces')
    .select('*', { count: 'exact' })
    .eq('is_verified', true)
    .order('is_premium', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;
  return { data: data || [], count: count || 0 };
};

// ---------------------------------------------------------------
// Récupérer une annonce par son ID
// ---------------------------------------------------------------
export const fetchAnnonceById = async (id) => {
  const { data, error } = await supabase
    .from('annonces')
    .select('*')
    .eq('id', id)
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Récupérer les annonces d'un vendeur
// ---------------------------------------------------------------
export const fetchAnnoncesByVendeur = async (vendeurId) => {
  const { data, error } = await supabase
    .from('annonces')
    .select('*')
    .eq('vendeur_id', vendeurId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Créer une nouvelle annonce
// ---------------------------------------------------------------
export const createAnnonce = async (annonceData) => {
  const { data, error } = await supabase
    .from('annonces')
    .insert(annonceData)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Mettre à jour une annonce
// ---------------------------------------------------------------
export const updateAnnonce = async (id, updates) => {
  const { data, error } = await supabase
    .from('annonces')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Supprimer une annonce
// ---------------------------------------------------------------
export const deleteAnnonce = async (id) => {
  const { error } = await supabase
    .from('annonces')
    .delete()
    .eq('id', id);

  if (error) throw error;
  return true;
};

// ---------------------------------------------------------------
// Modérer une annonce (valider / rejeter)
// ---------------------------------------------------------------
export const moderateAnnonce = async (id, isVerified) => {
  return updateAnnonce(id, { is_verified: isVerified });
};

// ---------------------------------------------------------------
// Compter les annonces d'un vendeur
// ---------------------------------------------------------------
export const countAnnoncesByVendeur = async (vendeurId) => {
  const { count, error } = await supabase
    .from('annonces')
    .select('*', { count: 'exact', head: true })
    .eq('vendeur_id', vendeurId);

  if (error) throw error;
  return count || 0;
};

// ---------------------------------------------------------------
// Rechercher des annonces (par ville, type, mot-clé)
// ---------------------------------------------------------------
export const searchAnnonces = async ({ query, ville, typeBrique, page = 0, limit = 20 }) => {
  let supabaseQuery = supabase
    .from('annonces')
    .select('*', { count: 'exact' })
    .eq('is_verified', true);

  if (query) {
    supabaseQuery = supabaseQuery.ilike('titre', `%${query}%`);
  }
  if (ville) {
    supabaseQuery = supabaseQuery.eq('ville', ville);
  }
  if (typeBrique) {
    supabaseQuery = supabaseQuery.eq('type_brique', typeBrique);
  }

  const from = page * limit;
  const to = from + limit - 1;

  const { data, error, count } = await supabaseQuery
    .order('is_premium', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;
  return { data: data || [], count: count || 0 };
};