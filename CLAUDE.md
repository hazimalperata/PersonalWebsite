# Proje kuralları — hazimalperata.com

Kişisel site, "Transit" tasarımı: işler bir metro ağının hatları ve durakları olarak anlatılır. Next.js (App Router) + next-intl + Tailwind 4 + GSAP. Tam kullanım `README.md`'de.

## Komutlar ve kapı

- Kapı: `yarn gate` (typecheck, lint, test, build). Commit'ten önce 0 dönmeli.
- Build'den sonra `yarn e2e` de koş (Playwright masaüstü + mobil, axe erişilebilirlik dahil). Önce `yarn build`, çünkü e2e son build'i sunar.
- Çıkış kodunu boruya sokmadan oku: `yarn gate > log 2>&1; echo EXIT=$?`, sonra log'a bak. `| tail` kodu gizler.
- Çok satırlı dosyayı `Write` ile yaz, heredoc kullanma. Depo CRLF olabilir: toplu yama yazarken satır sonunu kontrol et.
- Link önizleme kartı: `node scripts/og-card.mjs` `public/images/og/card.png` dosyasını yeniden üretir (yazı tipini indirdiği için ağ ister).

## Dal kuralı

- Çalışma dalı `transit`. `master` canlı site: sitenin sahibinin (Hazım) OK'si olmadan `master`'a push ya da merge yok.
- Bu dal canlıya çıkacak kopyadır: tasarım laboratuvarı sayfaları, kullanılmayan 3B logo varyantları ve laboratuvar testleri yok. Eski "Living Signal" tasarımı `signal` dalında kalır. Diğer tasarım denemeleri `lab` ve `lab2` dallarında (etiketler `design-lab-2026-10-16`, `design-lab-2026-12-20`); bu dalda ya da `master` üzerinde yeniden kurma, siteye girmez.

## İçerik ve metin kuralları

- Kullanıcıya görünen hiçbir metin iç ya da teknik bilgi sızdırmasın: sürüm, kütüphane adı, HTTP kodu, altyapı, ölçüm sayısı yok. İstisna: teknoloji (stack) satırları ve yapay zekâ bölümü. Alt bilgi yalnız "© 2026 Hazim Alper Ata".
- Bütün arayüz metni `messages/<dil>/<namespace>.json` içinde. JSX'e sabit metin yazma.
- Vaka sayfaları `content/projects/<slug>.<dil>.mdx`. Ağ (hangi proje hangi hatta, hangi ekran türünde, hangi görsel ve kliple) `src/data/network.ts`, hat renkleri `src/data/lines.ts`, haritadaki yerler `src/components/transit/map.ts`.
- Yeni proje eklemek: iki dilde içerik dosyası, `network.ts` kaydı, haritada koordinat, `messages/*/transit.json` içinde kısa etiket (ve klip varsa klip açıklaması). Adımlar `content/README.md`'de.
- Türkçe metin, galeri alt metinleri ve proje durumları sitenin sahibinin işi: yeniden yazma, taslak yaz ve sahibine ilet.
- Yalnız gerçek içerik: uydurma sayı, özellik, ekran görüntüsü ya da isim yok. "NDA" ve not ortalaması (GPA) yazma.
- Rommer uygulaması "Movement analysis for Rommer" (müşteri Rommer International) diye geçer, tek başına "Rommer" ürün adı olarak değil.
- Klipler gerçek ürünün gerçek ekranlarıdır: giriş ekranı, şifre, gerçek kişi verisi ya da geliştirici arayüzü klibe girmez. Ürünü olduğundan kötü gösteren klip (sahte veri, boş ekran) siteye konmaz.
- İş rakamı gösteren panel kayıtları (iade, sipariş, üye sayısı) test ortamından ve örnek sayılarla çekilir; `network.ts` kaydına `sampleData: true` konur, kaydın altında "Örnek veri" yazar.

## Tasarım kuralları

