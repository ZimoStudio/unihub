# UniHub: Project Context

Tampal fail ini di awal chat baru (atau letak dalam Claude Project) supaya tak perlu terangkan semula. Kemas kini bila ada fitur siap atau keputusan berubah.

Terakhir dikemas kini: 2026-12-17

## 1. Ringkasan

UniHub ialah marketplace mobile untuk pelajar universiti: jual beli barang terpakai, chat terus dalam app, dan lencana Student untuk pengguna yang disahkan. Sasaran awal: **UiTM** (domain `student.uitm.edu.my`).

- Repo: https://github.com/ZimoStudio/unihub (public)
- Bahasa UI app: **English**. Bahasa perbualan dengan Claude: **Bahasa Melayu santai**.
- Peringkat: develop (Expo Go, diuji di Android sahaja). Belum ada domain sendiri.
- Status: fungsi teras, audit keselamatan, redesign biru (gaya marketplace), Wishlist, Cart, Categories dan Browse (tapis/isih) siap. Baki: SMTP, pengesahan pelajar (deploy dan ujian), notification, ujian iOS.

## 2. Stack

- Expo SDK 58 (`~58.1`), React Native, TypeScript, **expo-router** (file-based, kod di `src/app`, typed routes hidup)
- **Supabase**: Auth (email + password), Postgres + RLS, Storage, Realtime, Edge Functions
- `react-hook-form` + `zod` + `@hookform/resolvers`
- `expo-image` (semua gambar jauh), `expo-image-picker`, `expo-image-manipulator`, `expo-status-bar`, `react-native-toast-message`, `@expo/vector-icons` (Ionicons sahaja)
- Fon: Bricolage Grotesque (display/heading), Instrument Sans (body)
- Jalankan: `npx expo start -c`. **Wajib guna `-c` dan biarkan app dimuat sekali bila menambah/menamakan semula laluan (route)**, kalau tidak `tsc` mengadu laluan baru tak sah.
- `tsconfig.json`: `include` dihadkan kepada `src` dan `exclude` mengandungi `supabase`, supaya kod Deno (Edge Functions) tak dikompil sebagai kod app.
- Tiada Firebase. Auth sepenuhnya Supabase Auth.
- Persekitaran pembangun: **Windows (cmd)**. Arahan berbilang baris dengan `\` tak berfungsi; tulis satu baris.

## 3. Struktur fail

```
src/
  app/
    _layout.tsx             RootGuard (AuthProvider, OnboardingProvider, SavedProvider, StatusBar dark, Toast)
    onboarding.tsx
    (auth)/  _layout, login, register, forgot-password
    (tabs)/  _layout, index (Home), categories, wishlist, inbox, profile (Account)
    listing/[id].tsx        butiran listing (paparan pembeli dan paparan pemilik)
    chat/[id].tsx
    browse.tsx              hasil listing dengan isih dan tapis (params: categoryId, title, q)
    cart.tsx                cart (dikumpul mengikut penjual)
    sell.tsx                cipta listing; dengan ?id= ialah mod edit
    seller.tsx              Seller center (urus listing: Edit, Mark as sold, Delete)
    edit-profile.tsx, settings.tsx, blocked-users.tsx, verify-student.tsx
  components/
    Asas: Button, TextField, ChipSelect, Screen, Logo, BrandMark, AppToast, MenuRow
    Paparan: Avatar, IconButton, PriceDisplay, Skeleton, EmptyState, ErrorState, StudentBadge
    Home/senarai: SearchBar, CategoryItem, ListingCard (+ListingCardSkeleton), PromoBanner, FeatureStrip, FilterChip
    Sheet: BottomSheet, ConfirmSheet, DeleteListingSheet, FilterSheets (Sort, Price, Condition, Location), SafetyMenu (menu, block, report dalam satu sheet)
    Simpan: FavoriteButton, CartButton
    Auth: AuthHeader, AuthFooter
  constants/ appTheme.ts, features.ts
  context/   AuthContext, OnboardingContext, SavedContext (id Wishlist dan Cart)
  hooks/     use-unread-count.ts
  lib/       auth, chat, errors, listings, safety, saved, storage, student, category-icon, supabase, toast, validation
  types/     listing.ts
