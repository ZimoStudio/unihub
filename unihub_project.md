# UniHub: Project Context

Tampal fail ini di awal chat baru (atau letak dalam Claude Project) supaya tak perlu terangkan semula. Kemas kini bila ada fitur siap atau keputusan berubah.

Terakhir dikemas kini: 2026-12-02

## 1. Ringkasan

UniHub ialah marketplace mobile untuk pelajar universiti: jual beli barang, chat terus dalam app, dan label STUDENT untuk pengguna yang disahkan. Sasaran awal: **UiTM** (domain `student.uitm.edu.my`).

- Repo: https://github.com/ZimoStudio/unihub (public)
- Bahasa UI app: **English**. Bahasa perbualan dengan Claude: **Bahasa Melayu santai**.
- Peringkat: masih develop (guna Expo Go). Belum ada domain sendiri.

## 2. Stack

- Expo (`create-expo-app`), React Native, TypeScript, **expo-router** (file-based, kod di `src/app`)
- **Supabase**: Auth (email + password), Postgres + RLS, Storage, Realtime, Edge Functions
- `react-hook-form` + `zod` + `@hookform/resolvers`
- `expo-image-picker`, `expo-image-manipulator`, `react-native-toast-message`, `@expo/vector-icons` (Ionicons)
- Fon: Bricolage Grotesque (display/heading), Instrument Sans (body)
- Jalankan: `npx expo start -c` (restart dengan `-c` bila tambah route baru supaya typed routes dikenali)
- Tiada Firebase. Auth sepenuhnya Supabase Auth.

## 3. Struktur fail (yang diketahui)

```
src/
  app/
    (auth)/
        _layout.tsx
        forgot-password.tsx
        login.tsx
        register.tsx
    (tabs)/
        _layout.tsx     tab: Home, Inbox, Sell, Profile
        inbox.tsx
        index.tsx       (Home)
        profile.tsx
        sell.tsx
    chat/
        [id].tsx          skrin chat
    listing/
        [id].tsx       butiran listing
    _layout.tsx            RootGuard (AuthProvider, OnboardingProvider, Toast)
    blocked-users.tsx
    edit-profile.tsx
    onboarding.tsx
  components/
    AppToast
    Button
    Logo
    Screen
    TextField
    SafetyMenu
    ReportModal
  constants/
    appTheme.ts
  context/
    AuthContext
    OnboardingContext
  lib/
    auth.ts
    chat.ts
    errors.ts
    listings.ts
    safety.ts
    storage.ts
    supabase.ts
    toast.ts
    validation.ts
  types/
    listing.ts
```

## 4. Gaya dan konvensyen UI

- Semua guna `theme` dari `@/constants/appTheme`:
  - `theme.colors`: text, textMuted, background, surface, border, primary, primaryDark, primarySoft, disabled, accent, white, danger, dangerSoft, success
  - `theme.fonts`: display, heading, body, bodyBold
  - `theme.font`: sm, md, lg, xl
  - `theme.spacing`: xs, sm, md, lg, xl, xxl
  - `theme.radius`: sm, md, lg
- Gaya visual: sempadan 1.5px, jejari kecil, kad `surface` dengan sempadan `text`.
- Komponen sedia ada: `Screen`, `TextField` (label, error, props TextInput), `Button` (title, onPress, loading, disabled, variant `outline`), `toast.success/error`, `getAuthErrorMessage(e)`.
- Borang: `react-hook-form` `Controller` + skema zod dalam `lib/validation.ts`.

## 5. Pangkalan data (Supabase)

Jadual (RLS **hidup** pada semua): `profiles`, `categories`, `listings`, `conversations`, `messages`, `blocks`, `reports`, `allowed_domains`, `student_verifications`.

**profiles**: `id` (= auth.users.id), `full_name`, `avatar_url`, `phone`, `is_student_verified`, `student_email`, `university`, `created_at`.

