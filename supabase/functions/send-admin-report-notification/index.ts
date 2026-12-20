import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const serviceRoleKey = secretKeys.default;
const webhookSecret = Deno.env.get("ADMIN_REPORT_WEBHOOK_SECRET");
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

    const report = payload.record;
    const table = payload.table;

    const isUserReport = table === "reports";
    const isTransactionReport = table === "transaction_reports";

    if (!isUserReport && !isTransactionReport) {
      return Response.json({ ignored: true, reason: "Unsupported table" });
    }

    if (!report.id) {
      return new Response("Invalid report payload", { status: 400 });
    }

    const category = isUserReport ? report.reason : report.category;

    // Dapatkan semua pengguna yang mempunyai app_metadata.role = admin.
    const adminIds: string[] = [];
    let page = 1;

    while (true) {
      const { data, error } = await supabase.auth.admin.listUsers({
        page,
        perPage: 1000,
      });

      if (error) throw error;

      const admins = data.users.filter(
        (user) => user.app_metadata?.role === "admin",
      );

      adminIds.push(...admins.map((user) => user.id));

      if (data.users.length < 1000) break;
      page++;
    }

    if (adminIds.length === 0) {
      return Response.json({ sent: 0, reason: "No admins found" });
    }

    // Ambil push token semua admin.
    const { data: tokens, error: tokenError } = await supabase
      .from("push_tokens")
      .select("expo_push_token")
      .in("user_id", adminIds);

    if (tokenError) throw tokenError;

    if (!tokens || tokens.length === 0) {
      return Response.json({ sent: 0, reason: "No admin push tokens" });
    }

    const uniqueTokens = [
      ...new Set(tokens.map((item) => item.expo_push_token)),
    ];

    const title = isUserReport
      ? "Laporan Pengguna / Listing Baharu"
      : "Laporan Transaksi Baharu";

    const body = isUserReport
      ? `Laporan baharu diterima. Sebab: ${category ?? "Tidak dinyatakan"}.`
      : `Laporan transaksi baharu diterima. Kategori: ${category ?? "Tidak dinyatakan"}.`;

    const reportType = isUserReport ? "user" : "transaction";

    const notifications = uniqueTokens.map((token) => ({
      to: token,
      sound: "default",
      title,
      body,
      channelId: "default",
      data: {
        type: "admin_report",
        reportType,
        reportId: report.id,
      },
    }));

    // Expo menerima maksimum 100 notifikasi setiap batch.
    let successful = 0;
    let failed = 0;

    for (let i = 0; i < notifications.length; i += 100) {
      const batch = notifications.slice(i, i + 100);

      const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(batch),
      });

      const expoResult = await expoResponse.json();

      if (!expoResponse.ok || !Array.isArray(expoResult.data)) {
        throw new Error(`Expo Push API failed: ${JSON.stringify(expoResult)}`);
      }

      for (const ticket of expoResult.data) {
        if (ticket.status === "ok") {
          successful++;
        } else {
          failed++;
        }
      }
    }

    console.log("Admin report notification result:", {
      reportId: report.id,
      reportType,
      admins: adminIds.length,
      tokens: uniqueTokens.length,
      successful,
      failed,
    });

    return Response.json({
      success: failed === 0,
      sent: successful,
      failed,
    });
  } catch (error) {
    console.error("Admin report notification error:", error);

    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
});
