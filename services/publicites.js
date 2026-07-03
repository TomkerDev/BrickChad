// ============================================================
// BrickChad - Service : Publicités
// Toutes les opérations sur la table publicites
// ============================================================
import { supabase } from '../supabase';

// ---------------------------------------------------------------
// Récupérer les publicités actives
// ---------------------------------------------------------------
export const fetchPublicitesActives = async () => {
  const { data, error } = await supabase
    .from('publicites')
    .select('*')
    .eq('est_actif', true)
    .gt('expire_le', new Date().toISOString())
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Récupérer toutes les publicités (admin)
// ---------------------------------------------------------------
export const fetchAllPublicites = async () => {
  const { data, error } = await supabase
    .from('publicites')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Créer une publicité
// ---------------------------------------------------------------
export const createPublicite = async (publiciteData) => {
  const { data, error } = await supabase
    .from('publicites')
    .insert(publiciteData)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Mettre à jour une publicité
// ---------------------------------------------------------------
export const updatePublicite = async (id, updates) => {
  const { data, error } = await supabase
    .from('publicites')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Supprimer une publicité
// ---------------------------------------------------------------
export const deletePublicite = async (id) => {
  const { error } = await supabase
    .from('publicites')
    .delete()
    .eq('id', id);

  if (error) throw error;
  return true;
};

// ---------------------------------------------------------------
// Upload d'une image publicitaire vers Supabase Storage
// ---------------------------------------------------------------
export const uploadPubliciteImage = async (uri) => {
  if (!uri) return null;

  const response = await fetch(uri);
  const blob = await response.blob();

  const fileExt = uri.split('.').pop() || 'jpg';
  const fileName = `publicites/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from('annonces_images')
    .upload(fileName, blob, {
      contentType: `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`,
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage
    .from('annonces_images')
    .getPublicUrl(fileName);

  return urlData?.publicUrl || null;
};