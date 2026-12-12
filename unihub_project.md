# UniHub: Project Context

Tampal fail ini di awal chat baru (atau letak dalam Claude Project) supaya tak perlu terangkan semula. Kemas kini bila ada fitur siap atau keputusan berubah.

Terakhir dikemas kini: 2026-12-13

## 1. Ringkasan

UniHub ialah marketplace mobile untuk pelajar universiti: jual beli barang, chat terus dalam app, dan lencana Student untuk pengguna yang disahkan. Sasaran awal: **UiTM** (domain `student.uitm.edu.my`).

- Repo: https://github.com/ZimoStudio/unihub (public)
- Bahasa UI app: **English**. Bahasa perbualan dengan Claude: **Bahasa Melayu santai**.
- Peringkat: develop (Expo Go, diuji di Android sahaja). Belum ada domain sendiri.
- Status: fungsi teras siap, audit keselamatan database siap, redesign UI (8 langkah) siap. Baki besar: domain + SMTP, pengesahan pelajar, notification.

## 2. Stack

- Expo SDK 58 (`~58.1`), React Native, TypeScript, **expo-router** (file-based, kod di `src/app`, typed routes hidup)
- **Supabase**: Auth (email + password), Postgres + RLS, Storage, Realtime, Edge Functions
- `react-hook-form` + `zod` + `@hookform/resolvers`
- `expo-image` (semua gambar jauh), `expo-image-picker`, `expo-image-manipulator`, `expo-status-bar`, `react-native-toast-message`, `@expo/vector-icons` (Ionicons sahaja)
- Fon: Bricolage Grotesque (display/heading), Instrument Sans (body)
- Jalankan: `npx expo start -c` (guna `-c` bila tambah route baru)
- Tiada Firebase. Auth sepenuhnya Supabase Auth.
- Persekitaran pembangun: **Windows (cmd)**. Arahan berbilang baris dengan `\` tak berfungsi; tulis satu baris.

## 3. Struktur fail

```
src/
  app/
    _layout.tsx             RootGuard (AuthProvider, OnboardingProvider, StatusBar dark, Toast)
    onboarding.tsx
    (auth)/  _layout, login, register, forgot-password
    (tabs)/  _layout (Home, Inbox + lencana belum baca, Sell butang bulat, Profile)
             index (Home), inbox, sell, profile (hab ringkas)
    listing/[id].tsx        butiran listing
    chat/[id].tsx
    edit-profile.tsx
    my-listings.tsx         senarai listing sendiri + penapis All/Active/Sold
    settings.tsx            Blocked users, Log out
    blocked-users.tsx
  components/
    Button, TextField, ChipSelect, Screen, Logo, AppToast
    Avatar, IconButton, PriceDisplay, Skeleton, EmptyState, ErrorState
    SearchBar, CategoryItem, StudentBadge, ListingCard (+ ListingCardSkeleton)
    MenuRow, AuthHeader, AuthFooter, SafetyMenu, ReportModal
  constants/appTheme.ts
  context/  AuthContext, OnboardingContext
  hooks/    use-unread-count.ts
  lib/      auth, chat, errors, listings, safety, storage, supabase, toast, validation
  types/    listing.ts
