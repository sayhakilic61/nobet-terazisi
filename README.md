# Nöbet Terazisi

![CI](https://github.com/sayhakilic61/nobet-terazisi/actions/workflows/ci.yml/badge.svg)
![Lisans](https://img.shields.io/badge/Lisans-T%C3%BCm%20Haklar%C4%B1%20Sakl%C4%B1-8A2BE2)

"Yılbaşı yine bana mı yazıldı?" Destek ekibi, eczane, güvenlik, veteriner kliniği, küçük işletme: nöbet yazılan her yerde aynı tartışma çıkar. Bu araç izinleri, hafta sonlarını, tatilleri ve **geçen aydan kalanı** tartar, adil çizelgeyi yazar. Olmuyorsa neden olmadığını söyler.

**Dene:** https://sayhakilic61.github.io/nobet-terazisi/

> **EN:** Fair on-call and shift roster in the browser. Weighs weekends, holidays, days off and last month's carry-over, then minimises the spread of load. When no valid roster exists it names the exact days and people that make it impossible, and when someone drops out it ranks replacements and swaps by resulting fairness. Zero dependencies, no network.

![Nöbet takvimi](docs/ekran.png)

## Ne çözer?

| Dert | Araçta |
|---|---|
| Bayramı hep aynı kişi tutuyor | Her günün puanı var; yük puanla dengelenir |
| Geçen ay çok tutan unutuluyor | Puan tek tuşla gelecek aya devreder |
| "Bu ay çıkmıyor" | Hangi günlerde kaç kişinin yetmediğini söyler |
| Biri hastalandı | Yerine gelebilecekleri ve takasları, sonuçta oluşan farka göre sıralar |
| Ay ortasında izin çıktı | Duyurduğun günler sabit kalır, yalnızca kalanı yeniden dengelenir |
| Çizelgeyi duyurmak | Mesaj, yazdırılabilir yaprak, CSV ya da takvim dosyası (kişiye özel olabilir) |

Örnek ekipte (9 kişi, Ocak 2027, günde 2 kişi) en yüklü ile en hafif arasındaki fark 1 puan. Aynı ekip listeden sırayla yazılsa 5 puan.

## Nasıl çalışır?

```mermaid
flowchart TD
    A[İzinler, puanlar, devreden] --> B[Benzetimli tavlama<br/>yük karelerinin toplamı en küçük]
    B --> C{Boş yer kaldı mı?}
    C -- hayır --> D[Alt sınırla karşılaştır<br/>ulaşıldıysa: daha dengelisi yok]
    C -- evet --> E[Kısa pencerede kişi-nöbet eşlemesi<br/>uzun aralıkta ekip kapasitesi]
    E --> F[Tıkanan günler ve kişiler]
```

- **Bildiğini söyler, bilmediğini de.** Alt sınıra ulaşıldıysa "daha dengelisi yok" der; ulaşılmadıysa "ispatlanamadı" der.
- **Kura yok.** Aynı girdi hep aynı çizelgeyi verir; sonuç itiraz edene yeniden gösterilebilir.
- 250 küçük örnekte sonuç, bütün ihtimalleri deneyen kaba kuvvetle aynı çıktı. 400 örnekte "olmaz" uyarısı hiç yanlış alarm vermedi.

## Sınırlar

- **Yasal çalışma ve dinlenme sürelerini denetlemez.** Hukuki danışmanlık değildir; çizelgeyi iş yerinin kurallarıyla karşılaştır.
- Büyük ekipte sonuç sezgisel aramayla bulunur; en iyi olduğu her zaman ispatlanamaz. İmkânsızlığın da açıklanamadığı durumlar olabilir.
- Nöbet birimi bir gündür. Gündüz/gece vardiyası, kıdem ve yetkinlik ayrımı yok.
- Tarihi sabit resmî tatiller ([2429 sayılı Kanun](https://www.mevzuat.gov.tr/mevzuatmetin/1.5.2429.htm)) hazır; dinî bayramları, arife ve 28 Ekim yarım günlerini sen eklersin.
- Son 24 ay saklanır; tarayıcı verisi silinirse gider. Önemli çizelgeyi indir ya da yazdır.
- En fazla 40 kişi, günde 6 nöbetçi.

## Güvenlik

Ağ bağlantısı CSP ile kapalıdır. Liste yalnızca tarayıcıda saklanır. Metinler `textContent` ile basılır; CSV'de formül enjeksiyonu, takvim dosyasında satır enjeksiyonu etkisizleştirilir. İzin nedenini (hastalık gibi) yazma, yalnızca günü yaz.

## Çalıştırma

`index.html` dosyasını aç. Testler: `node --test tests/*.test.js` (Node.js 20+).

## Lisans

**Tüm Hakları Saklıdır.** Kod yalnızca görüntüleme ve inceleme içindir; yazılı izin olmadan kopyalanamaz, değiştirilemez, dağıtılamaz veya başka projelerde kullanılamaz. Ayrıntılar ve FSEK uyarısı: [LICENSE](LICENSE). Canlı sayfayı kullanmak serbesttir.