supabase/functions/   _shared/student.ts, request-student-otp, verify-student-otp   (kod Deno)
assets/images/        ikon, splash, adaptive icon dan favicon jenama (biru)
```

## 4. Sistem reka bentuk

Semua gaya guna objek `theme` dari `@/constants/appTheme`. Jangan letak warna, saiz fon atau jejari literal dalam skrin.

- **Warna (palet biru, disampel daripada rujukan):** primary `#006BE6`, primaryDark `#0050B3`, primarySoft `#ECF5FE`, accent `#FEB30D` (lencana Student), background `#F4F7FD`, surface `#FFFFFF`, placeholder `#E8EDF5`, text `#1E2125`, textMuted `#5F6B7A`, border `#E3E8F0`, danger `#B42318`, dangerSoft `#FDE8E6`, success `#1F7A4D`, successSoft `#E3F4EA`, disabled `#8A94A3`, white, overlay `rgba(17,24,39,0.55)`.
- **Jejari:** sm 8, md 12, lg 16, full 999. **Sempadan:** `theme.border.width` (1px). **Bayang:** `theme.shadow.card` dan `raised`.
- **Skala fon:** xs 12, sm 14, md 16, lg 18, xl 22, xxl 28 (tajuk skrin guna `fonts.display` + `font.xxl`).
- **Fon:** display `BricolageGrotesque_800ExtraBold`, heading `BricolageGrotesque_700Bold`, body `InstrumentSans_400Regular`, bodyBold `InstrumentSans_600SemiBold`.
- **Peraturan:** label sentence case, harga warna jenama (`PriceDisplay`), gambar jauh guna `expo-image`, pemuatan guna `Skeleton`, kosong guna `EmptyState`, ralat guna `ErrorState` dengan "Try again", butang kembali guna `IconButton` + `router.replace(...)`, sasaran sentuh ~44px.
- **Popup:** jangan guna `Alert.alert` atau `Modal` asas. Guna `BottomSheet` (naik dari bawah, tajuk di tengah, butang ✕, butang utama penuh lebar, "Reset" atau "Cancel" di bawah). `ConfirmSheet` untuk pengesahan (`onConfirm` mesti **melempar** ralat; sheet memaparkannya sendiri kerana toast berada di belakang `Modal`).
- **Rupa Home:** baris atas `BrandMark` + carian + `CartButton`, jubin kategori, banner `PromoBanner` (ajakan sebenar, tiada diskaun palsu), `FeatureStrip`, kad produk tanpa bingkai. Banner dan jalur ciri disembunyikan bila mencari/menapis.
- **Bar tab (5):** Home, Categories, Wishlist, Inbox (lencana belum baca), Account. Tiada tab Sell: menjual hanya melalui Account, Seller center.
- **Jenama:** "u" tebal putih dengan titik segi empat kuning pada latar biru. Ikon dan splash baru hanya kelihatan dalam development build atau APK, bukan Expo Go.

## 5. Pangkalan data (Supabase)

RLS hidup pada semua jadual: `profiles`, `categories`, `listings`, `conversations`, `messages`, `blocks`, `reports`, `favorites`, `cart_items`, `allowed_domains`, `student_verifications`.