assets/images/  icon, android-icon-foreground, android-icon-monochrome, splash-icon, favicon (aset jenama UniHub)
```

Fail template Expo (`animated-icon`, `app-tabs`, `themed-*`, dll.) sudah dipadam.

## 4. Sistem reka bentuk

Semua gaya guna objek `theme` dari `@/constants/appTheme`. Jangan letak warna, saiz fon atau jejari literal dalam skrin.

- **Warna:** primary `#CF3319`, primaryDark `#9E2410`, primarySoft `#FDECE8`, accent `#F2D43D` (lencana Student), background `#F5F6F8`, surface `#FFFFFF`, placeholder `#EDEFF3` (latar gambar kosong/skeleton), text `#1B2230`, textMuted `#5B6472`, border `#E3E6EB`, danger `#B42318`, dangerSoft `#FDE8E6`, success `#1F7A4D`, successSoft `#E3F4EA`, disabled `#8A919C`, white, overlay `rgba(17,24,39,0.55)`.
- **Jejari:** sm 8, md 12, lg 16, full 999. **Sempadan:** `theme.border.width` (1px). **Bayang:** `theme.shadow.card` dan `raised`.
- **Skala fon:** xs 12, sm 14, md 16, lg 18, xl 22, xxl 28 (tajuk skrin guna `fonts.display` + `font.xxl`). **Spacing:** xs..xxl (nilai sebenar dalam `appTheme.ts`).
- **Fon:** display `BricolageGrotesque_800ExtraBold`, heading `BricolageGrotesque_700Bold`, body `InstrumentSans_400Regular`, bodyBold `InstrumentSans_600SemiBold`.
- **Peraturan:** label sentence case (tiada HURUF BESAR), harga warna jenama (`PriceDisplay`), gambar jauh guna `expo-image`, pemuatan guna `Skeleton`, kosong guna `EmptyState`, ralat guna `ErrorState` dengan "Try again", butang kembali guna `IconButton` + `router.replace(...)` untuk skrin di luar tab, sasaran sentuh ~44px.
- **Komponen utama:**
  - `Button`: `variant` primary | secondary | outline | ghost | destructive, `size` md | sm.
  - `TextField`: `label`, `error`, `prefix` (contoh "RM"), togol kata laluan ikon mata.
  - `ChipSelect`: `label` pilihan, chip pil.
  - `Avatar`: `uri`, `name`, `size` (bulat, huruf pertama jika tiada gambar).
  - `Screen`: `align="center"` (lalai) atau `"top"`.
  - `IconButton`: `icon`, `label`, `variant` plain | filled.
- **Jenama:** wordmark "unihub" dengan titik segi empat; ikon ialah "u" tebal putih dengan titik segi empat kuning pada latar `#CF3319`. Splash `#CF3319`. `userInterfaceStyle` ialah `light` dan app tiada tema gelap. Ikon/splash baru hanya kelihatan dalam development build atau APK (bukan Expo Go).

## 5. Pangkalan data (Supabase)

RLS hidup pada semua jadual: `profiles`, `categories`, `listings`, `conversations`, `messages`, `blocks`, `reports`, `allowed_domains`, `student_verifications`.

- **profiles**: `id` (= auth.users.id), `full_name`, `avatar_url`, `phone`, `is_student_verified`, `student_email`, `university`, `created_at`. Dicipta oleh trigger `on_auth_user_created` → `handle_new_user()`. `authenticated` boleh SELECT `id, full_name, avatar_url, created_at, is_student_verified, university` dan UPDATE `full_name, avatar_url, phone` sahaja; tiada INSERT/DELETE; `anon` tiada akses. Nombor telefon dan email pelajar sendiri dibaca melalui RPC `get_my_profile()` (security definer, `search_path=public`, hanya baris `auth.uid()`).
- **listings**: `id, seller_id, title, price, description, category_id, condition (new|like_new|used), location, images (array URL), status (active|sold|hidden), created_at`. SELECT untuk `authenticated` sahaja (aktif atau milik sendiri). Penjual hanya boleh INSERT/UPDATE/DELETE miliknya; `seller_id` tak boleh dipindahkan.
- **categories**: baca sahaja untuk `authenticated`. Lajur `icon` (jika nama ikon Ionicons sah, ia dipaparkan; selain itu ikon tag sandaran).
- **conversations / messages**: satu perbualan = satu pembeli + satu listing (`unique (listing_id, buyer_id)`). Hanya peserta boleh baca dan hantar; tiada UPDATE/DELETE (penanda baca melalui RPC `mark_conversation_read`). Trigger `on_message_insert` kemas kini ringkasan. Realtime hanya pada `messages`.
- **blocks** (`blocker_id`, `blocked_id`) + `is_blocked_with(other)` (dua hala, security definer). Polisi _restrictive_: `Hide blocked sellers` (listings), `Hide blocked conversations`, `No conversation with blocked` (conversations), `No message in blocked conversation` (messages).
- **reports**: `reporter_id, reported_user_id, listing_id?, reason (spam|scam|inappropriate|harassment|other), details, status`. User hanya boleh INSERT; unique index mengelak laporan pendua (`23505`). `listing_id` **tanpa FK** supaya laporan kekal bila listing dipadam. Semakan melalui Table Editor Supabase (tiada skrin admin).
- **allowed_domains** (ada `student.uitm.edu.my`) dan **student_verifications**: tidak boleh diakses client.
- **Storage**: bucket `avatars` (awam, 2 MB) dan `listing-images` (awam, 5 MB), kedua-duanya jpeg/png/webp sahaja; upload/ubah/padam hanya dalam folder `auth.uid()` sendiri.
- Fungsi `keep_alive()` memulangkan `'ok'` sahaja (selamat).

