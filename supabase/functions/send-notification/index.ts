// ============================================================
// BrickChad - Edge Function Supabase : Envoi de notifications
// Déployer avec : supabase functions deploy send-notification
// ============================================================
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface NotificationPayload {
  userId?: string;
  pushToken?: string;
  titre: string;
  message: string;
  type?: string;
  broadcast?: boolean;
}

serve(async (req) => {
  try {
    const payload: NotificationPayload = await req.json();
    const { userId, pushToken, titre, message, type, broadcast } = payload;

    // Créer le client Supabase
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Si broadcast, envoyer à tous les utilisateurs avec push_token
    if (broadcast) {
      const { data: profiles } = await supabaseClient
        .from('profiles')
        .select('id, push_token')
        .not('push_token', 'is', null);

      const results = [];
      for (const profile of profiles || []) {
        if (profile.push_token) {
          // Créer la notification en base
          await supabaseClient.from('notifications').insert({
            user_id: profile.id,
            titre,
            message,
            est_lu: false,
          });

          // Envoyer le push
          const pushResult = await sendExpoPush(profile.push_token, titre, message, type || 'broadcast');
          results.push(pushResult);
        }
      }

      return new Response(JSON.stringify({ success: true, sent: results.length }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Envoi à un utilisateur spécifique
    let targetToken = pushToken;

    if (userId && !pushToken) {
      const { data: profile } = await supabaseClient
        .from('profiles')
        .select('push_token')
        .eq('id', userId)
        .single();

      targetToken = profile?.push_token;
    }

    // Créer la notification en base
    if (userId) {
      await supabaseClient.from('notifications').insert({
        user_id: userId,
        titre,
        message,
        est_lu: false,
      });
    }

    // Envoyer le push
    if (targetToken) {
      await sendExpoPush(targetToken, titre, message, type || 'notification');
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Erreur Edge Function:', err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});

async function sendExpoPush(pushToken: string, titre: string, message: string, type: string) {
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: pushToken,
      sound: 'default',
      title: titre,
      body: message,
      data: { type },
    }),
  });

  return response.json();
}