// ============================================================
// BrickChad - Client Supabase
// Initialisation avec persistance de session via AsyncStorage
// ============================================================
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// -------------------------------
// Variables d'environnement
// Remplace ces valeurs par celles de ton projet Supabase
// -------------------------------
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'YOUR_ANON_KEY';

// -------------------------------
// Configuration du client Supabase
// -------------------------------
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,                          // Persistance de la session
    autoRefreshToken: true,                         // Rafraîchit automatiquement le token
    persistSession: true,                           // Garde la session au redémarrage
    detectSessionInUrl: false,                      // Désactivé pour les apps mobiles (pas de deep link)
  },
});

// -------------------------------
// Hook utilitaire pour récupérer la session
// -------------------------------
export const getCurrentSession = async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.error('Erreur lors de la récupération de la session :', error.message);
    return null;
  }
  return data?.session ?? null;
};

// -------------------------------
// Hook utilitaire pour récupérer l'utilisateur connecté
// -------------------------------
export const getCurrentUser = async () => {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    console.error('Erreur lors de la récupération de l\'utilisateur :', error.message);
    return null;
  }
  return data?.user ?? null;
};

// -------------------------------
// Écouteur d'état d'authentification
// Exemple d'utilisation dans App.js ou _layout.js :
//
// useEffect(() => {
//   const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
//     console.log('Auth event:', event, session);
//   });
//   return () => listener?.subscription.unsubscribe();
// }, []);
// -------------------------------