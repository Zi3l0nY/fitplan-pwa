# FitPlan PWA — Instrukcje projektu dla agenta

## Stos i komendy (Windows PowerShell)
- React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + `vite-plugin-pwa` (relative `base: './'` pod GitHub Pages).
- W PowerShell używaj `npm.cmd` zamiast `npm` (`npm.cmd run dev`, `npm.cmd run build`).
- Język interfejsu: **polski** (formatowanie liczb `pl-PL`).

## Stylistyka i UX (mobile-first `max-w-md`)
- Tło: ciepły krem `#F6F4EE`; karty: biel `#FFFFFF` z ramką `#EAE6DC` i dużym zaokrągleniem `rounded-[22px]`.
- Główna karta i akcent: ciemna leśna zieleń `#124B38` / `#175941`.
- Kolory makro: Białko / pasek kcal `#A8E870` (limonka), Tłuszcze `#F3A867` (brzoskwinia), Węgle `#B395F6` (lawenda).
- Font: `Plus Jakarta Sans` (`src/index.css`). Dolna nawigacja: 4 zakładki w `src/components/BottomNav.tsx` (`Dziś`, `Kuchnia`, `Historia`, `Postępy`).

## Architektura i bezpieczeństwo danych (100% offline, 0 zł)
- Wszystkie dane użytkownika są zapisywane lokalnie w **IndexedDB** (`src/db/storage.ts`, klucz `fitplan_pwa_db_v1`).
- **Złota zasada migracji:** przy dodawaniu nowych pól do `AppDatabase` (`src/types.ts`) lub nowych przepisów w `src/data/seed.ts` **zawsze** aktualizuj bezpieczną migrację w `upgradeAndSyncSeedCatalog()` (`src/db/storage.ts`) i podbij `CURRENT_DB_VERSION`, aby aktualizacje kodu nigdy nie kasowały zapisanych posiłków i wagi użytkownika.