## 6. Audit keselamatan (selesai)

- 45 ujian SQL (menyamar user A, B dan anon, dibatalkan di hujung) lulus semua: profil, listing, chat, block dua hala, report.
- Masalah yang ditemui dan dibetulkan: `anon` boleh baca listing, report hilang bila listing dipadam, hak berlebihan (TRUNCATE/TRIGGER, UPDATE/DELETE pada chat), hak tulis pada `categories`.
- Dibiarkan sengaja: fungsi trigger (`handle_new_user`, `on_message_insert`, `set_updated_at`) masih boleh di-execute oleh `anon` (tak boleh dipanggil melalui API).
- Skrip ujian tak menguji UI, penghantaran Realtime atau signup.
- `.env` ada dalam `.gitignore`. Jangan sertakan `.env` bila berkongsi kod; tukar `service_role` key jika pernah diletakkan di situ.

## 7. Fitur dan status

| Fitur                                                        | Status                                |
| ------------------------------------------------------------ | ------------------------------------- |
| Auth (register, login, logout), onboarding, RootGuard        | Siap                                  |
| Forgot password (kod 6 digit melalui email)                  | Siap                                  |
| Listing: cipta, carian, kategori, butiran, tanda sold, padam | Siap                                  |
| Profil, edit profil, My listings, Settings                   | Siap                                  |
| Chat dalam app (realtime, "Read", inbox, lencana tab)        | Siap                                  |
| Block dan report                                             | Siap (audit SQL lulus)                |
| Redesign UI (langkah 1 hingga 8)                             | Siap, diuji di Android                |
| Pengesahan pelajar (OTP email UiTM)                          | **Ditangguh**: perlu domain + SMTP    |
| Notification mesej baru                                      | Belum (perlu development build + FCM) |
| Explore, Wishlist, isih/tapis, pagination                    | Ditangguh                             |

## 8. Keputusan yang sudah dibuat

- Chat dalam app, bukan WhatsApp (nombor telefon kekal privat).
- Block menyembunyikan listing dan perbualan dua hala (RLS).
- Forgot password guna kod dalam email (templat Reset Password guna `{{ .Token }}`); `RootGuard` ada pengecualian untuk `(auth)/forgot-password`.
- Warna jenama merah-oren dikekalkan (dilaraskan untuk kontras). Explore dan Wishlist ditangguh (Wishlist perlukan jadual dan RLS baru).
- Profile ialah hab ringkas; "My listings" dan "Settings" ialah skrin berasingan.

## 9. Rancangan pengesahan pelajar (bila domain siap)

- Dua Edge Function: `request-student-otp` (semak domain, had hantar semula 1 minit / 5 sejam, hash HMAC dengan `OTP_PEPPER`) dan `verify-student-otp` (had 5 percubaan, set `is_student_verified`, `student_email`, `university` melalui service role).
- Rahsia: `OTP_PEPPER`, kunci penyedia email, alamat pengirim, `DEV_ALLOWED_EMAIL` (ujian sahaja, padam sebelum launch).
- Satu email pelajar untuk satu akaun (unique index `profiles.student_email`).
- Skrin `verify-student.tsx` dan pautan di Profile belum dibina. Onboarding slaid 2 sudah menjanjikan lencana Student, jadi fitur ini perlu siap sebelum launch.