- **profiles**: `id` (= auth.users.id), `full_name`, `avatar_url`, `phone`, `is_student_verified`, `student_email`, `university`, `created_at`. Dicipta oleh trigger `on_auth_user_created` → `handle_new_user()`. `authenticated` boleh SELECT `id, full_name, avatar_url, created_at, is_student_verified, university` dan UPDATE `full_name, avatar_url, phone` sahaja; tiada INSERT/DELETE; `anon` tiada akses. Telefon dan email pelajar sendiri dibaca melalui RPC `get_my_profile()` (security definer, `search_path=public`, hanya baris `auth.uid()`).
- **listings**: `id, seller_id, title, price, description, category_id, condition (new|like_new|used), location, images (array URL), status (active|sold|hidden), created_at`. SELECT untuk `authenticated` sahaja (aktif atau milik sendiri). Hanya pemilik boleh INSERT/UPDATE/DELETE; `seller_id` tak boleh dipindahkan. Edit listing guna UPDATE biasa (tiada SQL khas).
- **categories**: baca sahaja. Lajur `icon` digunakan jika nama ikon Ionicons sah; jika tidak ikon dipilih daripada nama kategori (`lib/category-icon.ts`).
- **conversations / messages**: satu perbualan = satu pembeli + satu listing (`unique (listing_id, buyer_id)`). Hanya peserta boleh baca dan hantar; tiada UPDATE/DELETE (penanda baca melalui RPC `mark_conversation_read`). Realtime hanya pada `messages`.
- **blocks** + `is_blocked_with(other)` (dua hala, security definer). Polisi _restrictive_: `Hide blocked sellers` (listings), `Hide blocked conversations`, `No conversation with blocked` (conversations), `No message in blocked conversation` (messages).
- **reports**: `reporter_id, reported_user_id, listing_id?, reason (spam|scam|inappropriate|harassment|other), details, status`. User hanya boleh INSERT; unique index mengelak pendua (`23505`). `listing_id` tanpa FK supaya laporan kekal bila listing dipadam.
- **favorites** dan **cart_items**: `(user_id, listing_id)` kunci utama, `created_at`. Pemilik sahaja boleh SELECT, INSERT, DELETE; INSERT hanya untuk listing yang bukan milik sendiri dan yang boleh dilihat. Tiada UPDATE.
- **RPC baca sahaja** (`security invoker`, jadi RLS terpakai): `category_counts()` dan `listing_locations(max_rows)` untuk bilangan item kategori dan cadangan lokasi.
- **allowed_domains** (ada `student.uitm.edu.my`) dan **student_verifications**: tak boleh diakses client.
- **Storage**: bucket `avatars` (awam, 2 MB) dan `listing-images` (awam, 5 MB), jpeg/png/webp sahaja; tulis hanya dalam folder `auth.uid()` sendiri.
- `keep_alive()` hanya memulangkan `'ok'`.

## 6. Audit keselamatan

- 45 ujian SQL (menyamar user A, B dan anon, dibatalkan di hujung) lulus untuk profil, listing, chat, block dua hala dan report. Masalah yang ditemui telah dibetulkan: `anon` boleh baca listing, report hilang bila listing dipadam, hak berlebihan dan hak tulis pada `categories`.
- Jadual `favorites`, `cart_items` dan dua RPC ditambah selepas audit itu. Polisi dan grant dalam bahagian 5 ialah yang direka; **query semakan `pg_policies` dan grant untuk jadual baru belum disahkan hasilnya**.
- Dibiarkan sengaja: fungsi trigger (`handle_new_user`, `on_message_insert`, `set_updated_at`) masih boleh di-execute oleh `anon` (tak boleh dipanggil melalui API).
- `.env` ada dalam `.gitignore`. Jangan sertakan `.env` bila berkongsi kod; tukar `service_role` key jika pernah diletakkan di situ.

## 7. Fitur dan status

