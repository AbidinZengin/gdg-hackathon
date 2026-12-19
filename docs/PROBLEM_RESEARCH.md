# Problem Araştırması: AI Çağında Verimsiz Öğrenme

> Hipotez: Bilgiye aşırı hızlı erişim, öğrencilerin önemli bilgiyi ayırt etmeden tüketmesine ve kısa sürede unutmasına yol açıyor.

## 1. Ölçek: Sorun kimi etkiliyor?

| Bulgu | Kaynak |
|---|---|
| İngiltere'de lisans öğrencilerinin **%95'i** AI kullanıyor, **%94'ü** notlandırılan işlerde üretken AI'dan destek alıyor (2025'te %88, 2024'te %53). | HEPI Student GenAI Survey 2026 (n=1.054) |
| Türkiye'de 1.402 öğrencide AI ilgisi ve kullanımı "orta düzeyin üzerinde". Mühendislik ve sağlıkta kullanım daha yüksek. | Çatman, Topsakal, Saatçioğlu, 2025 (DergiPark) |
| Öğrenci–AI sohbetlerinin **%47'si "direct"**, yani amaç hızlıca cevap almak. En yaygın kullanım **içerik üretmek** (%39,3), bunu özetleme ve düzenleme izliyor. | Anthropic Education Report, 2025 (574.740 sohbet) |

Not: Türkiye için ulusal ölçekte bir kullanım oranı bulunamadı. Eldeki çalışmalar kolayda örnekleme dayanıyor.

## 2. Etki: AI ile çalışmak öğrenmeyi nasıl etkiliyor?

### 2.1 Performans yükseliyor ama öğrenme düşüyor (güçlü kanıt)
- **Bastani ve ark., PNAS 2025: Türkiye, yaklaşık 1.000 lise öğrencisi, saha deneyi.**
  - Pratik sırasında GPT-4 erişimi performansı artırdı: GPT Base ile %48, GPT Tutor ile %127.
  - AI kaldırılıp sınava girildiğinde **GPT Base grubu kontrol grubundan %17 daha kötü** sonuç aldı.
  - Öğrenmeyi koruyacak şekilde tasarlanmış **GPT Tutor grubunda zarar görülmedi**, sonuçlar kontrol grubuyla istatistiksel olarak aynıydı.
  - Yazarlara göre öğrenciler AI'ı "koltuk değneği" gibi kullandı.
- **Barcaui, 2026 (RCT):** ChatGPT ile çalışan grup, 45 gün sonraki hatırlama testinde geleneksel kaynak kullanan gruptan düşük kaldı. Geleneksel grubun doğru oranı %68,5'ti. Tek araştırmacılı, küçük örneklemli bir çalışma.

### 2.2 Bilgi yüzeysel kalıyor (güçlü kanıt)
- **Melumad ve Yun, PNAS Nexus 2025: 7 deney, 10.000'den fazla katılımcı.** LLM özetinden öğrenenler, aynı bilgiyi web linklerinden öğrenenlere göre **daha yüzeysel bilgi** edindi. Fark, olgular aynı olduğunda da sürdü.
- Önerilen mekanizma: Kaynağı bulma ve **sentezleme adımı** atlanıyor. Kalıcı öğrenmeyi sağlayan adım tam olarak bu.

### 2.3 Öğrenci bildiğini sanıyor (güçlü kanıt)
- **Bastani 2025:** AI ile çalışan öğrenciler sınavda daha başarılı olduklarını düşündü, ama değillerdi.
- **Fernandes ve ark., CHI '25 (n=246 + 452):** AI ile performans 3 puan arttı, ama katılımcılar performanslarını **4 puan fazla tahmin etti**. Bu fazla tahmin zayıf ya da güçlü herkeste görüldü. AI okuryazarlığı yüksek olanların öz değerlendirmesi daha da kötüydü.

### 2.4 Eleştirel düşünme ve zihinsel yükü dışarı devretme (orta kanıt, korelasyonel)
- **Gerlich, Societies 2025 (n=666):** Sık AI kullanımı ile eleştirel düşünme arasında negatif ilişki bulundu. İlişkiye aracılık eden etken, bilişsel yükü AI'a devretmek. **17–25 yaş** grubu en bağımlı grup.
- **MIT "Your Brain on ChatGPT":** İkinci el kaynaklara göre bu grup kendi yazdığı metni hatırlamakta zorlandı ve araştırmacılar buna "bilişsel borç" dedi. Birincil kaynak doğrulanmadı.

## 3. Kök neden: Sorun AI'dan önce de vardı, AI onu büyütüyor

- **Karpicke, 2009:** Öğrencilerin **%84'ü** tekrar okuyarak çalışıyor, sadece **%11'i** kendini düzenli test ediyor. Öğrenciler en etkili yöntem olan hatırlama pratiğine en az güveni duyuyor.
- Sebep **akıcılık yanılsaması**: Okuduğun metin tanıdık geldiği için onu bildiğini sanıyorsun. Öğrencilerin kendi beyanına göre etkili yöntemlerden kaçmasının asıl sebebi zaman ve çaba.
- **AI bu yanılsamayı güçlendiriyor:** Cevap anında, akıcı ve ikna edici geliyor. Öğrenci aradaki zihinsel çabanın hiçbirini yapmıyor ama "anladım" hissi yine de oluşuyor (bkz. 2.2 ve 2.3).
- **Google etkisi (Sparrow, 2011):** "Nerede bulacağımı hatırlıyorum, kendisini değil." Tekrar çalışmalarında etki yaklaşık yarı büyüklükte çıktı, yani tartışmalı bir bulgu.

