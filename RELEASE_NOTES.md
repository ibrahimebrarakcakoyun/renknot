### v1.2.2 — Bütünleşik İkonlar, Tam Çoklu Dil, Onaylı Hatırlatıcı, Tam Ekran Ayarlar ve Drive Klasörü

- **Google Hesabı Erişim Uyarısı İyileştirildi:** Uygulama Google Cloud üzerinde test modundayken yetkisiz e-posta ile giriş yapıldığında oluşan **Hata 403 (`access_denied`)** için 5 dilde açıklayıcı yönlendirme mesajı eklendi.
- **Google Drive Yedekleri Tek Klasörde:** Tüm yeni yedekler, otomatik senkronizasyon dosyası ve ek dosyalar artık Google Drive’da otomatik oluşturulan **“RenkNot Yedekleri”** klasörüne kaydedilir. Daha önce ana dizinde kalmış mevcut RenkNot yedekleri ve ekleri bir sonraki senkronizasyonda veri kaybı olmadan otomatik olarak bu klasörün içine taşınır; yedek geri yükleme listesinde yalnızca gerçek yedek dosyaları gösterilir.
- **Tam Ekran Ayarlar ve Belirgin Mobil Sekme Düğmeleri:** Ayarlar artık küçük açılır pencere yerine **tam ekran** olarak açılır. Mobilde üstteki **Genel, Google Yedekleme ve Güncelleme** düğmeleri kesilme olmadan geniş, yüksek kontrastlı ve kolay dokunulabilir 2 satırlı düzene taşındı; masaüstünde sol kenar çubuğuyla **5 düzenli bölüm** sunar.
- **Kapsamlı Çoklu Dil Revizyonu (Tam Çeviri):** **Türkçe, English, Deutsch, Français ve Español** dilleri eksiksiz tamamlandı. Menüler, klasörler, **varsayılan kategoriler** (*Hızlı Ses, Genel, İş, Alışveriş, Fikir, Sağlık, Kişisel*), 9 not rengi, sıralama/görünüm filtreleri, not kartları, **Not Düzenleyici**, **Hızlı Sesli Not**, **Masaüstü Widget**, **Hatırlatıcı & Tarih/Saat Seçici**, **Takvim**, **Ayarlar** ve senkronizasyon/hata bildirimleri çevrimdışı çalışan yerleşik dil paketleriyle anında çevrilir.
- **Masaüstü ile Bütünleşik Mobil ve PWA İkonları:** RenkNot’un Windows masaüstü simgesindeki renkli not defteri tasarımı esas alınarak Android uygulama simgeleri (normal, yuvarlak ve uyarlanabilir ikonlar), zifiri siyah açılış ekranı (splash screen), Web/PWA simgeleri, iOS Ana Ekran simgesi ve üst çubuk logosu tek görsel kimlikte birleştirildi.
- **Onay Mekanizmalı Tarih, Saat ve Dakika Seçici:** Hatırlatıcılarda sabit saat/dakika yerine istediğiniz **tarihi, saati (00–23) ve dakikayı (00–59)** 1 dakikalık hassasiyetle seçebilirsiniz. Hem not düzenleyicide hem de hızlı sesli not ekranında yapılan değişiklikler taslak olarak bekler ve yalnızca **“Onayla”** düğmesine bastığınızda devreye girer.

---

### v1.2.1 — Esnek Saat Seçici, Çoklu Dil, OLED Karanlık Tema ve Windows İkonu

- **Tam Tarih, Saat ve Dakika Seçici:** Hatırlatıcı ayarlarında sabit saat seçenekleri kaldırılarak artış/azalış okları, Bugün/Yarın kısayolları ve serbest saat/dakika girişi eklendi.
- **Çoklu Dil Desteği:** Ayarlar → Genel bölümüne **Türkçe, English, Deutsch, Français ve Español** dil geçişi eklendi.
- **Zifiri Karanlık (OLED Siyah) Tema:** Karanlık tema kömür grisi tonlardan gerçek **#000000 zifiri siyah** görünüme geçirildi; ana ekran, pencereler, Android sistem çubukları, Windows widget’ı ve not kartları yüksek kontrastlı OLED siyah tasarımına kavuştu.
- **Windows Masaüstü Uygulama İkonu:** RenkNot için çok boyutlu `icon.ico` simgesi oluşturuldu ve masaüstü kurulum, görev çubuğu ve widget pencerelerine bağlandı.
- **Windows Paketleme Düzeltmesi:** `icon.ico` dosyası paketlemeye her zaman dahil olan `public/icon.ico` konumuna taşındı.