- Yalnız açık tema. Zemin kâğıt `#F7F5EF`, metin mürekkep `#111418`. Başka renk yalnız yedi hat rengidir ve `src/data/lines.ts`'ten gelir; başka yerde renk uydurma. Hat renginin üstündeki metin o hattın `on` rengini kullanır (kontrast).
- Yazı: Roboto Flex (başlık ve gövde) ve Martian Mono (hat kodları, küçük etiketler), `src/app/fonts.ts`. Başka yazı tipi ekleme.
- İsim CSS ile büyük harfe çevrilmez: Türkçe sayfada "HAZİM" olur. Haritadaki "HAZIM ALPER ATA" sabit metindir.
- Bileşen sınıfları `tn-` önekiyle. Ortak parçalar `src/components/transit/`, ana sayfa `src/components/home/`, durak sayfası `src/components/work/`.
- Medya çerçevesi (telefon, tarayıcı, pencere, oyun kartı, sistem çizimi) projenin `surface` değerinden ve medyanın oranından seçilir (`WorkMedia.tsx`); proje adına göre özel durum yazma.
- Hareket kapısı tek: `useMotionEnabled()` (`src/lib/useMotionEnabled.ts`, `prefers-reduced-motion`). Yeni kodda `matchMedia` ile ayrı kapı kurma. CSS animasyonları `@media (prefers-reduced-motion: no-preference)` içinde durur.
- Durak sayfasının canlı 3B sahnesi yalnız 900 px ve üstü görünümde açılır: `useWideViewport()` (`src/lib/useWideViewport.ts`) bir yerleşim denetimidir ("yer var mı"), hareket kapısı değildir; tek hareket kapısı `useMotionEnabled()` kalır. Sahne ve `three` ancak o zaman, sayfa boştayken ayrı parçalar olarak yüklenir; dar ekranda, telefonda ve ana sayfada video kalır.
- Üç boyutlu logo yalnız ana sayfanın koyu iletişim bölümünün arkasında durur: 21. giriş (Assemble), `src/components/home/ContactMark.tsx`. Parçalar uzaktan gelir, kilitlenir, tek beyaz ışık bandı geçer, ışık dinlenme düzeyine iner; sonra işaret fareyle birkaç derece eğilir. Yalnız beyaz ışık; açık tema ve diğer kurallar değişmez.
- Logo kodu ve `three` ana sayfanın kendi JavaScript'inde yoktur: bölüm ekrana yaklaşınca (bir ekran payı), sayfa boştayken ve hareket serbestse `import()` ile ayrı parça olarak istenir (`markGate.ts`). O zamana kadar, azaltılmış harekette, WebGL yokken, `saveData` açıkken ve hata sonrasında düz SVG işaret (`FlatMark`) aynı yerde durur. Giriş, bölümün yaklaşık %40'ı görününce başlar ve ziyaret başına bir kez oynar. Durak sayfalarında logo yok.
- Logo laboratuvarı (`/lab/logo3d`, 1-21 varyant) ve sahne laboratuvarı (`/lab/scene3d`) bu dalda yok: `/lab/*` 404 verir. Laboratuvar `transit-logo3d` dalında (etiket `logo3d-2026-12-21`) ve `transit` dalında durur; siteye yalnız 21. giriş girer (`variants/assemble.ts` içindeki `createSite`). Motor (`engine.ts`) yalnız verilen `factory` ile çalışır; varyant yükleyici, `stats` ve `introAt` yok. Laboratuvar işi için o dallara git, bu dalda yeniden kurma.
- GSAP `src/components/transit/gsap.ts` üzerinden alınır. Lenis yok, ikinci bir `requestAnimationFrame` döngüsü ekleme.
- DOM yalnız `transform` ve `opacity` anime eder (istisna: SVG hat çizimi ve harita kamerası). Hiçbir şey sıfırdan ölçeklenmez.
- Azaltılmış harekette ve telefonda yolculuk sabitlenmez: duraklar hat hat alt alta listelenir, bütün metin ve medya görünür. Bu yol sıfır sayfa hatasıyla çalışmalı.
- Sayfa başına tek h1, atla bağlantısı ve görünür odak kalır. Süs amaçlı SVG'ler `aria-hidden`; harita bağlantılarının erişilebilir adı görünen metni içerir. Dış bağlantılar `target="_blank" rel="noopener noreferrer"` + `a11y.externalLink` gizli metni.
- Para isteyen paket, servis ya da font yok.

## Bilinen tuzaklar

- Next 16: `params` await edilir, `src/proxy.ts` ve `global-not-found` yerinde kalır. Emin olmadığın API için `node_modules/next/dist/docs/`'a bak.
- Yerelde `/_vercel/insights/script.js` 404 verir. Beklenen, `<Analytics />` kalacak.
- Headless Chromium H.264 klipleri çözemez ve video oynarken ekran görüntüsünde takılır. Kendi görüntü betiklerinde `page.route("**/*.mp4", r => r.abort())` kullan; kliplerin oynadığını gerçek tarayıcıda kontrol et.
- e2e testleri animasyonun bitmesini sayfanın kendi işaretinden bekler (`e2e/helpers.ts`, `waitForSettled`). Testi geçirmek için hareketi kısma ya da sabit bekleme ekleme.
- Emülatörden alınan telefon kayıtları 9:16'ya siyah kenarla doldurulmuş gelebilir: klibi gerçek ekran oranına kırp ve `network.ts`'teki genişliği ona göre yaz, yoksa telefon çerçevesinde siyah şerit kalır.