- Dicipta oleh trigger `on_auth_user_created` → `handle_new_user()` (security definer; insert `id`, `full_name`).
- Grant `authenticated`: SELECT `id, full_name, avatar_url, created_at, is_student_verified, university` (tanpa `phone`, `student_email`); UPDATE `full_name, avatar_url, phone` sahaja; **tiada INSERT**. `anon`: tiada akses.
- Polisi: `Authenticated read profiles` (SELECT), `Update own profile` (UPDATE, `auth.uid() = id`). Senarai `pg_policies` akhir belum disahkan.
- `is_student_verified` hanya boleh diubah oleh service role (Edge Function nanti).

**listings**: `id, seller_id, title, price, description, category_id, condition (new|like_new|used), location, images (array URL), status (active|sold|hidden), created_at`.

**conversations**: satu perbualan = satu pembeli + satu listing (`unique (listing_id, buyer_id)`); `last_message`, `last_message_at`. **messages**: `body` 1-2000 aksara, `read_at`. Trigger `on_message_insert` kemas kini ringkasan; RPC `mark_conversation_read(conv_id)`; Realtime hidup pada `messages`. Tiada UPDATE/DELETE untuk user. Inbox menyembunyikan perbualan tanpa mesej.

**blocks** (`blocker_id`, `blocked_id`) dan fungsi `is_blocked_with(other uuid)` (security definer, dua hala). Polisi _restrictive_: `Hide blocked sellers` (listings), `Hide blocked conversations`, `No conversation with blocked` (conversations), `No message in blocked conversation` (messages).

**reports**: `reporter_id, reported_user_id, listing_id?, reason (spam|scam|inappropriate|harassment|other), details (<=500), status (open|reviewed|dismissed)`. User hanya boleh INSERT. Satu report bagi setiap pelapor per sasaran (unique index, ralat `23505` = "already reported"). Semakan dibuat melalui Table Editor Supabase (tiada skrin admin).

**allowed_domains** (`domain`, `university_name`; ada `student.uitm.edu.my`) dan **student_verifications** (hash OTP, percubaan, tamat tempoh) dicipta, tidak boleh diakses client.

**Storage**: bucket `avatars` (awam, 2MB, jpeg/png/webp, folder = user id, polisi upload/update/delete sendiri sahaja) dan bucket gambar listing (nama tidak dicatat di sini).

## 6. Fitur dan status

| Fitur                                                              | Status                                                                 |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Auth (register, login, logout)                                     | Siap. Kena uji semula register selepas `revoke insert` pada `profiles` |
| Onboarding, RootGuard                                              | Siap                                                                   |
| Listing: cipta, carian, butiran, tanda sold, padam                 | Siap                                                                   |
| Profil + edit profil (nama, telefon, avatar)                       | Siap                                                                   |
| Chat dalam app (realtime, read receipt, inbox, lencana belum baca) | Siap                                                                   |
| Forgot password (kod 6 digit melalui email, tanpa deep link)       | Siap, berfungsi                                                        |
| Block dan report (UI + SQL)                                        | Kod siap. Status SQL/ujian belum disahkan                              |
| Pengesahan pelajar (OTP email UiTM)                                | **Ditangguh**: perlu domain + SMTP                                     |
| Notification mesej baru                                            | Terakhir (perlu development build + FCM)                               |

## 7. Keputusan yang sudah dibuat

- Chat dalam app, bukan WhatsApp (nombor telefon kekal privat).
- Block menyembunyikan listing dan perbualan **dua hala** (dikuatkuasakan RLS).
- Forgot password guna kod dalam email (templat Reset Password guna `{{ .Token }}`), bukan pautan.
- `RootGuard` ada pengecualian untuk `(auth)/forgot-password` supaya skrin tetapkan password baru tak dipintas selepas sesi `verifyOtp` dicipta.
- Pengesahan pelajar: domain UiTM dahulu, struktur jadual `allowed_domains` supaya mudah tambah universiti.
- Susunan fitur asal: pengesahan pelajar, block/report, forgot password, notification.

## 8. Rancangan pengesahan pelajar (bila domain siap)

