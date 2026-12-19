# FitPlan — Prywatna Aplikacja PWA do Diety, Planowania i Zakupów

Aplikacja PWA (Progressive Web App) zaprojektowana do codziennego korzystania na telefonie — **100% darmowa, działająca offline i w pełni prywatna** (wszystkie dane zapisywane są wyłącznie lokalnie w bazie `IndexedDB` na Twoim urządzeniu, bez kont, subskrypcji i wysyłania danych na zewnętrzne serwery).

## Najważniejsze funkcje
- **Dziś**: licznik kalorii w pierścieniu, paski makroskładników (`Białko`, `Tłuszcze`, `Węgle`), szybki zapis wagi oraz odhaczanie zjedzonych posiłków z obsługą gotowania na kilka dni (*„Dzień 2 z 3”*, *„Odgrzanie i podanie · ok. 4 min”*).
- **Plan**: układanie jadłospisu na wybrane dni (z gotowaniem jednego dania na 1–4 dni) oraz generator **Ułóż automatycznie** dopasowujący porcje pod Twój cel kalorii.
- **Zakupy**: automatyczne sumowanie składników z zaplanowanych posiłków (z przelicznikiem na gramy oraz sztuki/opakowania, podziałem na działy sklepowe i pomijaniem już zjedzonych posiłków).
- **Przepisy i Produkty**: własna baza z kodami (`S01`, `O01`, `P01`, `K01`), czasem przygotowania, filtrami, zdjęciami z aparatu (kompresowanymi lokalnie) i automatycznym przeliczaniem makro ze składników.
- **Postępy i Ustawienia**: wykres trendu wagi, historia spożycia kalorii z 7 dni, kalkulator zapotrzebowania (BMR/TDEE), zmiana nazwy aplikacji w logo (np. `FitKuba`) oraz eksport/scalanie przepisów między PC a telefonem (`.json`).

---

## 1. Kodowanie na komputerze
W folderze projektu uruchom:
```powershell
npm.cmd install
npm.cmd run dev
```
*(Jeśli PowerShell blokuje skrypty `.ps1`, używaj `npm.cmd` zamiast `npm` — działa bez zmiany polityk systemowych).*

Serwer uruchamia się z flagą `--host`, więc będąc w tej samej sieci Wi-Fi możesz od razu podejrzeć adres `Network: http://192.168.x.x:5173` na telefonie.

---

## 2. Darmowa instalacja PWA na telefonie (HTTPS w 2 minuty)
Aby Android (Chrome) oraz iPhone (Safari) pozwoliły zainstalować aplikację na ekranie głównym jak natywną apkę i działać offline, strona musi być otwarta przez **HTTPS**.

Najprostszy, darmowy sposób przez **GitHub Pages** (workflow jest już skonfigurowany w `.github/workflows/deploy.yml`):
1. Utwórz repozytorium na GitHubie i wypchnij kod (`git init`, `git add .`, `git commit -m "Start"`, `git push`).
2. Na GitHubie wejdź w **Settings → Pages → Build and deployment → Source** i wybierz **GitHub Actions**.
3. Po ~1 minucie dostaniesz link `https://twoj-nick.github.io/nazwa-repo/`.
4. Otwórz ten link na telefonie:
   - **Android (Chrome)**: menu `⋮` → **Zainstaluj aplikację**.
   - **iPhone (Safari)**: przycisk **Udostępnij** → **Dodaj do ekranu początkowego**.

> **Bezpieczeństwo danych przy aktualizacjach kodu:**  
> Gdy dopiszesz nowe funkcje w kodzie na PC i zrobisz `git push`, aplikacja na telefonie sama pobierze nową wersję interfejsu, **nie kasując Twoich posiłków, własnych przepisów ani historii wagi** (bo te siedzą bezpiecznie w `IndexedDB` telefonu).  
> Jeśli stworzysz nowe przepisy w przeglądarce na PC, kliknij w Ustawieniach **Pobierz kopię zapasową (.json)**, prześlij plik na telefon i wybierz **Scal przepisy i produkty z PC (.json)**.