---

### v1.2.0 — Masaüstü Widget, Arka Plan Sesli Not ve Tam Ekran Güncelleme Deneyimi

- **Windows Masaüstü Widget’ı:** Her zaman diğer pencerelerin üstünde duran, yalnızca sizin kapattığınızda kapanan ve uygulama içinden açılıp kapatılabilen masaüstü widget’ı eklendi.
- **Windows Otomatik Başlama:** Bilgisayar açıldığında RenkNot’un otomatik başlatılması seçeneği Ayarlar bölümüne eklendi.
- **İlk Cümleden Otomatik Başlık:** Not başlığı boş bırakıldığında ilk cümleyi veya ilk liste maddesini otomatik başlık olarak atama özelliği eklendi.
- **Kilit Ekranı & Arka Planda Sesli Not (Android):** Hızlı Ayarlar kutucuğu, kilit ekranı/ana ekran kısayolu ve widget üzerinden uygulamayı açmadan arka planda ses kaydı alıp metne çevirme ve kaydetme desteği getirildi.
- **Tam Ekran Sürüm Notları Ekranı:** Güncelleme sonrası ilk açılışta sürüm yenilikleri tam ekran gösterilir; kapatıldıktan sonra Ayarlar → Güncelleme bölümünden tekrar incelenebilir.
- **Ayarlar → Güncelleme Alanı Yenilendi:** Kurulum dosyaları ve indirme bağlantıları tek yerde toplandı; sürüm notları okuma alanı dikey olarak genişletildi.

---

### v1.1.4 — Web / PWA Otomatik Güncelleme İyileştirmesi

- **Anında Sürüm Yenileme:** Web/PWA sürümünün eski önbellekte takılı kalmasını önlemek için Service Worker (`skipWaiting`, `clientsClaim`, eski önbellek temizliği) ve sunucu tarafı `no-cache` başlıkları güncellendi.
- **Otomatik Bildirim ve Manuel Yenileme:** Yeni sürüm yayınlandığında arka planda algılanıp üstte bildirim gösterilir; Ayarlar → Güncelleme bölümüne notlarınızı ve ekli dosyalarınızı koruyarak sadece uygulama dosyalarını yenileyen güncelleme ve önbellek temizleme düğmeleri eklendi.

---

### v1.1.0 — Sadeleştirilmiş Arayüz ve Yeni Not Deneyimi

- **Yenilenen UI ve UX Tasarımı:** Üstteki kalabalık çubuklar sadeleştirildi; renkler, klasörler (Aktif, Arşiv, Çöp), sıralama ve görünüm seçenekleri açılır filtre penceresine taşındı.
- **Mobil Hamburger Menü:** Mobilde tüm gezinme ve filtre kontrolleri yan menü çekmecesinde toplandı.
- **Tek “Yeni Not” Düğmesi:** Hem masaüstünde hem de mobilde sağ alt köşeye konumlanan tek düğmeden **Metin Notu, Kontrol Listesi, Sesli Not ve Hızlı Sesli Not** seçeneklerine erişim sağlandı.
- **Temizlenen Not Düzenleyici:** Not yazma ekranı daha ferah bir düzene ve erişilebilir alt işlem çubuğuna kavuşturuldu.

---

### v1.0.0 — RenkNot İlk Sürüm

- **Renkli Notlar ve Kontrol Listeleri:** 9 farklı renkte metin notları ve madde işaretli kontrol listeleri, kategori/etiket yönetimi, çizgili kağıt modu ve yazı boyutu ayarları.
- **Düzen ve Güvenlik:** Not sabitleme, arşivleme, çöp kutusu, PIN ile not kilitleme ve anlık arama.
- **Ses Kaydı ve Dosya Ekleri:** Notlara ses kaydı, fotoğraf ve dosya (200 MB’a kadar yerel depolama) ekleme ve çevrimdışı yerel ses-metin çevirisi.
- **Kalıcı Hatırlatıcılar ve Takvim:** Tek seferlik, günlük, haftalık, aylık ve aralıklı hatırlatıcılar; iptal edene kadar tekrar eden kalıcı alarm modu, özel sesler ve dahili takvim.
- **İsteğe Bağlı Bulut & Çevrimdışı Çalışma:** Google hesabı olmadan tamamen çevrimdışı kullanım; isteğe bağlı Google Drive yedekleme ve Google Takvim senkronizasyonu.