## 10. Email dan domain (penghalang sebelum launch)

- Email bawaan Supabase: hanya kepada ahli organisasi projek, had 2 mesej sejam, untuk ujian sahaja.
- Untuk launch: beli domain, tetapkan custom SMTP di Supabase dan guna penyedia yang sama (Brevo atau Resend, kedua-duanya perlukan domain disahkan) untuk Edge Function OTP. Satu setup menyelesaikan signup confirmation, forgot password dan pengesahan pelajar.
- Semak tetapan "Confirm email" di Supabase (cadangan: mati semasa develop, hidup bila SMTP siap).

## 11. Perangkap yang pernah berlaku

- `router.back()` dari skrin di luar tab jatuh ke Home. Guna `router.replace('/profile')` (atau `/settings`, `/login`) untuk kembali.
- Route baru merah dalam VS Code: restart Expo (`-c`) dan **TypeScript: Restart TS Server**.
- `color` daripada tab bar bertaip `ColorValue`; guna `String(color)` untuk Ionicons.
- `FlatList` `numColumns={2}` dengan kad `flex: 1` membuat kad ganjil melebar. Guna sel lebar `50%` (seperti Home).
- `Alert.alert` Android maksimum 3 butang.
- Menulis `{!isOwner && (<X/>)}` di badan fungsi (bukan dalam `return`) tidak memaparkan apa-apa.
- Polisi SQL: `drop policy if exists` untuk setiap nama (lama dan baru) sebelum `create`, supaya boleh dijalankan semula.
- Bar status tak kelihatan jika `StatusBar` tak ditetapkan dan telefon dalam mod gelap (sudah dibetulkan: `<StatusBar style="dark" />`).
- Tarikh/jam guna `"en-MY"` supaya selaras dengan UI berbahasa Inggeris.

## 12. Perkara terbuka

1. Uji pada peranti iOS (semua ujian setakat ini di Android).
2. Sahkan lencana tab Inbox turun serta-merta selepas membuka chat (bergantung pada Realtime `UPDATE`).
3. Beli domain, setup SMTP, bina pengesahan pelajar, kemudian notification.
4. Padam aset template Expo yang tak digunakan dalam `assets/images` (react-logo*, expo-logo, expo-badge*, tutorial-web, logo-glow, tabIcons, android-icon-background, `expo.icon`) selepas `ios.icon` dibuang daripada `app.json`.
5. Polish kemudian: pagination dan isih Home, Home tak perlu muat semula setiap kali tab fokus, pembersihan gambar yatim bila `createListing` gagal selepas muat naik, zum gambar, kongsi, draf.
6. Pastikan `.env` tak dijejaki Git (`git ls-files | grep -i "\.env"` patut tiada output).

## 13. Cara kerja dengan Claude untuk projek ini

- Balas dalam Bahasa Melayu, ringkas. Beri laluan fail penuh; untuk fail yang banyak berubah beri **fail penuh pengganti**, untuk perubahan kecil beri tampalan yang tepat.
- SQL boleh dijalankan berulang. Terangkan perubahan polisi dahulu sebelum dijalankan.
- Jangan minta paste semula fail yang sudah dirujuk di sini, kecuali fail yang akan diubah.
- Semak sebelum menganggap sesuatu siap (minta hasil query, ujian atau tangkapan skrin) dan nyatakan apa yang belum disahkan.
- Ikut sistem reka bentuk di bahagian 4; jangan perkenalkan gaya baharu untuk satu skrin. Jangan pasang dependency baru tanpa semak alternatif sedia ada.
- Jangan simpan rahsia (kunci API, password) dalam fail ini.