## 4. "Önemliyi ayırt edememe" ayağı (zayıf kanıt, doğrulanması gerekiyor)

- Bu hipotez için **doğrudan ölçüm bulunamadı.**
- Dolaylı kanıt: Strathclyde tezinde (n=200) içerik fazlalığı, dijital yorgunluğun en güçlü yordayıcısı çıktı.
- Üniversitelerin rehberleri (York, UVic) "önemli %20'yi bul" önerisini veriyor, ama bunun öznel ve zor olduğunu da kabul ediyor.
- **Sonuç:** Hipotezin "unutma ve yüzeysellik" kısmı güçlü kanıtlarla destekleniyor. "Önemliyi ayırt edememe" kısmı ise şimdilik hipotez. Hackathon'da hızlı bir birincil veri toplayarak (ör. katılımcılarla kısa bir anket) bu kısım güçlendirilebilir.

## 5. Kritik nüans

**Sorun AI'ın kendisi değil, AI'ın denetimsiz kullanımı.** Bastani deneyinde öğrenmeyi koruyacak şekilde tasarlanmış AI (GPT Tutor) zarar vermedi. Melumad da araçların derin öğrenmeyi teşvik edecek şekilde tasarlanabileceğini öneriyor. Yani çözüm alanı "AI'ı yasaklamak" değil, **öğrencinin AI ile kurduğu çalışma döngüsünü yeniden tasarlamak**.

## 6. Problem tanımı (taslak)

> Üniversite öğrencilerinin neredeyse tamamı ders çalışırken AI kullanıyor ve bu kullanımın yaklaşık yarısı doğrudan cevap almaya yönelik. AI ile çalışan öğrenciler çalışma anında daha başarılı oluyor, ama AI olmadan sınava girdiklerinde daha kötü sonuç alıyor (Türkiye'de %17). Edindikleri bilgi daha yüzeysel kalıyor ve ne kadar bildiklerini olduğundan fazla tahmin ediyorlar. Sebep, kalıcı öğrenmeyi sağlayan zihinsel çabanın (hatırlama, sentez, ayıklama) AI'a devredilmesi. Öğrenciler zaten AI'dan önce de bu çabadan kaçınıyordu, AI bunu hem kolaylaştırıyor hem görünmez kılıyor.

## 7. Kanıt gücü özeti

| İddia | Güç | Ana kaynak |
|---|---|---|
| Öğrencilerin neredeyse hepsi AI kullanıyor | Güçlü | HEPI 2026 |
| Denetimsiz AI sınav performansını düşürüyor | Güçlü (Türkiye verisi) | Bastani, PNAS 2025 |
| LLM ile öğrenilen bilgi daha yüzeysel | Güçlü | Melumad, PNAS Nexus 2025 |
| AI kullanan bildiğini sanıyor | Güçlü | Fernandes, CHI '25; Bastani |
| Uzun vadeli hatırlama düşüyor | Orta (tek RCT) | Barcaui 2026 |
| Eleştirel düşünme zayıflıyor | Orta (korelasyonel) | Gerlich 2025 |
| Öğrenci önemliyi ayırt edemiyor | Zayıf / hipotez | Dolaylı |

## 8. Açık sorular
1. Türk üniversite öğrencileri AI'ı ders çalışırken tam olarak nasıl kullanıyor? Anlamak için mi, ödev yapmak için mi, özet çıkarmak için mi?
2. Öğrenci bir haftada AI'dan aldığı bilgilerin ne kadarını hatırlıyor?
3. Öğrenciler unuttuğunu fark ediyor mu, yoksa bilme yanılsaması mı sürüyor?
4. Sorun en çok hangi bölümlerde yaşanıyor (mühendislik, sağlık vb.)?

## Kaynaklar
- Bastani ve ark., PNAS 2025: https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education · https://papers.ssrn.com/abstract=4895486
- Barcaui 2026: https://www.psypost.org/chatgpt-acts-as-a-cognitive-crutch-that-weakens-memory-new-research-suggests/
- Melumad ve Yun, PNAS Nexus 2025: https://www.eurekalert.org/news-releases/1103235 · https://www.psypost.org/learning-from-ai-summaries-leads-to-shallower-knowledge-than-web-search/
- Fernandes ve ark.: https://arxiv.org/abs/2409.16708v2
- Gerlich 2025: https://papers.ssrn.com/abstract=5082524
- HEPI 2026: https://www.hepi.ac.uk/reports/student-generative-ai-survey-2026/
- Anthropic Education Report: https://www.anthropic.com/news/anthropic-education-report-how-university-students-use-claude
- Türkiye çalışması: https://dergipark.org.tr/tr/pub/neueefd/article/1770325
- Karpicke 2009: https://pubmed.ncbi.nlm.nih.gov/19358016/ · https://www.edweek.org/leadership/research-finds-students-short-on-study-savvy/2012/06
- Google etkisi: https://en.wikipedia.org/wiki/Google_effect · https://www.mcgill.ca/oss/article/critical-thinking-technology/digital-amnesia-has-been-exaggerated
- Strathclyde tezi: https://stax.strath.ac.uk/downloads/dv13zt94q?locale=en
- York, Pareto ilkesi: https://subjectguides.york.ac.uk/study-revision/pareto-principle