- Dua Edge Function: `request-student-otp` (semak domain, had hantar semula 1 minit/5 sejam, hash HMAC dengan `OTP_PEPPER`) dan `verify-student-otp` (had 5 percubaan, set `is_student_verified`, `student_email`, `university` melalui service role).
- Rahsia: `OTP_PEPPER`, kunci penyedia email, `RESEND_FROM`/alamat pengirim, `DEV_ALLOWED_EMAIL` (untuk ujian sahaja, padam sebelum launch).
- Satu email pelajar untuk satu akaun (unique index pada `profiles.student_email`).
- Skrin `verify-student.tsx` dan pautan di Profile belum dibina.
- Penyedia email: Brevo atau Resend, **kedua-duanya perlukan domain disahkan** untuk hantar kepada pelajar sebenar.

## 9. Email dan domain (penghalang sebelum launch)

- Email bawaan Supabase: hanya menghantar kepada ahli organisasi projek, had 2 mesej sejam, untuk ujian sahaja.
- Untuk launch: beli domain, tetapkan custom SMTP di Supabase (Brevo atau Resend), dan guna penyedia yang sama untuk Edge Function OTP. Satu setup menyelesaikan signup confirmation, forgot password dan pengesahan pelajar.
- Semak tetapan "Confirm email" di Supabase (cadangan: mati semasa develop, hidup bila SMTP siap).

## 10. Perangkap yang pernah berlaku

- `router.back()` dari skrin di luar tab jatuh ke Home. Guna `router.replace('/profile')` untuk kembali ke tab Profile.
- Route baru merah dalam VS Code: restart Expo (`-c`) dan **TypeScript: Restart TS Server**.
- `Alert.alert` Android maksimum 3 butang.
- Menulis `{!isOwner && (<X/>)}` di badan fungsi (bukan dalam `return`) tidak memaparkan apa-apa.
- Polisi SQL: gunakan `drop policy if exists` untuk setiap nama (lama dan baru) sebelum `create`, supaya boleh dijalankan semula.

## 11. Perkara terbuka

1. Sahkan `pg_policies` untuk `profiles` (hanya dua polisi, kedua-duanya `{authenticated}`).
2. Uji register selepas perubahan grant (baris `profiles` terhasil).
3. Uji block/report: block dari chat, listing hilang dua hala, unblock, report dan report berulang.
4. Beli domain, setup SMTP.
5. Bina pengesahan pelajar, kemudian notification.
6. Pastikan `.env` tak masuk Git.

## 12. Cara kerja dengan Claude untuk projek ini

- Beri laluan fail penuh dan kod yang jelas apa ditambah/diganti; SQL boleh dijalankan berulang.
- Jangan minta paste semula fail yang sudah dirujuk di sini, kecuali fail yang akan diubah.
- Semak sebelum menganggap sesuatu siap (minta hasil query atau ujian), dan nyatakan apa yang belum disahkan.
- Siapkan asas satu fitur dengan betul sebelum fitur seterusnya; ikut urutan di bahagian 6.
- Jangan simpan rahsia (kunci API, password) dalam fail ini.

## NEXT UPDATE

We are starting UniHub Update 1: Stabilization & Security Verification.

IMPORTANT:

- Follow CLAUDE.md rules.
- Communicate in Bahasa Melayu.
- Minimize token usage.
- Do not scan the entire project.
- Do not modify unrelated files.
- Do not implement new features in this milestone.

TASKS:

1. Audit Supabase RLS policies for profiles, listings, conversations, messages, blocks and reports.
2. Verify profile permissions and ensure users cannot modify other users' profiles.
3. Test registration after the profiles INSERT permission changes.
4. Verify block/unblock behavior, including two-way listing and conversation visibility.
5. Verify report submission and duplicate report handling.
6. Check existing chat functionality, including Realtime and read receipts.
7. Identify any security issues or broken functionality.

WORKFLOW:

- Inspect only relevant files and database policies.
- Do not assume a feature works just because its code exists.
- Separate verified results from untested items.
- Do not modify database policies without explaining the proposed change first.
- Do not expose secrets or environment variables.
- Fix only confirmed issues within this milestone.

FINAL RESPONSE:
Provide a concise report containing:

- Verified features
- Failed tests
- Security issues
- Files modified
- Remaining tasks

Stop after completing this milestone. Do not proceed to Update 2.
