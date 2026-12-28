import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const serviceRoleKey = secretKeys.default;
const webhookSecret = Deno.env.get("COD_WEBHOOK_SECRET");

const supabase = createClient(supabaseUrl, serviceRoleKey);

Deno.serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    const suppliedSecret = req.headers.get("x-webhook-secret");

    if (!webhookSecret || suppliedSecret !== webhookSecret) {
      return new Response("Unauthorized", { status: 401 });
    }

    const payload = await req.json();

    if (payload.type !== "INSERT" || !payload.record) {
      return Response.json({ ignored: true });
    }

    const notification = payload.record;

    if (
      !notification.id ||
      !notification.transaction_id ||
      !notification.user_id
    ) {
      return new Response("Invalid notification payload", { status: 400 });
    }

    const { data: tokens, error: tokenError } = await supabase
      .from("push_tokens")
      .select("expo_push_token")
      .eq("user_id", notification.user_id);

    if (tokenError) throw tokenError;

    if (!tokens?.length) {
      return Response.json({
        sent: 0,
        reason: "No registered push token",
      });
    }

    const notifications = tokens.map((item) => ({
      to: item.expo_push_token,
      sound: "default",
      title: notification.title,
      body: notification.body,
      channelId: "default",
      data: {
        type: "cod_handover_completed",
        transactionId: notification.transaction_id,
        conversationId: notification.conversation_id,
      },
    }));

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

    const tickets = expoResult.data;

    if (!Array.isArray(tickets)) {
      throw new Error("Invalid Expo response");
    }

    const successful = tickets.filter(
      (ticket: { status?: string }) => ticket.status === "ok",
    ).length;

    const failed = tickets.filter(
      (ticket: { status?: string }) => ticket.status === "error",
    ).length;

    console.log("COD notification result:", {
      notificationId: notification.id,
      recipient: notification.user_id,
      successful,
      failed,
    });

    return Response.json({
      success: failed === 0,
      sent: successful,
      failed,
    });
  } catch (error) {
    console.error("COD notification error:", error);

    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
});