| Fitur                                                                            | Status                                                                                                     |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Auth, onboarding, forgot password (kod 6 digit)                                  | Siap. Email sebenar bergantung pada SMTP (bahagian 10)                                                     |
| Home baharu (banner, kategori, kad produk)                                       | Siap                                                                                                       |
| Categories (bilangan item), Browse (isih, harga, keadaan, lokasi, pagination 20) | Siap, 10 ujian lulus                                                                                       |
| Wishlist (hati pada kad dan halaman listing, tab Wishlist)                       | Siap                                                                                                       |
| Cart (tambah, buang, dikumpul ikut penjual, "Message seller")                    | Siap                                                                                                       |
| Sell, Edit listing, Seller center, paparan pemilik (urus dan mesej tentang item) | Siap                                                                                                       |
| Profil, edit profil, Settings, Blocked users                                     | Siap                                                                                                       |
| Chat dalam app (realtime, "Read", lencana tab)                                   | Siap                                                                                                       |
| Block dan report (bottom sheet)                                                  | Siap                                                                                                       |
| Pengesahan pelajar (Edge Functions + skrin)                                      | Kod siap; **deploy dan ujian belum disahkan**; hanya boleh diuji dengan email sendiri sehingga domain siap |
| Notification mesej baru                                                          | Belum (perlu development build + FCM)                                                                      |
| Ujian iOS                                                                        | Belum                                                                                                      |

## 8. Keputusan yang sudah dibuat

- Chat dalam app, bukan WhatsApp (nombor telefon kekal privat).
- Block menyembunyikan listing dan perbualan dua hala (RLS).
- Forgot password guna kod dalam email (templat Reset Password guna `{{ .Token }}`); `RootGuard` ada pengecualian untuk `(auth)/forgot-password`.
- **Cart bukan keranjang bayaran:** barang terpakai sepunya satu unit dan tiada bayaran dalam app. Cart mengumpul barang mengikut penjual dan "Message seller" menghantar satu mesej chat yang menyenaraikan semua barang. Tiada butang Checkout. Had 20 barang. Barang yang sold atau tersembunyi ditunjuk "No longer available". Satu chat terikat pada satu listing, jadi chat dibuka atas barang pertama.
- Harga ditapis dengan dua medan RM (tanpa gelangsar), lokasi ialah teks "mengandungi" dengan cadangan popular.
- Menjual dipisahkan daripada membeli: tiada tab Sell; "Post an item" berada dalam bahagian Selling di Account dan dalam Seller center.
- Tiada rating, loceng notifikasi atau checkout kerana datanya tiada.
- Email: Edge Function **tak boleh guna SMTP** (port 25, 465 dan 587 disekat). Rancangan: Gmail khas sebagai SMTP Supabase untuk email Auth (forgot password, signup) sementara; OTP pelajar guna API email HTTPS (Brevo atau Resend) selepas domain siap.

## 9. Pengesahan pelajar

- Fail: `supabase/functions/request-student-otp` (semak domain, had hantar semula 1 minit dan 5 sejam, hash HMAC dengan `OTP_PEPPER`) dan `verify-student-otp` (had 5 percubaan, set `is_student_verified`, `student_email`, `university` melalui service role). Klien: `lib/student.ts` dan `app/verify-student.tsx`.
- Deploy (satu baris setiap arahan): `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase secrets set RESEND_API_KEY=... OTP_PEPPER=... DEV_ALLOWED_EMAIL=...`, `npx supabase functions deploy request-student-otp`, `npx supabase functions deploy verify-student-otp`.
- Pengirim ujian Resend (`onboarding@resend.dev`) hanya boleh menghantar kepada email akaun Resend sendiri. Untuk pelajar sebenar: domain disahkan, `RESEND_FROM`, dan `npx supabase secrets unset DEV_ALLOWED_EMAIL`.
- Bendera `constants/features.ts` (`studentVerification`) mengawal banner "Verify now" di Home dan butang di Account. Letak `false` bila berkongsi app dengan penguji lain sebelum domain siap.
- Onboarding slaid 2 sudah menjanjikan lencana Student, jadi fitur ini perlu siap sebelum launch.

## 10. Email dan domain (penghalang sebelum launch)

