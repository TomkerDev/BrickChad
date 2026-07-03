// ============================================================
// BrickChad - Service : Notifications
// Gestion des notifications push Expo + base de données
// ============================================================
import { supabase } from '../supabase';

// ---------------------------------------------------------------
// Récupérer les notifications d'un utilisateur
// ---------------------------------------------------------------
export const fetchUserNotifications = async (userId) => {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Créer une notification en base
// ---------------------------------------------------------------
export const createNotification = async (userId, titre, message) => {
  const { data, error } = await supabase
    .from('notifications')
    .insert({
      user_id: userId,
      titre,
      message,
      est_lu: false,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

// ---------------------------------------------------------------
// Marquer une notification comme lue
// ---------------------------------------------------------------
export const markNotificationAsRead = async (notificationId) => {
  const { error } = await supabase
    .from('notifications')
    .update({ est_lu: true })
    .eq('id', notificationId);

  if (error) throw error;
  return true;
};

// ---------------------------------------------------------------
// Marquer toutes les notifications comme lues
// ---------------------------------------------------------------
export const markAllNotificationsAsRead = async (userId) => {
  const { error } = await supabase
    .from('notifications')
    .update({ est_lu: true })
    .eq('user_id', userId)
    .eq('est_lu', false);

  if (error) throw error;
  return true;
};

// ---------------------------------------------------------------
// Compter les notifications non lues
// ---------------------------------------------------------------
export const countUnreadNotifications = async (userId) => {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('est_lu', false);

  if (error) throw error;
  return count || 0;
};

// ---------------------------------------------------------------
// Sauvegarder le push token Expo dans le profil
// ---------------------------------------------------------------
export const savePushToken = async (userId, pushToken) => {
  const { error } = await supabase
    .from('profiles')
    .update({ push_token: pushToken })
    .eq('id', userId);

  if (error) throw error;
  return true;
};

// ---------------------------------------------------------------
// Supprimer le push token (déconnexion)
// ---------------------------------------------------------------
export const removePushToken = async (userId) => {
  const { error } = await supabase
    .from('profiles')
    .update({ push_token: null })
    .eq('id', userId);

  if (error) throw error;
  return true;
};

// ---------------------------------------------------------------
// Récupérer tous les tokens push (pour envoi admin)
// ---------------------------------------------------------------
export const fetchAllPushTokens = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, push_token')
    .not('push_token', 'is', null);

  if (error) throw error;
  return data || [];
};

// ---------------------------------------------------------------
// Envoyer une notification push via Expo (Edge Function)
// Nécessite une Supabase Edge Function déployée
// ---------------------------------------------------------------
export const sendPushNotification = async (pushToken, titre, message, data = {}) => {
  if (!pushToken) return;

  const messagePayload = {
    to: pushToken,
    sound: 'default',
    title: titre,
    body: message,
    data: {
      ...data,
      type: data.type || 'notification',
    },
  };

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messagePayload),
    });

    const result = await response.json();
    return result;
  } catch (err) {
    console.error('Erreur envoi push Expo:', err.message);
    return null;
  }
};

// ---------------------------------------------------------------
// Envoyer une notification à tous les utilisateurs (admin)
// ---------------------------------------------------------------
export const broadcastNotification = async (titre, message) => {
  const tokens = await fetchAllPushTokens();
  const results = [];

  for (const user of tokens) {
    if (user.push_token) {
      const result = await sendPushNotification(user.push_token, titre, message);
      results.push(result);

      // Créer également la notification en base
      await createNotification(user.id, titre, message);
    }
  }

  return results;
};

// ---------------------------------------------------------------
// Fonctions métier : notifications automatiques
// ---------------------------------------------------------------

// Notifier le vendeur d'une nouvelle commande
export const notifyNewOrder = async (vendeurId, acheteurNom, quantite, annonceTitre) => {
  const titre = '🛒 Nouvelle commande !';
  const message = `${acheteurNom} a commandé ${quantite} unité(s) de "${annonceTitre}"`;

  // Créer en base
  await createNotification(vendeurId, titre, message);

  // Envoyer push
  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', vendeurId)
    .single();

  if (profile?.push_token) {
    await sendPushNotification(profile.push_token, titre, message, {
      type: 'new_order',
    });
  }
};

// Notifier l'acheteur que sa commande est confirmée
export const notifyOrderConfirmed = async (acheteurId, annonceTitre) => {
  const titre = '✅ Commande confirmée';
  const message = `Votre commande pour "${annonceTitre}" a été confirmée par le vendeur.`;

  await createNotification(acheteurId, titre, message);

  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', acheteurId)
    .single();

  if (profile?.push_token) {
    await sendPushNotification(profile.push_token, titre, message, {
      type: 'order_confirmed',
    });
  }
};

// Notifier l'acheteur que sa commande est livrée
export const notifyOrderDelivered = async (acheteurId, annonceTitre) => {
  const titre = '📦 Commande livrée !';
  const message = `Votre commande pour "${annonceTitre}" a été marquée comme livrée. Merci de votre confiance !`;

  await createNotification(acheteurId, titre, message);

  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', acheteurId)
    .single();

  if (profile?.push_token) {
    await sendPushNotification(profile.push_token, titre, message, {
      type: 'order_delivered',
    });
  }
};

// Notifier un vendeur que son annonce est vérifiée
export const notifyAnnonceVerified = async (vendeurId, annonceTitre) => {
  const titre = '✅ Annonce vérifiée';
  const message = `Votre annonce "${annonceTitre}" a été vérifiée et est maintenant visible pour les acheteurs.`;

  await createNotification(vendeurId, titre, message);

  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', vendeurId)
    .single();

  if (profile?.push_token) {
    await sendPushNotification(profile.push_token, titre, message, {
      type: 'annonce_verified',
    });
  }
};