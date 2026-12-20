import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const serviceRoleKey = secretKeys.default;
const webhookSecret = Deno.env.get("CHAT_WEBHOOK_SECRET");
const supabase = createClient(supabaseUrl, serviceRoleKey);

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    // Sahkan webhook secret.
    const suppliedSecret = req.headers.get("x-webhook-secret");

    if (!webhookSecret || suppliedSecret !== webhookSecret) {
      return new Response("Unauthorized", { status: 401 });
    }

    const payload = await req.json();

    if (payload.type !== "INSERT" || !payload.record) {
      return Response.json({ ignored: true });
    }

    const message = payload.record;

    if (!message.id || !message.conversation_id || !message.sender_id) {
      return new Response("Invalid message payload", { status: 400 });
    }

    // Dapatkan maklumat perbualan.
    const { data: conversation, error: conversationError } = await supabase
      .from("conversations")
      .select("id, buyer_id, seller_id")
      .eq("id", message.conversation_id)
      .single();

    if (conversationError || !conversation) {
      throw new Error("Conversation not found");
    }

    // Tentukan penerima.
    let recipientId: string;

    if (message.sender_id === conversation.buyer_id) {
      recipientId = conversation.seller_id;
    } else if (message.sender_id === conversation.seller_id) {
      recipientId = conversation.buyer_id;
    } else {
      return new Response("Sender is not a conversation participant", {
        status: 403,
      });
    }

    // Perlindungan tambahan: jangan hantar kepada penghantar.
    if (recipientId === message.sender_id) {
      return Response.json({
        sent: 0,
        reason: "Sender cannot receive own notification",
      });
    }

    // Ambil token penerima sahaja.
    const { data: tokens, error: tokenError } = await supabase
      .from("push_tokens")
      .select("expo_push_token")
      .eq("user_id", recipientId);

    if (tokenError) throw tokenError;

    if (!tokens || tokens.length === 0) {
      return Response.json({
        sent: 0,
        reason: "No push token",
      });
    }

    // Sediakan preview mesej.
    const isPhoto = message.body === "[Photo]";

    const preview = isPhoto
      ? "Anda menerima gambar baharu."
      : String(message.body ?? "")
          .trim()
          .slice(0, 120);

    const notifications = tokens.map((item) => ({
      to: item.expo_push_token,
      sound: "default",
      title: "Mesej baharu di UniHub",
      body: preview || "Anda menerima mesej baharu.",
      channelId: "default",
      data: {
        type: "chat",
        conversationId: message.conversation_id,
        messageId: message.id,
      },
    }));

    // Hantar notifikasi kepada Expo.
    const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(notifications),
    });

    const expoResult = await expoResponse.json();

    if (!expoResponse.ok) {
      throw new Error(`Expo Push API failed: ${JSON.stringify(expoResult)}`);
    }

    // Semak keputusan setiap tiket Expo.
    const tickets = expoResult.data;

    if (!Array.isArray(tickets)) {
      throw new Error("Invalid Expo response");
    }

    const successful = tickets.filter(
      (ticket: { status?: string }) => ticket.status === "ok",
    ).length;

    const failed = tickets.filter(
      (ticket: { status?: string }) => ticket.status === "error",
    );

    console.log("Chat notification result:", {
      recipient: recipientId,
      total: notifications.length,
      successful,
      failed: failed.length,
    });

    return Response.json({
      success: failed.length === 0,
      sent: successful,
      failed: failed.length,
      tickets,
    });
  } catch (error) {
    console.error("Chat notification error:", error);

    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
});
