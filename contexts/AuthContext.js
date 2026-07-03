// ============================================================
// BrickChad - Contexte d'authentification global
// Fournit l'utilisateur, la session et les fonctions d'auth
// à toute l'application via React Context
// ============================================================
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { router } from 'expo-router';
import { supabase } from '../supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ---------------------------------------------------------------
// Création du contexte
// ---------------------------------------------------------------
const AuthContext = createContext({
  user: null,
  session: null,
  profile: null,
  loading: true,
  isAuthenticated: false,
  isAdmin: false,
  isVendeur: false,
  isAcheteur: false,
  signIn: async () => {},
  signOut: async () => {},
  refreshProfile: async () => {},
});

// ---------------------------------------------------------------
// Hook personnalisé pour accéder au contexte
// ---------------------------------------------------------------
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé à l\'intérieur d\'un AuthProvider');
  }
  return context;
};

// ---------------------------------------------------------------
// Provider du contexte
// ---------------------------------------------------------------
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // ---------------------------------------------------------------
  // Récupération du profil utilisateur depuis la table profiles
  // ---------------------------------------------------------------
  const fetchProfile = useCallback(async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        // Si le profil n'existe pas encore (première connexion)
        if (error.code === 'PGRST116') {
          setProfile(null);
          return null;
        }
        throw error;
      }

      setProfile(data);
      return data;
    } catch (err) {
      console.error('Erreur récupération profil :', err.message);
      return null;
    }
  }, []);

  // ---------------------------------------------------------------
  // Rafraîchissement du profil (après mise à jour)
  // ---------------------------------------------------------------
  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  // ---------------------------------------------------------------
  // Déconnexion
  // ---------------------------------------------------------------
  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      await AsyncStorage.multiRemove(['onboarding_role', 'onboarding_completed']);
      setUser(null);
      setSession(null);
      setProfile(null);
      router.replace('/(auth)/login');
    } catch (err) {
      console.error('Erreur déconnexion :', err.message);
    }
  }, []);

  // ---------------------------------------------------------------
  // Initialisation : écouter les changements d'auth
  // ---------------------------------------------------------------
  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      try {
        // 1. Récupérer la session existante
        const { data: { session: currentSession } } = await supabase.auth.getSession();

        if (!mounted) return;

        if (currentSession?.user) {
          setSession(currentSession);
          setUser(currentSession.user);
          await fetchProfile(currentSession.user.id);
        }
      } catch (err) {
        console.error('Erreur initialisation auth :', err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initialize();

    // 2. Écouter les changements en temps réel
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!mounted) return;

        console.log('Auth event:', event);

        if (event === 'SIGNED_IN' && newSession?.user) {
          setSession(newSession);
          setUser(newSession.user);
          await fetchProfile(newSession.user.id);
        } else if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setProfile(null);
        } else if (event === 'TOKEN_REFRESHED') {
          setSession(newSession);
        }
      }
    );

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [fetchProfile]);

  // ---------------------------------------------------------------
  // Valeurs dérivées
  // ---------------------------------------------------------------
  const value = {
    user,
    session,
    profile,
    loading,
    isAuthenticated: !!user,
    isAdmin: profile?.role === 'admin',
    isVendeur: profile?.role === 'vendeur',
    isAcheteur: profile?.role === 'acheteur',
    signIn: supabase.auth.signInWithOtp,
    signOut,
    refreshProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;