- Email bawaan Supabase: hanya kepada ahli organisasi projek, had 2 mesej sejam, untuk ujian sahaja.
- Pilihan percuma sementara: akaun Gmail khas dengan app password (2-Step Verification) sebagai custom SMTP Supabase (`smtp.gmail.com`, port 465). Had praktikal kira-kira 100 hingga 500 email sehari. **Status: belum disahkan sudah dipasang.**
- Untuk launch: beli domain, guna Brevo atau Resend (kedua-duanya perlukan domain disahkan). Satu setup menyelesaikan signup confirmation, forgot password dan OTP pelajar.
- Semak tetapan "Confirm email" di Supabase (cadangan: mati semasa develop, hidup bila SMTP siap).

## 11. Perangkap yang pernah berlaku

- `router.back()` dari skrin di luar tab jatuh ke Home. Guna `router.replace(...)` (chat kembali ke `/inbox`, Settings ke `/profile`, dan seterusnya).
- Laluan baru merah: `npx expo start -c` sampai app dimuat, kemudian `tsc`. Dalam VS Code, **TypeScript: Restart TS Server**.
- `ListEmptyComponent` dan `ListFooterComponent` tak menerima `null`; guna `undefined`.
- `color` daripada tab bar bertaip `ColorValue`; guna `String(color)` untuk Ionicons.
- `FlatList` `numColumns={2}` dengan kad `flex: 1` membuat kad ganjil melebar. Guna sel `width: "50%"`.
- Teks kosong dalam senarai terbalik (chat): jangan guna `scaleY: -1` pada teks.
- `Alert.alert` Android maksimum 3 butang dan tak boleh digayakan (gantikan dengan `ConfirmSheet`).
- Toast berada di belakang `Modal`; paparkan ralat dalam sheet.
- Menulis `{!isOwner && (<X/>)}` di badan fungsi (bukan dalam `return`) tidak memaparkan apa-apa.
- Polisi SQL: `drop policy if exists` untuk setiap nama sebelum `create`, supaya boleh dijalankan semula.
- Bar status tak kelihatan jika `StatusBar` tak ditetapkan dan telefon dalam mod gelap (dibetulkan dengan `<StatusBar style="dark" />`).
- Tarikh dan jam guna `"en-MY"` supaya selaras dengan UI berbahasa Inggeris.

## 12. Perkara terbuka

1. Pasang SMTP Gmail dan uji forgot password ke email yang bukan ahli projek Supabase.
2. Sahkan polisi dan grant `favorites` dan `cart_items` (query semakan `pg_policies` dan `information_schema.role_table_grants`).
3. Deploy dan uji pengesahan pelajar dengan email sendiri; letak bendera `false` bila berkongsi app.
4. Uji pada peranti iOS (semua ujian setakat ini di Android) dan sahkan lencana tab Inbox turun serta-merta selepas membuka chat.
5. Beli domain, setup Brevo atau Resend, kemudian buka pengesahan pelajar untuk pelajar sebenar.
6. Notification mesej baru (development build + FCM).
7. Padam aset template Expo yang tak digunakan dalam `assets/images` (jika belum) dan pastikan `.env` tak dijejaki Git.
8. Polish kemudian: Home tak perlu muat semula setiap kali tab fokus, pembersihan gambar yatim bila cipta atau edit listing gagal selepas muat naik, zum gambar, kongsi, draf, chat berasingan setiap barang dalam cart.

## 13. Cara kerja dengan Claude untuk projek ini

- Balas dalam Bahasa Melayu, ringkas. Beri laluan fail penuh; untuk fail yang banyak berubah beri **fail penuh pengganti**, untuk perubahan kecil beri tampalan yang tepat.
- SQL boleh dijalankan berulang. Terangkan perubahan polisi dahulu sebelum dijalankan.
- Jangan minta paste semula fail yang sudah dirujuk di sini, kecuali fail yang akan diubah.
- Semak sebelum menganggap sesuatu siap (minta hasil query, ujian atau tangkapan skrin) dan nyatakan apa yang belum disahkan.
- Ikut sistem reka bentuk di bahagian 4; jangan perkenalkan gaya baharu untuk satu skrin. Jangan pasang dependency baru tanpa semak alternatif sedia ada.
- Jangan simpan rahsia (kunci API, password, app password) dalam fail ini.