## Mapa głównych plików
- `src/types.ts` — wszystkie typy danych (`TabId` 4 zakładki, `Recipe`, `Product`, `AiMealBreakdownItem`, `PlannedMealEntry` z opcjonalnymi `aiBreakdown`/`aiConfidence`/`aiNote`/`aiSource` pod historię posiłków AI bez zapisywania zdjęć oraz `customIngredients`/`customSteps` pod jednorazowe dania, `PantryItem` pod wspólną listę Spiżarnia/Zakupy z `inStock` 🟢/🔴, `FridgeItem` legacy, `BodyProfile`, `UserSettings`, `AppDatabase` z `lastModifiedAt` i `deletedIds` pod synchronizację).
- `src/db/storage.ts` — zapis/odczyt IndexedDB, bezpieczna migracja bazy (v3–v9 jak wcześniej; v10: historyczne dzienne cele kcal/makro `dailyTargets` per dzień; v11: wspólna lista `pantryItems` migrująca dotychczasową lodówkę i zakupy), automatyczne stemplowanie mutacji (`stampDatabaseMutation`), scalanie między urządzeniami (`mergeDatabasesForSync`), eksport i scalanie kopii JSON.
- `src/utils/fridge.ts` — automatyczna klasyfikacja produktów do kategorii sklepowych offline (`classifyPantryItemCategory`), dopasowanie przepisów z bazy offline do produktów dostępnych w spiżarni (`matchRecipesToPantry`), oraz legacy pomocniki lodówki/szablonów.
- `src/utils/localSecrets.ts` — lokalna konfiguracja integracji (token GitHub, ID Gista, klucz Gemini API, kolejka offline AI) trzymana wyłącznie w `localStorage` urządzenia (nigdy nie trafia do Gista ani backupów JSON).
- `src/utils/githubSync.ts` — dwukierunkowa, bezkonfliktowa synchronizacja bazy Telefon ↔ Komputer przez prywatny GitHub Gist (`fitplan-sync.json`) z automatycznym wykrywaniem istniejącego Gista.
- `src/utils/openFoodFacts.ts` — darmowe wyszukiwanie produktów z polskich sklepów (Biedronka, Lidl itp.) po kodzie kreskowym EAN przez Open Food Facts API v2 (bez klucza API).
- `src/utils/recipeAssistant.ts` — hybrydowy silnik AI: `analyzeMealWithGemini` (szybki licznik kalorii ze zdjęcia talerza, etykiety lub opisu z rozbiciem na składniki, rozumowaniem pod polskie etykiety, korektą AI i trybem bezpiecznym na redukcję), `runGeminiPantryRecipe` (dania z zielonych produktów ze spiżarni pod pozostałe kcal i białko na dziś) oraz Asystent AI przepisów (Offline + Gemini).
- `src/data/seed.ts` — budżetowa, prosta baza produktów i 43 przepisów (`S01`–`S10`, `O01`–`O10`, `K01`–`K09`, `P01`–`P06`, `N01`–`N08`) pod air fryer / piekarnik / mikrofalę / patelnię i pełne zużycie opakowań, start bez przykładowych losowych posiłków i pomiarów wagi.
- `src/utils/nutrition.ts` — liczenie makro, automatyczne wyliczanie celów kcal/makro z aktualnej wagi (`calculateTargetsFromWeight`, `applyAutoTargetsIfEnabled`), formatowanie liczb/dat, kompresja zdjęć.
- `src/App.tsx` — stan główny, zakładki, modale i auto-przeliczanie celów przy zapisie/usunięciu wagi.
- `src/components/TodayView.tsx` + `MacroSummaryBar.tsx` + `AiMealLogModal.tsx` + `BarcodeScannerModal.tsx` + `AddMealModal.tsx` — ekran Dziś (zbiorcze karty dla każdego posiłku `Śniadanie`/`Obiad`/`Kolacja`/`Słodycze` z listą składników, przyciskami `AI`, skanerem EAN-13 i `Baza`, powtórz z wczoraj, szybki zapis wagi) oraz stały dolny pasek podsumowania kcal/makro (`MacroSummaryBar`) widoczny nad nawigacją na wszystkich zakładkach (rozwijany po kliknięciu).
- `src/components/KitchenView.tsx` — zakładka Kuchnia z 2 pod-widokami: „Spiżarnia i zakupy” (jedna lista z auto-kategoryzacją offline i przełącznikiem 🟢 Mam ↔ 🔴 Kupić + filtr Wszystkie/Kupić/Mam + AI „Co zjeść z tego, co mam?” z pozycji 🟢 + dopasowane przepisy offline) oraz baza „Przepisy” (`RecipesView`).
- `src/components/HistoryView.tsx` — zakładka Historia (dziennik poprzednich dni z bilansem kcal/makro vs cel, wyszukiwarką, listą posiłków z rozbiciem składników AI bez ciężkich zdjęć oraz 1-klik „+ Dziś”).
- `src/components/RecipesView.tsx` + `RecipeEditorModal.tsx` + `ProductEditorModal.tsx` + `BulkSwapProductModal.tsx` + `RecipeAiModal.tsx` — baza przepisów/produktów, masowa podmiana składników oraz hybrydowy Asystent AI (Offline + Gemini + kolejka na Wi-Fi).
- `src/components/ProgressView.tsx` — wykres wagi i kalorii, historia pomiarów (z oznaczeniem aktualnej wagi) i podgląd auto-dopasowania celów.
- `src/components/SettingsModal.tsx` — nazwa apki, profil ciała i auto-dopasowanie kcal/makro pod odchudzanie z aktualnej wagi, dni Niespodzianek, synchronizacja GitHub Gist, klucz Gemini API, backup JSON.

## Utrzymanie dokumentacji
- Po dodaniu nowej zakładki, większego modułu lub zmianie struktury danych w `AppDatabase` zawsze krótko zaktualizuj ten plik (`AGENTS.md`), aby kolejne czaty miały aktualną mapę projektu.
