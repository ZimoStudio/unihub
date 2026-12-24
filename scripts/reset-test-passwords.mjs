import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD = process.env.TEST_USER_PASSWORD;

if (!URL || !KEY || !PASSWORD) {
  throw new Error("Missing Supabase environment variables.");
}

if (process.env.CONFIRM_RESET_TEST_PASSWORDS !== "YES") {
  throw new Error("Set CONFIRM_RESET_TEST_PASSWORDS=YES first.");
}

const supabase = createClient(URL, KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const emails = [
  "testseller1@unihubapp.org",
  "testseller2@unihubapp.org",
  "testseller3@unihubapp.org",
  "testbuyer@unihubapp.org",
];

const { data, error } = await supabase.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});

if (error) throw error;

for (const email of emails) {
  const user = data.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  );

  if (!user) {
    console.log(`NOT FOUND: ${email}`);
    continue;
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(
    user.id,
    {
      password: PASSWORD,
      email_confirm: true,
    },
  );

  if (updateError) {
    console.log(`FAILED: ${email} - ${updateError.message}`);
    continue;
  }

  console.log(`PASSWORD RESET SUCCESS: ${email}`);
}

console.log("Finished.");
