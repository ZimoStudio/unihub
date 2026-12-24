import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;

const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !TEST_PASSWORD) {
  throw new Error(
    "Missing Supabase URL, Service Role Key or TEST_USER_PASSWORD.",
  );
}

if (process.env.CONFIRM_CREATE_TEST_USERS !== "YES") {
  throw new Error("Set CONFIRM_CREATE_TEST_USERS=YES to continue.");
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const BUYER = {
  email: "testbuyer@unihubapp.org",
  full_name: "TEST Buyer",
};

const SELLERS = [
  {
    email: "testseller1@unihubapp.org",
    full_name: "TEST Seller Trusted",
    transactions: 10,
    expected_points: 100,
    expected_badge: "trusted_seller",
  },
  {
    email: "testseller2@unihubapp.org",
    full_name: "TEST Seller Top",
    transactions: 30,
    expected_points: 300,
    expected_badge: "top_seller",
  },
  {
    email: "testseller3@unihubapp.org",
    full_name: "TEST Seller Elite",
    transactions: 60,
    expected_points: 600,
    expected_badge: "elite_seller",
  },
];

const ALL_USERS = [BUYER, ...SELLERS];

// --------------------------------------------------
// CREATE OR REUSE AUTH USERS
// --------------------------------------------------

async function getExistingUsers() {
  const users = new Map();

  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 1000,
    });

    if (error) throw error;

    for (const user of data.users) {
      if (user.email) {
        users.set(user.email.toLowerCase(), user);
      }
    }

    if (data.users.length < 1000) break;
  }

  return users;
}

async function createOrReuseUser(user, existingUsers) {
  const email = user.email.toLowerCase();
  let authUser = existingUsers.get(email);

  if (authUser) {
    console.log(`REUSED AUTH USER: ${email}`);
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: user.full_name,
        is_test_user: true,
      },
    });

    if (error) throw new Error(`Create ${email}: ${error.message}`);

    authUser = data.user;
    existingUsers.set(email, authUser);

    console.log(`CREATED AUTH USER: ${email}`);
  }

  // Ensure profile exists without overwriting existing profile data.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", authUser.id)
    .maybeSingle();

  if (profileError) throw profileError;

  if (!profile) {
    const { error } = await supabase.from("profiles").insert({
      id: authUser.id,
      full_name: user.full_name,
    });

    if (error) throw error;
  }

  return authUser.id;
}

// --------------------------------------------------
// CREATE ONE COMPLETED TRANSACTION
// --------------------------------------------------

async function createCompletedTransaction({ sellerId, buyerId, number }) {
  // One stock listing per transaction.
  // This avoids exhausting inventory on a shared listing.

  const { data: listing, error: listingError } = await supabase
    .from("listings")
    .insert({
      seller_id: sellerId,
      title: `TEST UniHub Item ${number}`,
      description: "Automated test listing. Safe to remove after testing.",
      price: 1,
      condition: "new",
      images: [],
      location: "UiTM Machang",
      status: "active",
      listing_type: "stock",
      stock_quantity: 1,
      reserved_quantity: 0,
    })
    .select("id")
    .single();

  if (listingError) throw listingError;

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .insert({
      listing_id: listing.id,
      buyer_id: buyerId,
      seller_id: sellerId,
    })
    .select("id")
    .single();

  if (conversationError) throw conversationError;

  const { data: transaction, error: transactionError } = await supabase
    .from("transactions")
    .insert({
      conversation_id: conversation.id,
      listing_id: listing.id,
      buyer_id: buyerId,
      seller_id: sellerId,
      status: "pending",
      quantity: 1,
      inventory_reserved: false,
    })
    .select("id")
    .single();

  if (transactionError) throw transactionError;

  // Existing BEFORE UPDATE trigger should set status=completed
  // and completed_at automatically.
  // Existing AFTER UPDATE triggers award points and process inventory.

  const timestamp = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("transactions")
    .update({
      status: "pending",
      seller_confirmed_at: timestamp,
      buyer_confirmed_at: timestamp,
    })
    .eq("id", transaction.id)
    .eq("status", "pending");

  if (updateError) throw updateError;

  // Verify the transaction really completed.
  const { data: verified, error: verifyError } = await supabase
    .from("transactions")
    .select("id, status")
    .eq("id", transaction.id)
    .single();

  if (verifyError) throw verifyError;

  if (verified.status !== "completed") {
    throw new Error(
      `Transaction ${transaction.id} did not complete. Actual status: ${verified.status}`,
    );
  }

  return transaction.id;
}

// --------------------------------------------------
// MAIN
// --------------------------------------------------

async function main() {
  console.log("\nStarting UniHub test data setup...\n");

  const existingUsers = await getExistingUsers();

  const buyerId = await createOrReuseUser(BUYER, existingUsers);

  const sellerIds = [];

  for (const seller of SELLERS) {
    const id = await createOrReuseUser(seller, existingUsers);
    sellerIds.push(id);
  }

  console.log("\nAll four accounts are ready.");
  console.log("Starting transaction creation...\n");

  let transactionNumber = 0;

  for (let sellerIndex = 0; sellerIndex < SELLERS.length; sellerIndex++) {
    const seller = SELLERS[sellerIndex];
    const sellerId = sellerIds[sellerIndex];

    console.log(
      `\nCreating ${seller.transactions} transactions for ${seller.full_name}...`,
    );

    for (let i = 1; i <= seller.transactions; i++) {
      transactionNumber++;

      const transactionId = await createCompletedTransaction({
        sellerId,
        buyerId,
        number: transactionNumber,
      });

      console.log(`COMPLETED ${i}/${seller.transactions}: ${transactionId}`);
    }
  }

  // ------------------------------------------------
  // VERIFY RESULTS
  // ------------------------------------------------

  console.log("\nVerifying seller points...\n");

  for (let i = 0; i < SELLERS.length; i++) {
    const seller = SELLERS[i];
    const sellerId = sellerIds[i];

    const { data: ledger, error: ledgerError } = await supabase
      .from("seller_points_ledger")
      .select("points")
      .eq("seller_id", sellerId);

    if (ledgerError) throw ledgerError;

    const totalPoints = (ledger ?? []).reduce(
      (sum, row) => sum + row.points,
      0,
    );

    const { count, error: countError } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", sellerId)
      .eq("status", "completed");

    if (countError) throw countError;

    const { data: applications, error: badgeError } = await supabase
      .from("seller_badge_applications")
      .select("badge_id, status")
      .eq("seller_id", sellerId);

    if (badgeError) throw badgeError;

    console.log("--------------------------------------");
    console.log(seller.full_name);
    console.log("Email:", seller.email);
    console.log("Seller ID:", sellerId);
    console.log("Completed transactions:", count);
    console.log("Total points:", totalPoints);
    console.log("Badge applications:", applications);
    console.log("Expected points:", seller.expected_points);
    console.log("Expected badge:", seller.expected_badge);
  }

  console.log("\n======================================");
  console.log("UNIHUB TEST DATA SETUP FINISHED");
  console.log("Accounts: 4");
  console.log("Completed transactions:", transactionNumber);
  console.log("======================================\n");
}

main().catch((error) => {
  console.error("\nSETUP FAILED:");
  console.error(error);
  process.exitCode = 1;
});
