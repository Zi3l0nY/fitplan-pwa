# FitPlan PWA — Instrukcje projektu dla agenta

## Stos i komendy (Windows PowerShell)
- React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + `vite-plugin-pwa` (relative `base: './'` pod GitHub Pages).
- W PowerShell używaj `npm.cmd` zamiast `npm` (`npm.cmd run dev`, `npm.cmd run build`).
- Język interfejsu: **polski** (formatowanie liczb `pl-PL`).

## Stylistyka i UX (mobile-first `max-w-md`)
- Tło: ciepły krem `#F6F4EE`; karty: biel `#FFFFFF` z ramką `#EAE6DC` i dużym zaokrągleniem `rounded-[22px]`.
- Główna karta i akcent: ciemna leśna zieleń `#124B38` / `#175941`.
- Kolory makro: Białko / pasek kcal `#A8E870` (limonka), Tłuszcze `#F3A867` (brzoskwinia), Węgle `#B395F6` (lawenda).
- Font: `Plus Jakarta Sans` (`src/index.css`). Dolna nawigacja: 5 zakładek w `src/components/BottomNav.tsx`.

## Architektura i bezpieczeństwo danych (100% offline, 0 zł)
- Wszystkie dane użytkownika są zapisywane lokalnie w **IndexedDB** (`src/db/storage.ts`, klucz `fitplan_pwa_db_v1`).
- **Złota zasada migracji:** przy dodawaniu nowych pól do `AppDatabase` (`src/types.ts`) lub nowych przepisów w `src/data/seed.ts` **zawsze** aktualizuj bezpieczną migrację w `upgradeAndSyncSeedCatalog()` (`src/db/storage.ts`) i podbij `CURRENT_DB_VERSION`, aby aktualizacje kodu nigdy nie kasowały zapisanych posiłków i wagi użytkownika.

## Mapa głównych plików
- `src/types.ts` — wszystkie typy danych (`Recipe`, `Product` z `packGrams`/`packName` pod pełne opakowania, `PlannedMealEntry` z `snapToPacks`, `BodyProfile`, `UserSettings`, `AppDatabase` z `updatedAt`, `lastModifiedAt` i `deletedIds` pod synchronizację).
- `src/db/storage.ts` — zapis/odczyt IndexedDB, bezpieczna migracja bazy (v3: czyszczenie starych danych demo; v4: podmiana bazy przepisów/produktów na budżetową i zero-waste bez utraty danych użytkownika, domyślny układ 3 posiłków; v5: metadane synchronizacji `deletedIds`/`lastModifiedAt`; v6: dopisanie `packGrams`/`packName` do produktów i aktualizacja kroków w przepisach fabrycznych na szczegółowe z miarami w gramach; v7: poprawa sklepowych jednostek produktów i brakujących opakowań `packGrams`/`packName` pod czystą listę zakupów), automatyczne stemplowanie mutacji (`stampDatabaseMutation`), scalanie między urządzeniami (`mergeDatabasesForSync`), eksport i scalanie kopii JSON.
- `src/utils/localSecrets.ts` — lokalna konfiguracja integracji (token GitHub, ID Gista, klucz Gemini API, kolejka offline AI) trzymana wyłącznie w `localStorage` urządzenia (nigdy nie trafia do Gista ani backupów JSON).
- `src/utils/githubSync.ts` — dwukierunkowa, bezkonfliktowa synchronizacja bazy Telefon ↔ Komputer przez prywatny GitHub Gist (`fitplan-sync.json`) z automatycznym wykrywaniem istniejącego Gista.
- `src/utils/recipeAssistant.ts` — hybrydowy silnik Asystenta AI przepisów (lokalny parser komend po polsku działający 100% offline + opcjonalny tryb online przez Gemini API z walidacją składników i podglądem zmian).
- `src/data/seed.ts` — budżetowa, prosta baza produktów i 43 przepisów (`S01`–`S10`, `O01`–`O10`, `K01`–`K09`, `P01`–`P06`, `N01`–`N08`) pod air fryer / piekarnik / mikrofalę / patelnię i pełne zużycie opakowań, start bez przykładowych losowych posiłków i pomiarów wagi.
- `src/utils/nutrition.ts` — liczenie makro, automatyczne wyliczanie celów kcal/makro z aktualnej wagi (`calculateTargetsFromWeight`, `applyAutoTargetsIfEnabled`), formatowanie liczb/dat, kompresja zdjęć.
- `src/App.tsx` — stan główny, zakładki, modale i auto-przeliczanie celów przy zapisie/usunięciu wagi.
- `src/components/TodayView.tsx` — ekran Dziś (pierścień kcal, makro, odhaczanie posiłków, szybki zapis wagi z podglądem nowych celów, karta startowa profilu).
- `src/components/PlanView.tsx` + `CateringMenuModal.tsx` — Planer, 3-dniowy wybór menu jak w cateringu (5 opcji z rotacją) oraz moduł Niespodzianek (2 dni/tydz.: mniejsza kolacja + słodkość).
- `src/components/ShoppingView.tsx` — automatyczna lista zakupów z podziałem na działy.
- `src/components/RecipesView.tsx` + `RecipeEditorModal.tsx` + `ProductEditorModal.tsx` + `BulkSwapProductModal.tsx` + `RecipeAiModal.tsx` — baza przepisów/produktów, masowa podmiana składników oraz hybrydowy Asystent AI (Offline + Gemini + kolejka na Wi-Fi).
- `src/components/ProgressView.tsx` — wykres wagi i kalorii, historia pomiarów (z oznaczeniem aktualnej wagi) i podgląd auto-dopasowania celów.
- `src/components/SettingsModal.tsx` — nazwa apki, profil ciała i auto-dopasowanie kcal/makro pod odchudzanie z aktualnej wagi, dni Niespodzianek, synchronizacja GitHub Gist, klucz Gemini API, backup JSON.

## Utrzymanie dokumentacji
- Po dodaniu nowej zakładki, większego modułu lub zmianie struktury danych w `AppDatabase` zawsze krótko zaktualizuj ten plik (`AGENTS.md`), aby kolejne czaty miały aktualną mapę projektu.
