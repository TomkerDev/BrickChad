// ============================================================
// BrickChad - Hook : Notifications
// Gère le badge, la liste, l'enregistrement push token
// ============================================================
import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchUserNotifications,
  countUnreadNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  savePushToken,
} from '../services/notifications';

// Configuration du comportement des notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// ---------------------------------------------------------------
// Hook principal : Notifications
// ---------------------------------------------------------------
export const useNotifications = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pushToken, setPushToken] = useState(null);
  const [expoPushToken, setExpoPushToken] = useState(null);
  const notificationListener = useRef();
  const responseListener = useRef();

  // ---------------------------------------------------------------
  // Enregistrer le push token Expo
  // ---------------------------------------------------------------
  const registerForPushNotifications = useCallback(async () => {
    if (!Device.isDevice) {
      console.log('Les notifications push nécessitent un appareil physique.');
      return null;
    }

    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.log('Permission de notification refusée.');
        return null;
      }

      const tokenData = await Notifications.getExpoPushTokenAsync();
      const token = tokenData.data;
      setExpoPushToken(token);

      // Sauvegarder dans Supabase si utilisateur connecté
      if (user?.id) {
        await savePushToken(user.id, token);
      }

      // Configuration Android
      if (Platform.OS === 'android') {
        Notifications.setNotificationChannelAsync('default', {
          name: 'Notifications BrickChad',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#D95436',
        });
      }

      return token;
    } catch (err) {
      console.error('Erreur enregistrement push token:', err.message);
      return null;
    }
  }, [user]);

  // ---------------------------------------------------------------
  // Charger les notifications
  // ---------------------------------------------------------------
  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await fetchUserNotifications(user.id);
      setNotifications(data);
      const count = await countUnreadNotifications(user.id);
      setUnreadCount(count);
    } catch (err) {
      console.error('Erreur chargement notifications:', err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // ---------------------------------------------------------------
  // Initialisation
  // ---------------------------------------------------------------
  useEffect(() => {
    loadNotifications();
    registerForPushNotifications();

    // Écouter les notifications reçues en premier plan
    notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
      console.log('Notification reçue:', notification);
      // Recharger la liste
      loadNotifications();
    });

    // Écouter les réponses aux notifications (tap)
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      console.log('Réponse notification:', response);
      const data = response.notification.request.content.data;
      // Naviguer selon le type de notification
      if (data?.type === 'new_order') {
        router.push('/(tabs)/vendeur-dashboard');
      } else if (data?.type === 'order_delivered' || data?.type === 'order_confirmed') {
        router.push('/(tabs)/mes-commandes');
      }
    });

    // Mettre à jour le badge
    Notifications.setBadgeCountAsync(unreadCount);

    return () => {
      Notifications.removeNotificationSubscription(notificationListener.current);
      Notifications.removeNotificationSubscription(responseListener.current);
    };
  }, [loadNotifications, registerForPushNotifications, unreadCount]);

  // ---------------------------------------------------------------
  // Marquer comme lu
  // ---------------------------------------------------------------
  const handleMarkAsRead = useCallback(async (notificationId) => {
    try {
      await markNotificationAsRead(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, est_lu: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  }, []);

  // ---------------------------------------------------------------
  // Tout marquer comme lu
  // ---------------------------------------------------------------
  const handleMarkAllAsRead = useCallback(async () => {
    if (!user?.id) return;
    try {
      await markAllNotificationsAsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, est_lu: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  }, [user]);

  return {
    notifications,
    unreadCount,
    loading,
    expoPushToken,
    refresh: loadNotifications,
    markAsRead: handleMarkAsRead,
    markAllAsRead: handleMarkAllAsRead,
  };
};
