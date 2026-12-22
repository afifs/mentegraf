# Privacy

Mentegraf is a desktop application. Your projects, texts, maps and settings stay on your computer, in the folders you choose. Mentegraf has no account, no registration, no analytics and no telemetry, and it sends nothing about you or your work to the author or to anyone else.

Mentegraf connects to the internet only in the cases below. Each request goes straight from your computer to the service named; none passes through a server of the author.

| When | Where | What is sent | How to turn it off |
|---|---|---|---|
| At start and once a day while Mentegraf is open | `api.github.com` (GitHub) | A request for the latest Mentegraf release, with the application name and version (for example `Mentegraf/3.2.0`) | Help → *Check for updates automatically* |
| When a Turkish translation project is open, once every 90 days | `sozluk.gov.tr` (Türk Dil Kurumu) | A request for the public headword list of the Turkish dictionary | Do not open Turkish translation projects; everything works without the list |
| When you look up a word in TDK from the right-click menu | `sozluk.gov.tr` | The word you look up | Do not use the TDK lookup, or remove it under *Edit dictionaries…* |
| When you look up a word in another dictionary | The dictionary's website (Tureng, Oxford, Cambridge or one you add), opened in your browser | The word you look up | Do not use the lookup, or turn the dictionary off under *Edit dictionaries…* |
| When you insert a citation | `localhost` (your own Zotero, if it is running) | Your search, which never leaves your computer | Do not use citations |

Like any internet request, these reveal your IP address to the service you reach; that service's own privacy policy applies. A map you publish as a web page (*Publish*) loads the D3 library from `d3js.org` when someone opens that page.

The guide on the web (Help → *User guide*) is a page like any other: opening it is a visit to `afifs.github.io` (GitHub Pages). *Send feedback* only opens an e-mail in your own mail program; nothing is sent until you send it.

Questions: Afif Say, afif@afifsay.org

---

**Türkçe özet.** Mentegraf'ta hesap, kayıt, analiz ya da telemetri yoktur; projeleriniz bilgisayarınızda kalır ve sizinle ya da çalışmanızla ilgili hiçbir bilgi kimseye gönderilmez. İnternete yalnızca yukarıdaki durumlarda bağlanır: güncelleme denetimi (GitHub; Yardım menüsünden kapatılabilir), Türkçe çeviri projelerinde TDK madde listesi ve TDK'da bakma (sozluk.gov.tr), tarayıcıda açılan sözlükler ve bilgisayarınızdaki Zotero.
