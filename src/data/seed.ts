import {
  AppDatabase,
  MealSlotConfig,
  Product,
  Recipe
} from '../types';
import { DEFAULT_BODY_PROFILE } from '../utils/nutrition';

export const CURRENT_DB_VERSION = 5;

export const DEFAULT_MEAL_SLOTS: MealSlotConfig[] = [
  { id: 'breakfast', name: 'Śniadanie', defaultTime: '09:00', codePrefix: 'S', enabled: true },
  {
    id: 'second_breakfast',
    name: 'II Śniadanie',
    defaultTime: '11:30',
    codePrefix: 'D',
    enabled: false
  },
  { id: 'lunch', name: 'Obiad', defaultTime: '14:00', codePrefix: 'O', enabled: true },
  { id: 'snack', name: 'Podwieczorek', defaultTime: '17:00', codePrefix: 'P', enabled: false },
  { id: 'dinner', name: 'Kolacja', defaultTime: '19:30', codePrefix: 'K', enabled: true }
];

export const SEED_PRODUCTS: Product[] = [
  // === MIĘSO, WĘDLINY I RYBY ===
  {
    id: 'p_chicken_breast',
    name: 'Pierś z kurczaka (filet)',
    category: 'meat',
    kcalPer100g: 110,
    proteinPer100g: 23.0,
    fatPer100g: 1.5,
    carbsPer100g: 0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 180,
    sourceKind: 'homemade'
  },
  {
    id: 'p_chicken_mince',
    name: 'Mięso mielone z kurczaka',
    category: 'meat',
    kcalPer100g: 135,
    proteinPer100g: 20.5,
    fatPer100g: 5.5,
    carbsPer100g: 0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 180,
    sourceKind: 'homemade'
  },
  {
    id: 'p_pork_mince',
    name: 'Mięso mielone z szynki wieprzowej / łopatki',
    category: 'meat',
    kcalPer100g: 175,
    proteinPer100g: 19.5,
    fatPer100g: 10.5,
    carbsPer100g: 0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 170,
    sourceKind: 'homemade'
  },
  {
    id: 'p_ham_slices',
    name: 'Szynka drobiowa lub wieprzowa (plastry)',
    category: 'meat',
    kcalPer100g: 112,
    proteinPer100g: 20.0,
    fatPer100g: 2.8,
    carbsPer100g: 1.2,
    defaultUnitName: 'plaster',
    defaultUnitGrams: 20,
    sourceKind: 'ready'
  },
  {
    id: 'p_sausages_93',
    name: 'Parówki z szynki (93% mięsa)',
    category: 'meat',
    kcalPer100g: 222,
    proteinPer100g: 15.0,
    fatPer100g: 17.5,
    carbsPer100g: 1.2,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 50,
    sourceKind: 'ready'
  },
  {
    id: 'p_tuna_water',
    name: 'Tuńczyk w sosie własnym (odsączony)',
    category: 'meat',
    kcalPer100g: 108,
    proteinPer100g: 24.5,
    fatPer100g: 0.9,
    carbsPer100g: 0,
    defaultUnitName: 'puszka',
    defaultUnitGrams: 120,
    sourceKind: 'ready'
  },
  {
    id: 'p_mintaj',
    name: 'Mintaj / morszczuk (filet mrożony)',
    category: 'meat',
    kcalPer100g: 76,
    proteinPer100g: 17.0,
    fatPer100g: 0.7,
    carbsPer100g: 0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 220,
    sourceKind: 'homemade'
  },
  {
    id: 'p_tofu',
    name: 'Tofu naturalne / wędzone',
    category: 'meat',
    kcalPer100g: 138,
    proteinPer100g: 14.5,
    fatPer100g: 7.5,
    carbsPer100g: 2.0,
    defaultUnitName: 'kostka',
    defaultUnitGrams: 180,
    sourceKind: 'ready'
  },

  // === NABIAŁ I JAJKA ===
  {
    id: 'p_egg',
    name: 'Jaja kurze (rozmiar M/L)',
    category: 'dairy',
    kcalPer100g: 143,
    proteinPer100g: 12.6,
    fatPer100g: 9.5,
    carbsPer100g: 0.7,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 56,
    sourceKind: 'homemade'
  },
  {
    id: 'p_twarog_chudy',
    name: 'Twaróg chudy / półtłusty',
    category: 'dairy',
    kcalPer100g: 112,
    proteinPer100g: 18.5,
    fatPer100g: 2.5,
    carbsPer100g: 3.5,
    defaultUnitName: 'pół kostki',
    defaultUnitGrams: 125,
    sourceKind: 'ready'
  },
  {
    id: 'p_skyr',
    name: 'Skyr naturalny (duży kubek 450g)',
    category: 'dairy',
    kcalPer100g: 64,
    proteinPer100g: 12.0,
    fatPer100g: 0.2,
    carbsPer100g: 4.1,
    defaultUnitName: 'pół kubka',
    defaultUnitGrams: 225,
    sourceKind: 'ready'
  },
  {
    id: 'p_yogurt_natural',
    name: 'Jogurt naturalny / grecki (duże opak.)',
    category: 'dairy',
    kcalPer100g: 66,
    proteinPer100g: 4.5,
    fatPer100g: 3.0,
    carbsPer100g: 5.0,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 30,
    sourceKind: 'ready'
  },
  {
    id: 'p_mozzarella_light',
    name: 'Mozzarella (kulka lub tarta)',
    category: 'dairy',
    kcalPer100g: 245,
    proteinPer100g: 20.5,
    fatPer100g: 17.5,
    carbsPer100g: 1.5,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 50,
    sourceKind: 'ready'
  },
  {
    id: 'p_yellow_cheese',
    name: 'Ser żółty (Gouda / Edamski / lekki)',
    category: 'dairy',
    kcalPer100g: 315,
    proteinPer100g: 26.0,
    fatPer100g: 23.0,
    carbsPer100g: 0.5,
    defaultUnitName: 'plaster',
    defaultUnitGrams: 20,
    sourceKind: 'ready'
  },
  {
    id: 'p_milk_15',
    name: 'Mleko krowie 2%',
    category: 'dairy',
    kcalPer100g: 50,
    proteinPer100g: 3.3,
    fatPer100g: 2.0,
    carbsPer100g: 4.8,
    defaultUnitName: 'szklanka',
    defaultUnitGrams: 220,
    sourceKind: 'ready'
  },
  {
    id: 'p_whey_wpc',
    name: 'Odżywka białkowa WPC',
    category: 'dairy',
    kcalPer100g: 390,
    proteinPer100g: 76.0,
    fatPer100g: 6.5,
    carbsPer100g: 7.0,
    defaultUnitName: 'miarka',
    defaultUnitGrams: 30,
    sourceKind: 'ready'
  },

  // === WĘGLOWODANY ===
  {
    id: 'p_rye_bread',
    name: 'Chleb żytni / pełnoziarnisty',
    category: 'grains',
    kcalPer100g: 228,
    proteinPer100g: 6.8,
    fatPer100g: 1.8,
    carbsPer100g: 45.0,
    defaultUnitName: 'kromka',
    defaultUnitGrams: 35,
    sourceKind: 'ready'
  },
  {
    id: 'p_toast_bread',
    name: 'Chleb tostowy',
    category: 'grains',
    kcalPer100g: 265,
    proteinPer100g: 8.5,
    fatPer100g: 3.5,
    carbsPer100g: 49.0,
    defaultUnitName: 'kromka',
    defaultUnitGrams: 28,
    sourceKind: 'ready'
  },
  {
    id: 'p_kaiser_roll',
    name: 'Bułka (kajzerka / grahamka)',
    category: 'grains',
    kcalPer100g: 274,
    proteinPer100g: 8.8,
    fatPer100g: 2.2,
    carbsPer100g: 54.0,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 65,
    sourceKind: 'ready'
  },
  {
    id: 'p_tortilla',
    name: 'Tortilla (wrap z dyskontu)',
    category: 'grains',
    kcalPer100g: 298,
    proteinPer100g: 8.5,
    fatPer100g: 6.5,
    carbsPer100g: 50.0,
    defaultUnitName: 'placek',
    defaultUnitGrams: 62,
    sourceKind: 'ready'
  },
  {
    id: 'p_oats',
    name: 'Płatki owsiane',
    category: 'grains',
    kcalPer100g: 372,
    proteinPer100g: 13.0,
    fatPer100g: 7.0,
    carbsPer100g: 62.0,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 10,
    sourceKind: 'ready'
  },
  {
    id: 'p_rice',
    name: 'Ryż biały / parboiled (suchy)',
    category: 'grains',
    kcalPer100g: 354,
    proteinPer100g: 7.2,
    fatPer100g: 0.7,
    carbsPer100g: 78.5,
    defaultUnitName: 'woreczek',
    defaultUnitGrams: 100,
    sourceKind: 'homemade'
  },
  {
    id: 'p_pasta_durum',
    name: 'Makaron świderki / penne / spaghetti (suchy)',
    category: 'grains',
    kcalPer100g: 356,
    proteinPer100g: 12.5,
    fatPer100g: 1.8,
    carbsPer100g: 71.0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 85,
    sourceKind: 'homemade'
  },
  {
    id: 'p_potatoes',
    name: 'Ziemniaki',
    category: 'produce',
    kcalPer100g: 77,
    proteinPer100g: 2.0,
    fatPer100g: 0.1,
    carbsPer100g: 17.5,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 300,
    sourceKind: 'homemade'
  },
  {
    id: 'p_rice_cakes',
    name: 'Wafle ryżowe / kukurydziane',
    category: 'grains',
    kcalPer100g: 382,
    proteinPer100g: 7.5,
    fatPer100g: 2.8,
    carbsPer100g: 80.5,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 10,
    sourceKind: 'ready'
  },

  // === WARZYWA ŚWIEŻE, Z PUSZKI I MROŻONE ===
  {
    id: 'p_cucumber_fresh',
    name: 'Ogórek świeży',
    category: 'produce',
    kcalPer100g: 15,
    proteinPer100g: 0.7,
    fatPer100g: 0.1,
    carbsPer100g: 3.0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 100,
    sourceKind: 'ready'
  },
  {
    id: 'p_bell_pepper',
    name: 'Papryka świeża',
    category: 'produce',
    kcalPer100g: 31,
    proteinPer100g: 1.0,
    fatPer100g: 0.3,
    carbsPer100g: 6.0,
    defaultUnitName: 'pół szt.',
    defaultUnitGrams: 80,
    sourceKind: 'ready'
  },
  {
    id: 'p_carrot',
    name: 'Marchewka',
    category: 'produce',
    kcalPer100g: 41,
    proteinPer100g: 0.9,
    fatPer100g: 0.2,
    carbsPer100g: 9.5,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 70,
    sourceKind: 'ready'
  },
  {
    id: 'p_cabbage_napa',
    name: 'Kapusta pekińska',
    category: 'produce',
    kcalPer100g: 16,
    proteinPer100g: 1.2,
    fatPer100g: 0.2,
    carbsPer100g: 3.2,
    defaultUnitName: 'garść',
    defaultUnitGrams: 100,
    sourceKind: 'ready'
  },
  {
    id: 'p_lettuce',
    name: 'Sałata lodowa / masłowa',
    category: 'produce',
    kcalPer100g: 14,
    proteinPer100g: 0.9,
    fatPer100g: 0.1,
    carbsPer100g: 2.9,
    defaultUnitName: 'garść',
    defaultUnitGrams: 50,
    sourceKind: 'ready'
  },
  {
    id: 'p_mushrooms',
    name: 'Pieczarki świeże',
    category: 'produce',
    kcalPer100g: 22,
    proteinPer100g: 3.1,
    fatPer100g: 0.3,
    carbsPer100g: 3.3,
    defaultUnitName: 'garść',
    defaultUnitGrams: 100,
    sourceKind: 'homemade'
  },
  {
    id: 'p_chives',
    name: 'Szczypiorek / koperek',
    category: 'produce',
    kcalPer100g: 30,
    proteinPer100g: 3.3,
    fatPer100g: 0.7,
    carbsPer100g: 4.4,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 10,
    sourceKind: 'ready'
  },
  {
    id: 'p_corn_canned',
    name: 'Kukurydza z puszki (odsączona)',
    category: 'produce',
    kcalPer100g: 86,
    proteinPer100g: 2.9,
    fatPer100g: 1.2,
    carbsPer100g: 15.8,
    defaultUnitName: '1/4 puszki',
    defaultUnitGrams: 70,
    sourceKind: 'ready'
  },
  {
    id: 'p_red_beans',
    name: 'Fasola czerwona z puszki (odsączona)',
    category: 'produce',
    kcalPer100g: 105,
    proteinPer100g: 7.5,
    fatPer100g: 0.6,
    carbsPer100g: 16.5,
    defaultUnitName: '1/3 puszki',
    defaultUnitGrams: 80,
    sourceKind: 'ready'
  },
  {
    id: 'p_veggie_potato_mix',
    name: 'Warzywa na patelnię z ziemniakami (mrożone 750g)',
    category: 'produce',
    kcalPer100g: 78,
    proteinPer100g: 2.1,
    fatPer100g: 1.8,
    carbsPer100g: 12.8,
    defaultUnitName: 'pół paczki',
    defaultUnitGrams: 375,
    sourceKind: 'homemade'
  },
  {
    id: 'p_spinach_frozen',
    name: 'Szpinak mrożony',
    category: 'produce',
    kcalPer100g: 26,
    proteinPer100g: 3.0,
    fatPer100g: 0.4,
    carbsPer100g: 2.5,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 120,
    sourceKind: 'homemade'
  },
  {
    id: 'p_green_beans_frozen',
    name: 'Fasolka szparagowa mrożona',
    category: 'produce',
    kcalPer100g: 31,
    proteinPer100g: 1.9,
    fatPer100g: 0.2,
    carbsPer100g: 6.5,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 150,
    sourceKind: 'homemade'
  },

  // === OWOCE ===
  {
    id: 'p_banana',
    name: 'Banan',
    category: 'produce',
    kcalPer100g: 89,
    proteinPer100g: 1.1,
    fatPer100g: 0.3,
    carbsPer100g: 22.8,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 110,
    sourceKind: 'ready'
  },
  {
    id: 'p_apple',
    name: 'Jabłko',
    category: 'produce',
    kcalPer100g: 52,
    proteinPer100g: 0.3,
    fatPer100g: 0.2,
    carbsPer100g: 13.8,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 160,
    sourceKind: 'ready'
  },
  {
    id: 'p_frozen_fruits',
    name: 'Mrożone owoce (truskawki / maliny / leśne)',
    category: 'produce',
    kcalPer100g: 42,
    proteinPer100g: 0.9,
    fatPer100g: 0.4,
    carbsPer100g: 9.2,
    defaultUnitName: 'garść',
    defaultUnitGrams: 100,
    sourceKind: 'ready'
  },

  // === TŁUSZCZE, ORZECHY, SOSY I DODATKI ===
  {
    id: 'p_olive_oil',
    name: 'Olej rzepakowy / oliwa z oliwek',
    category: 'fats_spices',
    kcalPer100g: 884,
    proteinPer100g: 0,
    fatPer100g: 100,
    carbsPer100g: 0,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 5,
    sourceKind: 'ready'
  },
  {
    id: 'p_butter',
    name: 'Masło',
    category: 'fats_spices',
    kcalPer100g: 735,
    proteinPer100g: 0.7,
    fatPer100g: 82.0,
    carbsPer100g: 0.7,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 5,
    sourceKind: 'ready'
  },
  {
    id: 'p_peanut_butter',
    name: 'Masło orzechowe 100%',
    category: 'fats_spices',
    kcalPer100g: 605,
    proteinPer100g: 26.0,
    fatPer100g: 49.0,
    carbsPer100g: 14.0,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 15,
    sourceKind: 'ready'
  },
  {
    id: 'p_peanuts',
    name: 'Orzeszki ziemne (niesolone)',
    category: 'fats_spices',
    kcalPer100g: 585,
    proteinPer100g: 25.8,
    fatPer100g: 49.2,
    carbsPer100g: 16.1,
    defaultUnitName: 'garstka',
    defaultUnitGrams: 20,
    sourceKind: 'ready'
  },
  {
    id: 'p_ketchup',
    name: 'Ketchup (łagodny / bez cukru)',
    category: 'fats_spices',
    kcalPer100g: 95,
    proteinPer100g: 1.5,
    fatPer100g: 0.2,
    carbsPer100g: 21.0,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 20,
    sourceKind: 'ready'
  },
  {
    id: 'p_light_mayo',
    name: 'Majonez lekki',
    category: 'fats_spices',
    kcalPer100g: 320,
    proteinPer100g: 1.0,
    fatPer100g: 31.0,
    carbsPer100g: 8.5,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 15,
    sourceKind: 'ready'
  },
  {
    id: 'p_tomato_paste',
    name: 'Koncentrat pomidorowy',
    category: 'fats_spices',
    kcalPer100g: 92,
    proteinPer100g: 4.5,
    fatPer100g: 0.5,
    carbsPer100g: 17.5,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 20,
    sourceKind: 'ready'
  },
  {
    id: 'p_erythritol',
    name: 'Erytrytol (słodzik)',
    category: 'fats_spices',
    kcalPer100g: 0,
    proteinPer100g: 0,
    fatPer100g: 0,
    carbsPer100g: 0,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 5,
    sourceKind: 'ready'
  },

  // === SŁODKOŚCI I NIESPODZIANKI ===
  {
    id: 'p_biscuits',
    name: 'Herbatniki / biszkopty',
    category: 'sweets_snacks',
    kcalPer100g: 430,
    proteinPer100g: 7.5,
    fatPer100g: 12.0,
    carbsPer100g: 72.0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 45,
    sourceKind: 'ready'
  },
  {
    id: 'p_wafer_bar',
    name: 'Wafelek Princessa / Grześki',
    category: 'sweets_snacks',
    kcalPer100g: 525,
    proteinPer100g: 6.5,
    fatPer100g: 29.0,
    carbsPer100g: 59.0,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 36,
    sourceKind: 'ready'
  },
  {
    id: 'p_pawelek_bar',
    name: 'Batonik Pawełek / czekoladowy',
    category: 'sweets_snacks',
    kcalPer100g: 485,
    proteinPer100g: 5.5,
    fatPer100g: 24.0,
    carbsPer100g: 60.0,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 45,
    sourceKind: 'ready'
  },
  {
    id: 'p_ptasie_mleczko',
    name: 'Ptasie mleczko',
    category: 'sweets_snacks',
    kcalPer100g: 435,
    proteinPer100g: 3.5,
    fatPer100g: 22.0,
    carbsPer100g: 56.0,
    defaultUnitName: '4 kostki',
    defaultUnitGrams: 50,
    sourceKind: 'ready'
  },
  {
    id: 'p_gummies',
    name: 'Żelki owocowe',
    category: 'sweets_snacks',
    kcalPer100g: 340,
    proteinPer100g: 6.5,
    fatPer100g: 0.2,
    carbsPer100g: 77.0,
    defaultUnitName: 'garść',
    defaultUnitGrams: 55,
    sourceKind: 'ready'
  },
  {
    id: 'p_fudge',
    name: 'Krówki mleczne',
    category: 'sweets_snacks',
    kcalPer100g: 395,
    proteinPer100g: 3.5,
    fatPer100g: 9.0,
    carbsPer100g: 75.0,
    defaultUnitName: '4 szt.',
    defaultUnitGrams: 52,
    sourceKind: 'ready'
  },
  {
    id: 'p_chocolate',
    name: 'Czekolada mleczna / gorzka',
    category: 'sweets_snacks',
    kcalPer100g: 540,
    proteinPer100g: 7.0,
    fatPer100g: 32.0,
    carbsPer100g: 55.0,
    defaultUnitName: '5 kostek',
    defaultUnitGrams: 35,
    sourceKind: 'ready'
  },
  {
    id: 'p_icecream_classic',
    name: 'Lody w kubku lub na patyku',
    category: 'sweets_snacks',
    kcalPer100g: 215,
    proteinPer100g: 3.5,
    fatPer100g: 10.5,
    carbsPer100g: 26.5,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 90,
    sourceKind: 'ready'
  }
];

export const SEED_RECIPES: Recipe[] = [
  // =========================================================================
  // ŚNIADANIA (S01–S10) — 8 słonych + 2 słodkie, proste, budżetowe, zero-waste
  // =========================================================================
  {
    id: 'r_v2_s01',
    code: 'S01',
    name: 'Tosty z szynką, serem żółtym i ketchupem (z air fryera)',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 6,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_toast_bread', grams: 112, unitLabel: '4 kromki' },
      { productId: 'p_ham_slices', grams: 80, unitLabel: '4 plastry' },
      { productId: 'p_yellow_cheese', grams: 40, unitLabel: '2 plastry' },
      { productId: 'p_ketchup', grams: 20, unitLabel: '1 łyżka' },
      { productId: 'p_cucumber_fresh', grams: 100, unitLabel: 'kawałek' },
      { productId: 'p_bell_pepper', grams: 80, unitLabel: '1/2 szt.' }
    ],
    steps: [
      'Złóż 2 podwójne kanapki z chleba tostowego, szynki i sera żółtego.',
      'Włóż do air fryera na 180°C na 5 minut (albo podpiecz w piekarniku / na suchej patelni), aż ser się rozpuści.',
      'Podawaj z ketchupem oraz pokrojonym ogórkiem i papryką.'
    ]
  },
  {
    id: 'r_v2_s02',
    code: 'S02',
    name: 'Jajecznica na maśle z pieczarkami, szynką i chlebem żytnim',
    mealTypes: ['breakfast', 'dinner'],
    group: 'jajeczne',
    prepMinutes: 9,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 168, unitLabel: '3 jajka' },
      { productId: 'p_mushrooms', grams: 100, unitLabel: 'garść' },
      { productId: 'p_ham_slices', grams: 50, unitLabel: '2-3 plastry' },
      { productId: 'p_butter', grams: 10, unitLabel: '2 łyżeczki' },
      { productId: 'p_rye_bread', grams: 105, unitLabel: '3 kromki' },
      { productId: 'p_cucumber_fresh', grams: 100, unitLabel: 'kawałek' },
      { productId: 'p_chives', grams: 10, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Pokrój pieczarki i szynkę, podsmaż je 3–4 minuty na maśle na patelni.',
      'Wbij 3 jajka, dopraw solą i pieprzem i mieszaj na małym ogniu do ścięcia.',
      'Posyp szczypiorkiem i zjedz z chlebem żytnim oraz świeżym ogórkiem.'
    ]
  },
  {
    id: 'r_v2_s03',
    code: 'S03',
    name: 'Tortilla śniadaniowa z jajkiem, szynką, mozzarellą i kukurydzą',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 8,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 62, unitLabel: '1 placek' },
      { productId: 'p_egg', grams: 112, unitLabel: '2 jajka' },
      { productId: 'p_ham_slices', grams: 70, unitLabel: '3-4 plastry' },
      { productId: 'p_mozzarella_light', grams: 50, unitLabel: 'garść tartej' },
      { productId: 'p_corn_canned', grams: 60, unitLabel: '3 łyżki' },
      { productId: 'p_cabbage_napa', grams: 50, unitLabel: 'garść' },
      { productId: 'p_ketchup', grams: 15, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Roztrzep jajka w miseczce z solą i wylej na lekko natłuszczoną patelnię.',
      'Po minucie połóż na wierzchu placek tortilli, obróć całość na drugą stronę i ułóż szynkę, mozzarellę oraz kukurydzę.',
      'Gdy ser się rozpuści, dodaj poszatkowaną kapustę pekińską i ketchup, zwiń w rulon.'
    ],
    notes: 'Świetnie zużywa otwartą puszkę kukurydzy i paczkę tortilli.'
  },
  {
    id: 'r_v2_s04',
    code: 'S04',
    name: 'Parówki z szynki zapiekane z serem w bułce (hot-dog z air fryera)',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 6,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1619740455993-9e612b1af08a?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_sausages_93', grams: 150, unitLabel: '3 szt.' },
      { productId: 'p_kaiser_roll', grams: 65, unitLabel: '1 bułka' },
      { productId: 'p_yellow_cheese', grams: 25, unitLabel: '1 grubszy plaster' },
      { productId: 'p_ketchup', grams: 20, unitLabel: '1 łyżka' },
      { productId: 'p_bell_pepper', grams: 100, unitLabel: '1/2 dużej szt.' }
    ],
    steps: [
      'Naciętą bułkę lub parówki z serem wrzuć do air fryera (180°C, 5 min) albo podgrzej parówki 1,5 min w mikrofali.',
      'Polej łagodnym ketchupem i zjedz z chrupiącą papryką.'
    ]
  },
  {
    id: 'r_v2_s05',
    code: 'S05',
    name: 'Zapiekanka z bułki z pieczarkami, szynką i mozzarellą (air fryer)',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 8,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1550507992-eb63ffee0847?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_kaiser_roll', grams: 130, unitLabel: '2 bułki' },
      { productId: 'p_mushrooms', grams: 100, unitLabel: 'garść' },
      { productId: 'p_ham_slices', grams: 80, unitLabel: '4 plastry' },
      { productId: 'p_mozzarella_light', grams: 50, unitLabel: 'garść tartej' },
      { productId: 'p_ketchup', grams: 20, unitLabel: '1 łyżka' },
      { productId: 'p_cucumber_fresh', grams: 100, unitLabel: 'kawałek' }
    ],
    steps: [
      'Przekrój bułki na połówki, posmaruj cienko ketchupem.',
      'Ułóż pokrojoną szynkę, cienkie plasterki pieczarek i posyp mozzarellą oraz ziołami prowansalskimi.',
      'Zapiekaj w air fryerze (180°C przez 6–7 min) lub piekarniku (200°C przez 10 min).'
    ]
  },
  {
    id: 'r_v2_s06',
    code: 'S06',
    name: 'Omlet wytrawny z szynką, papryką, kukurydzą i chlebem',
    mealTypes: ['breakfast', 'dinner'],
    group: 'jajeczne',
    prepMinutes: 10,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1510693206972-df098062cb71?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 168, unitLabel: '3 jajka' },
      { productId: 'p_ham_slices', grams: 70, unitLabel: '3-4 plastry' },
      { productId: 'p_bell_pepper', grams: 80, unitLabel: '1/2 szt.' },
      { productId: 'p_corn_canned', grams: 50, unitLabel: '2-3 łyżki' },
      { productId: 'p_yellow_cheese', grams: 25, unitLabel: '1 plaster' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' },
      { productId: 'p_rye_bread', grams: 70, unitLabel: '2 kromki' }
    ],
    steps: [
      'Roztrzep jajka w misce, wrzuć pokrojoną szynkę, kostkę papryki i kukurydzę, dopraw solą i słodką papryką.',
      'Wylej na patelnię z łyżeczką oleju, przykryj pokrywką i smaż 5 minut na małym ogniu.',
      'Na minutę przed końcem połóż ser żółty na wierzchu. Zjedz z chlebem żytnim.'
    ]
  },
  {
    id: 'r_v2_s07',
    code: 'S07',
    name: 'Kanapki z twarogiem, szynką, szczypiorkiem i ogórkiem',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 4,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_rye_bread', grams: 105, unitLabel: '3 kromki' },
      { productId: 'p_twarog_chudy', grams: 125, unitLabel: '1/2 kostki' },
      { productId: 'p_yogurt_natural', grams: 45, unitLabel: '1,5 łyżki' },
      { productId: 'p_ham_slices', grams: 60, unitLabel: '3 plastry' },
      { productId: 'p_cucumber_fresh', grams: 120, unitLabel: '1/3 długiego' },
      { productId: 'p_chives', grams: 10, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Rozgnieć twaróg widelcem z jogurtem naturalnym, solą, pieprzem i szczypiorkiem.',
      'Posmaruj chleb pastą twarogową, połóż plastry szynki i świeżego ogórka.'
    ],
    notes: 'Zero gotowania, najtańsze białko z twarogu.'
  },
  {
    id: 'r_v2_s08',
    code: 'S08',
    name: 'Wrap na zimno z jajkiem na twardo, szynką, serem i kapustą pekińską',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 5,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 62, unitLabel: '1 placek' },
      { productId: 'p_egg', grams: 112, unitLabel: '2 jajka' },
      { productId: 'p_ham_slices', grams: 70, unitLabel: '3-4 plastry' },
      { productId: 'p_yellow_cheese', grams: 30, unitLabel: '1,5 plastra' },
      { productId: 'p_cabbage_napa', grams: 70, unitLabel: 'garść' },
      { productId: 'p_yogurt_natural', grams: 30, unitLabel: '1 łyżka' },
      { productId: 'p_light_mayo', grams: 15, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Wymieszaj jogurt z majonezem i szczyptą czosnku granulowanego, posmaruj tortillę.',
      'Ułóż pokrojone jajka na twardo, szynkę, ser żółty i poszatkowaną kapustę pekińską.',
      'Zwiń ciasno w wrapa. Wskazówka: ugotuj od razu 4–6 jajek na 2–3 dni.'
    ]
  },
  {
    id: 'r_v2_s09',
    code: 'S09',
    name: 'Owsianka proteinowa z bananem i masłem orzechowym (z mikrofali)',
    mealTypes: ['breakfast'],
    group: 'slodkie',
    prepMinutes: 4,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_oats', grams: 65, unitLabel: '6-7 łyżek' },
      { productId: 'p_milk_15', grams: 220, unitLabel: '1 szklanka' },
      { productId: 'p_whey_wpc', grams: 30, unitLabel: '1 miarka' },
      { productId: 'p_banana', grams: 100, unitLabel: '1 średni' },
      { productId: 'p_peanut_butter', grams: 15, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Wsyp płatki owsiane do miski, zalej mlekiem i podgrzewaj 2 minuty w mikrofali (albo 3 min w rondelku).',
      'Wymieszaj z odżywką białkową WPC, dodaj pokrojonego banana i masło orzechowe.'
    ]
  },
  {
    id: 'r_v2_s10',
    code: 'S10',
    name: 'Skyr z jabłkiem, odżywką WPC, herbatnikami i masłem orzechowym',
    mealTypes: ['breakfast', 'dinner'],
    group: 'slodkie',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_skyr', grams: 225, unitLabel: '1/2 dużego kubka' },
      { productId: 'p_whey_wpc', grams: 20, unitLabel: '2/3 miarki' },
      { productId: 'p_apple', grams: 150, unitLabel: '1 szt.' },
      { productId: 'p_biscuits', grams: 45, unitLabel: 'garść pokruszonych' },
      { productId: 'p_peanut_butter', grams: 15, unitLabel: '1 łyżeczka' },
      { productId: 'p_erythritol', grams: 10, unitLabel: '2 łyżeczki' }
    ],
    steps: [
      'Wymieszaj skyr z odżywką białkową WPC i erytrytolem (możesz dodać szczyptę cynamonu).',
      'Wrzuć pokrojone w kostkę jabłko, pokruszone herbatniki i polej masłem orzechowym.'
    ],
    notes: 'Połowa dużego kubka skyru 450g — drugą połowę wykorzystasz następnego dnia.'
  },

  // =========================================================================
  // OBIADY (O01–O10) — łatwe, budżetowe, gotowanie na 2–3 dni (air fryer / 1 patelnia)
  // =========================================================================
  {
    id: 'r_v2_o01',
    code: 'O01',
    name: 'Kurczak z warzywami na patelnię z ziemniakami (1 paczka = 2 dni)',
    mealTypes: ['lunch'],
    group: 'miesne',
    prepMinutes: 15,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 2,
    image:
      'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 200, unitLabel: '1 porcja' },
      { productId: 'p_veggie_potato_mix', grams: 375, unitLabel: '1/2 paczki 750g' },
      { productId: 'p_olive_oil', grams: 10, unitLabel: '2 łyżeczki' },
      { productId: 'p_yogurt_natural', grams: 60, unitLabel: '2 łyżki' },
      { productId: 'p_ketchup', grams: 20, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Pokrój kurczaka w kostkę, obtocz w oleju i ulubionej przyprawie (gyros lub papryka słodka + czosnek granulowany).',
      'Wrzuć kurczaka z mrożonymi warzywami z ziemniakami do air fryera (190°C, 15 min, zamieszaj w połowie) albo usmaż razem na jednej dużej patelni.',
      'Podawaj z szybkim sosem z jogurtu naturalnego (z czosnkiem granulowanym i solą) oraz ketchupem.'
    ],
    notes: 'Na 2 dni zużywasz równo 1 całą paczkę warzyw z ziemniakami 750g z Biedronki!'
  },
  {
    id: 'r_v2_o02',
    code: 'O02',
    name: 'Mięso mielone wieprzowe z warzywami na patelnię z ziemniakami',
    mealTypes: ['lunch'],
    group: 'miesne',
    prepMinutes: 15,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 2,
    image:
      'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_pork_mince', grams: 170, unitLabel: '1 porcja' },
      { productId: 'p_veggie_potato_mix', grams: 375, unitLabel: '1/2 paczki 750g' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' },
      { productId: 'p_ketchup', grams: 25, unitLabel: '1,5 łyżki' }
    ],
    steps: [
      'Podsmaż mięso mielone na patelni, dopraw solą, pieprzem, słodką papryką i ziołami prowansalskimi.',
      'Dorzuć mrożone warzywa z ziemniakami, przykryj i duś ok. 10 minut co jakiś czas mieszając.',
      'Na talerzu dodaj łagodny ketchup. Idealnie odgrzewa się w mikrofali.'
    ],
    notes: '1 paczka warzyw 750g + ok. 350g mięsa mielonego = gotowy obiad na 2 dni.'
  },
  {
    id: 'r_v2_o03',
    code: 'O03',
    name: 'Stripsy z kurczaka i frytki z ziemniaków z air fryera + surówka z pekińskiej',
    mealTypes: ['lunch'],
    group: 'miesne',
    prepMinutes: 20,
    reheatMinutes: 4,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 2,
    image:
      'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 200, unitLabel: '1 porcja' },
      { productId: 'p_potatoes', grams: 320, unitLabel: '3 średnie' },
      { productId: 'p_olive_oil', grams: 12, unitLabel: '2,5 łyżeczki' },
      { productId: 'p_cabbage_napa', grams: 100, unitLabel: 'spora garść' },
      { productId: 'p_carrot', grams: 50, unitLabel: '1/2 szt.' },
      { productId: 'p_yogurt_natural', grams: 50, unitLabel: '2 łyżki' },
      { productId: 'p_light_mayo', grams: 15, unitLabel: '1 łyżka' },
      { productId: 'p_ketchup', grams: 20, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Ziemniaki pokrój w łódeczki lub frytki, kurczaka w paski. Wymieszaj w misce z olejem, słodką papryką, czosnkiem granulowanym i solą.',
      'Piecz w air fryerze (195°C, 18–20 min; kurczaka możesz dorzucić po pierwszych 6 minutach, żeby był soczysty) lub w piekarniku na jednej blasze.',
      'Poszatkuj kapustę pekińską, zetrzyj marchewkę i wymieszaj z jogurtem i majonezem.'
    ]
  },
  {
    id: 'r_v2_o04',
    code: 'O04',
    name: 'Kurczak meksykański z ryżem, kukurydzą i czerwoną fasolą (1 patelnia)',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 20,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 3,
    image:
      'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 180, unitLabel: '1 porcja' },
      { productId: 'p_rice', grams: 80, unitLabel: 'ok. 3/4 woreczka' },
      { productId: 'p_corn_canned', grams: 75, unitLabel: '1/4 puszki' },
      { productId: 'p_red_beans', grams: 80, unitLabel: '1/3 puszki' },
      { productId: 'p_bell_pepper', grams: 80, unitLabel: '1/2 szt.' },
      { productId: 'p_tomato_paste', grams: 20, unitLabel: '1 łyżka' },
      { productId: 'p_olive_oil', grams: 8, unitLabel: '1,5 łyżeczki' }
    ],
    steps: [
      'Ugotuj ryż według opakowania.',
      'Na patelni podsmaż kurczaka w kostce z papryką słodką, wędzoną i czosnkiem granulowanym.',
      'Dorzuć pokrojoną paprykę, odsączoną kukurydzę, czerwoną fasolę, koncentrat pomidorowy i trochę wody. Duś 5 minut i wymieszaj z ryżem.'
    ],
    notes: 'Przy gotowaniu na 3 dni zużywasz całą puszkę fasoli i prawie całą puszkę kukurydzy!'
  },
  {
    id: 'r_v2_o05',
    code: 'O05',
    name: 'Makaron z kurczakiem, pieczarkami i kremowym sosem z mozzarellą',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 18,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 2,
    image:
      'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_pasta_durum', grams: 90, unitLabel: '1 porcja' },
      { productId: 'p_chicken_breast', grams: 180, unitLabel: '1 porcja' },
      { productId: 'p_mushrooms', grams: 120, unitLabel: 'spora garść' },
      { productId: 'p_yogurt_natural', grams: 80, unitLabel: '3 łyżki' },
      { productId: 'p_mozzarella_light', grams: 35, unitLabel: 'garstka tartej' },
      { productId: 'p_olive_oil', grams: 8, unitLabel: '1,5 łyżeczki' }
    ],
    steps: [
      'Ugotuj makaron, zachowaj kilka łyżek wody z gotowania.',
      'Na patelni podsmaż pokrojonego kurczaka i pieczarki z solą, czosnkiem granulowanym i ziołami prowansalskimi.',
      'Zmniejsz ogień na minimum, dodaj jogurt naturalny, trochę wody z makaronu i tartą mozzarellę. Wymieszaj z makaronem.'
    ]
  },
  {
    id: 'r_v2_o06',
    code: 'O06',
    name: 'Kotlety mielone z kurczaka (z air fryera) z ziemniakami i fasolką szparagową',
    mealTypes: ['lunch'],
    group: 'miesne',
    prepMinutes: 20,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 3,
    image:
      'https://images.unsplash.com/photo-1529042410759-befb1204b468?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_mince', grams: 180, unitLabel: '1 porcja' },
      { productId: 'p_egg', grams: 20, unitLabel: '1/3 jajka (1 na 3 dni)' },
      { productId: 'p_oats', grams: 15, unitLabel: '1,5 łyżki' },
      { productId: 'p_potatoes', grams: 320, unitLabel: '3 średnie' },
      { productId: 'p_green_beans_frozen', grams: 150, unitLabel: 'porcja' },
      { productId: 'p_butter', grams: 8, unitLabel: '1,5 łyżeczki' }
    ],
    steps: [
      'Wymieszaj mięso mielone z jajkiem, płatkami owsianymi (zamiast bułki tartej), solą, pieprzem i słodką papryką. Uformuj kotleciki.',
      'Piecz kotlety w air fryerze (185°C przez 14–16 min) lub w piekarniku (200°C przez 20 min).',
      'Ugotuj ziemniaki i mrożoną fasolkę szparagową, dodaj odrobinę masła.'
    ],
    notes: 'Świetne na 3 dni — 1 paczka mięsa mielonego (ok. 500g) + 1 jajko + 1 paczka mrożonej fasolki.'
  },
  {
    id: 'r_v2_o07',
    code: 'O07',
    name: 'Makaron z mięsem mielonym wieprzowym, kukurydzą, papryką i serem',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 18,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 2,
    image:
      'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_pasta_durum', grams: 85, unitLabel: '1 porcja' },
      { productId: 'p_pork_mince', grams: 160, unitLabel: '1 porcja' },
      { productId: 'p_bell_pepper', grams: 80, unitLabel: '1/2 szt.' },
      { productId: 'p_corn_canned', grams: 70, unitLabel: '1/4 puszki' },
      { productId: 'p_tomato_paste', grams: 25, unitLabel: '1 łyżka' },
      { productId: 'p_yellow_cheese', grams: 25, unitLabel: 'garstka tartego' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Ugotuj makaron, zachowaj pół szklanki wody z gotowania.',
      'Podsmaż mięso mielone z pokrojoną papryką, dodaj słodką paprykę, zioła prowansalskie i czosnek granulowany.',
      'Dodaj kukurydzę, koncentrat pomidorowy i trochę wody z makaronu. Wymieszaj z makaronem i posyp serem żółtym.'
    ]
  },
  {
    id: 'r_v2_o08',
    code: 'O08',
    name: 'Łagodny kurczak curry z ryżem, marchewką i mrożonym szpinakiem',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 18,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 3,
    image:
      'https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 190, unitLabel: '1 porcja' },
      { productId: 'p_rice', grams: 85, unitLabel: 'ok. 3/4 woreczka' },
      { productId: 'p_carrot', grams: 70, unitLabel: '1 szt.' },
      { productId: 'p_spinach_frozen', grams: 120, unitLabel: 'porcja' },
      { productId: 'p_yogurt_natural', grams: 80, unitLabel: '3 łyżki' },
      { productId: 'p_olive_oil', grams: 8, unitLabel: '1,5 łyżeczki' }
    ],
    steps: [
      'Ugotuj ryż. Kurczaka pokrój w kostkę, marchewkę w cienkie półplasterki.',
      'Podsmaż kurczaka i marchewkę na oleju z łagodną przyprawą curry i solą.',
      'Dorzuć mrożony szpinak i odrobinę wody, duś 5 minut. Zdejmij z ognia, wmieszaj jogurt naturalny i podaj z ryżem.'
    ]
  },
  {
    id: 'r_v2_o09',
    code: 'O09',
    name: 'Domowy kebab w tortilli z kurczakiem z air fryera i kapustą pekińską',
    mealTypes: ['lunch', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 15,
    reheatMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 2,
    image:
      'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 124, unitLabel: '2 placki' },
      { productId: 'p_chicken_breast', grams: 180, unitLabel: '1 porcja' },
      { productId: 'p_cabbage_napa', grams: 100, unitLabel: 'spora garść' },
      { productId: 'p_cucumber_fresh', grams: 80, unitLabel: 'kawałek' },
      { productId: 'p_corn_canned', grams: 50, unitLabel: '2-3 łyżki' },
      { productId: 'p_yogurt_natural', grams: 60, unitLabel: '2 łyżki' },
      { productId: 'p_light_mayo', grams: 15, unitLabel: '1 łyżka' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Pokrój kurczaka w paski, wymieszaj z olejem i przyprawą gyros. Piecz 12 min w air fryerze (190°C) lub usmaż na patelni.',
      'Wymieszaj jogurt z majonezem i czosnkiem granulowanym na szybki sos czosnkowy.',
      'Nałóż na tortille kapustę pekińską, ogórka, kukurydzę, ciepłego kurczaka i sos. Zwiń jak kebaba.'
    ]
  },
  {
    id: 'r_v2_o10',
    code: 'O10',
    name: 'Mintaj z air fryera z pieczonymi ziemniakami i surówką z marchewki i jabłka',
    mealTypes: ['lunch'],
    group: 'miesne',
    prepMinutes: 20,
    reheatMinutes: 4,
    sourceKind: 'homemade',
    inPlanner: true,
    defaultBatchDays: 2,
    image:
      'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_mintaj', grams: 220, unitLabel: '1 duża porcja' },
      { productId: 'p_potatoes', grams: 350, unitLabel: '3-4 średnie' },
      { productId: 'p_olive_oil', grams: 12, unitLabel: '2,5 łyżeczki' },
      { productId: 'p_carrot', grams: 100, unitLabel: '1 duża' },
      { productId: 'p_apple', grams: 80, unitLabel: '1/2 szt.' },
      { productId: 'p_yogurt_natural', grams: 30, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Ziemniaki pokrój w ćwiartki, skrop połową oleju i piecz w air fryerze (195°C) ok. 10 minut.',
      'Filet z mintaja oprósz solą, pieprzem, ziołami i resztą oleju, dorzuć do air fryera na kolejne 10–12 minut (albo piecz wszystko razem w piekarniku 200°C przez 22 min).',
      'Zetrzyj marchewkę i jabłko, wymieszaj z łyżką jogurtu na szybką surówkę.'
    ]
  },

  // =========================================================================
  // KOLACJE (K01–K09) — szybkie 3–12 min, zero-waste (zużywają otwarte produkty!)
  // =========================================================================
  {
    id: 'r_v2_k01',
    code: 'K01',
    name: 'Quesadilla z szynką, mozzarellą, papryką i kukurydzą (z air fryera / patelni)',
    mealTypes: ['dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 6,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1618040996337-56904b7850b9?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 62, unitLabel: '1 placek' },
      { productId: 'p_ham_slices', grams: 100, unitLabel: '5 plastrów' },
      { productId: 'p_mozzarella_light', grams: 60, unitLabel: 'spora garść tartej' },
      { productId: 'p_corn_canned', grams: 70, unitLabel: '1/4 puszki' },
      { productId: 'p_bell_pepper', grams: 70, unitLabel: '1/2 szt.' },
      { productId: 'p_ketchup', grams: 20, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Na połowie tortilli ułóż szynkę, pokrojoną paprykę, kukurydzę i mozzarellę, złóż na pół.',
      'Podpiecz 4–5 minut w air fryerze (180°C) lub po 2 minuty z każdej strony na suchej patelni.',
      'Przekrój na trójkąty i zjedz z łagodnym ketchupem.'
    ]
  },
  {
    id: 'r_v2_k02',
    code: 'K02',
    name: 'Sałatka z tuńczykiem, kukurydzą, czerwoną fasolą i kapustą pekińską + chleb',
    mealTypes: ['dinner'],
    group: 'salatki',
    prepMinutes: 5,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tuna_water', grams: 120, unitLabel: '1 puszka odsączona' },
      { productId: 'p_corn_canned', grams: 70, unitLabel: '1/4 puszki' },
      { productId: 'p_red_beans', grams: 80, unitLabel: '1/3 puszki' },
      { productId: 'p_cabbage_napa', grams: 100, unitLabel: 'garść' },
      { productId: 'p_cucumber_fresh', grams: 80, unitLabel: 'kawałek' },
      { productId: 'p_yogurt_natural', grams: 40, unitLabel: '1,5 łyżki' },
      { productId: 'p_light_mayo', grams: 15, unitLabel: '1 łyżka' },
      { productId: 'p_rye_bread', grams: 70, unitLabel: '2 kromki' }
    ],
    steps: [
      'Wrzuć do miski poszatkowaną kapustę pekińską, pokrojonego ogórka, odsączonego tuńczyka, kukurydzę i czerwoną fasolę.',
      'Wymieszaj z jogurtem, majonezem, solą i pieprzem. Zjedz z chlebem żytnim.'
    ],
    notes: 'Idealna kolacja „zero-waste” na zużycie reszty puszki kukurydzy i fasoli.'
  },
  {
    id: 'r_v2_k03',
    code: 'K03',
    name: 'Tosty z pieczarkami, szynką, mozzarellą i ogórkiem (z air fryera)',
    mealTypes: ['dinner', 'breakfast'],
    group: 'kanapki_tortille',
    prepMinutes: 7,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_toast_bread', grams: 84, unitLabel: '3 kromki' },
      { productId: 'p_ham_slices', grams: 80, unitLabel: '4 plastry' },
      { productId: 'p_mozzarella_light', grams: 55, unitLabel: 'garść tartej' },
      { productId: 'p_mushrooms', grams: 80, unitLabel: '3-4 szt.' },
      { productId: 'p_ketchup', grams: 20, unitLabel: '1 łyżka' },
      { productId: 'p_cucumber_fresh', grams: 100, unitLabel: 'kawałek' }
    ],
    steps: [
      'Posmaruj kromki cienko ketchupem, połóż szynkę, cienkie plastry pieczarek i mozzarellę.',
      'Zapiekaj 6 minut w air fryerze (180°C) lub piekarniku (200°C). Podawaj ze świeżym ogórkiem.'
    ]
  },
  {
    id: 'r_v2_k04',
    code: 'K04',
    name: 'Pasta jajeczno-twarogowa ze szczypiorkiem i chlebem żytnim',
    mealTypes: ['dinner', 'breakfast'],
    group: 'jajeczne',
    prepMinutes: 5,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 112, unitLabel: '2 jajka na twardo' },
      { productId: 'p_twarog_chudy', grams: 125, unitLabel: '1/2 kostki' },
      { productId: 'p_yogurt_natural', grams: 40, unitLabel: '1,5 łyżki' },
      { productId: 'p_light_mayo', grams: 10, unitLabel: '2 łyżeczki' },
      { productId: 'p_chives', grams: 10, unitLabel: '1 łyżka' },
      { productId: 'p_rye_bread', grams: 105, unitLabel: '3 kromki' },
      { productId: 'p_bell_pepper', grams: 80, unitLabel: '1/2 szt.' }
    ],
    steps: [
      'Ugotowane na twardo jajka rozgnieć widelcem razem z twarogiem, jogurtem, majonezem i szczypiorkiem.',
      'Dopraw solą i pieprzem, jedz z chlebem żytnim i pokrojoną papryką.'
    ]
  },
  {
    id: 'r_v2_k05',
    code: 'K05',
    name: 'Sałatka gyros z kurczakiem, kapustą pekińską i kukurydzą + bułka',
    mealTypes: ['dinner'],
    group: 'salatki',
    prepMinutes: 10,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 140, unitLabel: '1 porcja' },
      { productId: 'p_cabbage_napa', grams: 120, unitLabel: 'spora garść' },
      { productId: 'p_cucumber_fresh', grams: 100, unitLabel: 'kawałek' },
      { productId: 'p_corn_canned', grams: 70, unitLabel: '1/4 puszki' },
      { productId: 'p_yogurt_natural', grams: 50, unitLabel: '2 łyżki' },
      { productId: 'p_light_mayo', grams: 15, unitLabel: '1 łyżka' },
      { productId: 'p_ketchup', grams: 15, unitLabel: '1 łyżka' },
      { productId: 'p_kaiser_roll', grams: 65, unitLabel: '1 bułka' }
    ],
    steps: [
      'Kurczaka w kostce z przyprawą gyros upiecz 10 min w air fryerze (albo wykorzystaj gotowego z obiadu).',
      'Wrzuć do miski kapustę pekińską, ogórka, kukurydzę i kurczaka, polej jogurtem wymieszanym z majonezem i ketchupem.',
      'Zjedz z chrupiącą bułką.'
    ]
  },
  {
    id: 'r_v2_k06',
    code: 'K06',
    name: 'Burrito kolacyjne z fasolą, kukurydzą, szynką i serem (z mikrofali / air fryera)',
    mealTypes: ['dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 5,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1584208632869-05fa2b2a5934?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 62, unitLabel: '1 placek' },
      { productId: 'p_ham_slices', grams: 80, unitLabel: '4 plastry' },
      { productId: 'p_red_beans', grams: 90, unitLabel: '1/3 puszki' },
      { productId: 'p_corn_canned', grams: 60, unitLabel: '3 łyżki' },
      { productId: 'p_yellow_cheese', grams: 35, unitLabel: '1,5-2 plastry' },
      { productId: 'p_lettuce', grams: 50, unitLabel: 'garść' },
      { productId: 'p_ketchup', grams: 15, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Na tortilli rozłóż szynkę, odsączoną fasolę, kukurydzę, ser żółty i ketchup.',
      'Zwiń w burrito i podgrzej 1 minutę w mikrofali albo 4 minuty w air fryerze (180°C), na koniec dorzuć sałatę.'
    ]
  },
  {
    id: 'r_v2_k07',
    code: 'K07',
    name: 'Twaróg na słodko z bananem, masłem orzechowym i waflami ryżowymi',
    mealTypes: ['dinner'],
    group: 'slodkie',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_twarog_chudy', grams: 200, unitLabel: '4/5 kostki' },
      { productId: 'p_yogurt_natural', grams: 60, unitLabel: '2 łyżki' },
      { productId: 'p_banana', grams: 110, unitLabel: '1 szt.' },
      { productId: 'p_peanut_butter', grams: 15, unitLabel: '1 łyżeczka' },
      { productId: 'p_erythritol', grams: 10, unitLabel: '2 łyżeczki' },
      { productId: 'p_rice_cakes', grams: 30, unitLabel: '3 wafle' }
    ],
    steps: [
      'Rozgnieć twaróg z jogurtem naturalnym i erytrytolem na gładki krem.',
      'Dodaj pokrojonego banana i masło orzechowe, zagryzaj waflami ryżowymi.'
    ]
  },
  {
    id: 'r_v2_k08',
    code: 'K08',
    name: 'Jajka sadzone z parówkami z szynki, bułką i ogórkiem',
    mealTypes: ['dinner', 'breakfast'],
    group: 'jajeczne',
    prepMinutes: 7,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 112, unitLabel: '2 jajka' },
      { productId: 'p_sausages_93', grams: 100, unitLabel: '2 szt.' },
      { productId: 'p_kaiser_roll', grams: 65, unitLabel: '1 bułka' },
      { productId: 'p_butter', grams: 5, unitLabel: '1 łyżeczka' },
      { productId: 'p_cucumber_fresh', grams: 100, unitLabel: 'kawałek' },
      { productId: 'p_ketchup', grams: 15, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Przekrój parówki wzdłuż i lekko podsmaż na patelni z odrobiną masła.',
      'Obok wbij 2 jajka, dopraw solą i smaż pod przykrywką 3 minuty.',
      'Podawaj z bułką, ketchupem i świeżym ogórkiem.'
    ]
  },
  {
    id: 'r_v2_k09',
    code: 'K09',
    name: 'Miska ze skyrem, płatkami owsianymi, mrożonymi owocami i orzeszkami',
    mealTypes: ['dinner', 'breakfast'],
    group: 'slodkie',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_skyr', grams: 225, unitLabel: '1/2 dużego kubka' },
      { productId: 'p_oats', grams: 50, unitLabel: '5 łyżek' },
      { productId: 'p_frozen_fruits', grams: 120, unitLabel: 'spora garść' },
      { productId: 'p_peanuts', grams: 20, unitLabel: 'garstka' },
      { productId: 'p_whey_wpc', grams: 15, unitLabel: '1/2 miarki' },
      { productId: 'p_erythritol', grams: 10, unitLabel: '2 łyżeczki' }
    ],
    steps: [
      'Owoce mrożone wrzuć na 30–40 sekund do mikrofali, żeby lekko puściły sok.',
      'Wymieszaj skyr z odżywką WPC, erytrytolem i płatkami owsianymi.',
      'Na wierzch wyłóż owoce i posyp orzeszkami ziemnymi.'
    ]
  },

  // =========================================================================
  // PODWIECZORKI (P01–P06) — bez gotowania, dostępne w bazie na życzenie
  // =========================================================================
  {
    id: 'r_v2_p01',
    code: 'P01',
    name: 'Skyr naturalny z bananem i herbatnikami',
    mealTypes: ['snack'],
    group: 'slodkie',
    prepMinutes: 2,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_skyr', grams: 150, unitLabel: '1/3 dużego kubka' },
      { productId: 'p_banana', grams: 100, unitLabel: '1 średni' },
      { productId: 'p_biscuits', grams: 30, unitLabel: '4-5 szt.' },
      { productId: 'p_erythritol', grams: 5, unitLabel: '1 łyżeczka' }
    ],
    steps: ['Wymieszaj skyr z erytrytolem, dorzuć pokrojonego banana i pokruszone herbatniki.']
  },
  {
    id: 'r_v2_p02',
    code: 'P02',
    name: 'Szybki koktajl białkowy z mlekiem, bananem i masłem orzechowym',
    mealTypes: ['snack'],
    group: 'slodkie',
    prepMinutes: 2,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_milk_15', grams: 250, unitLabel: '1 szklanka' },
      { productId: 'p_whey_wpc', grams: 30, unitLabel: '1 miarka' },
      { productId: 'p_banana', grams: 100, unitLabel: '1 średni' },
      { productId: 'p_peanut_butter', grams: 10, unitLabel: '1 mała łyżeczka' }
    ],
    steps: ['Zblenduj wszystko razem albo wymieszaj mleko z WPC w szejkerze i zagryź bananem.']
  },
  {
    id: 'r_v2_p03',
    code: 'P03',
    name: 'Wafle ryżowe z masłem orzechowym, jabłkiem i skyrem',
    mealTypes: ['snack'],
    group: 'gotowce',
    prepMinutes: 2,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_rice_cakes', grams: 30, unitLabel: '3 wafle' },
      { productId: 'p_peanut_butter', grams: 15, unitLabel: '1 łyżeczka' },
      { productId: 'p_apple', grams: 140, unitLabel: '1 szt.' },
      { productId: 'p_skyr', grams: 150, unitLabel: '1/3 dużego kubka' }
    ],
    steps: ['Posmaruj wafle masłem orzechowym, zjedz razem ze skyrem i jabłkiem.']
  },
  {
    id: 'r_v2_p04',
    code: 'P04',
    name: 'Szybki wrap na zimno z szynką, serem żółtym i ogórkiem',
    mealTypes: ['snack'],
    group: 'kanapki_tortille',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 62, unitLabel: '1 placek' },
      { productId: 'p_ham_slices', grams: 60, unitLabel: '3 plastry' },
      { productId: 'p_yellow_cheese', grams: 20, unitLabel: '1 plaster' },
      { productId: 'p_cucumber_fresh', grams: 80, unitLabel: 'kawałek' },
      { productId: 'p_ketchup', grams: 15, unitLabel: '1 łyżka' }
    ],
    steps: ['Posmaruj tortillę ketchupem, ułóż szynkę, ser i ogórka, zwiń w rulon.']
  },
  {
    id: 'r_v2_p05',
    code: 'P05',
    name: 'Twaróg ze szczypiorkiem, ogórkiem i waflami ryżowymi',
    mealTypes: ['snack'],
    group: 'gotowce',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_twarog_chudy', grams: 125, unitLabel: '1/2 kostki' },
      { productId: 'p_yogurt_natural', grams: 40, unitLabel: '1,5 łyżki' },
      { productId: 'p_chives', grams: 10, unitLabel: '1 łyżka' },
      { productId: 'p_cucumber_fresh', grams: 100, unitLabel: 'kawałek' },
      { productId: 'p_rice_cakes', grams: 30, unitLabel: '3 wafle' }
    ],
    steps: ['Wymieszaj twaróg z jogurtem, szczypiorkiem i solą. Zjedz z waflami i ogórkiem.']
  },
  {
    id: 'r_v2_p06',
    code: 'P06',
    name: 'Skyr waniliowy (z WPC) z jabłkiem i orzeszkami ziemnymi',
    mealTypes: ['snack'],
    group: 'slodkie',
    prepMinutes: 2,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_skyr', grams: 150, unitLabel: '1/3 dużego kubka' },
      { productId: 'p_whey_wpc', grams: 15, unitLabel: '1/2 miarki' },
      { productId: 'p_apple', grams: 150, unitLabel: '1 szt.' },
      { productId: 'p_peanuts', grams: 15, unitLabel: 'mała garstka' },
      { productId: 'p_erythritol', grams: 5, unitLabel: '1 łyżeczka' }
    ],
    steps: ['Wymieszaj skyr z WPC i erytrytolem, dorzuć pokrojone jabłko i orzeszki ziemne.']
  },

  // =========================================================================
  // NIESPODZIANKI (N01–N08) — budżetowe słodkości dopasowane do preferencji
  // =========================================================================
  {
    id: 'r_v2_n01',
    code: 'N01',
    name: 'Klasyczny wafelek (Princessa / Grześki)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_wafer_bar', grams: 36, unitLabel: '1 wafelek' }],
    steps: ['Chrupiący wafelek wliczony w wieczorny bilans kaloryczny.']
  },
  {
    id: 'r_v2_n02',
    code: 'N02',
    name: 'Batonik Pawełek / klasyczny czekoladowy',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1622484212850-eb596d769edc?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_pawelek_bar', grams: 45, unitLabel: '1 batonik' }],
    steps: ['Klasyczny batonik do wieczornej herbaty lub filmu.']
  },
  {
    id: 'r_v2_n03',
    code: 'N03',
    name: 'Ptasie mleczko (4 kostki)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1549007994-cb92caebd54b?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_ptasie_mleczko', grams: 50, unitLabel: '4 kostki' }],
    steps: ['Odmierz 4 kostki na talerzyk — łatwo trzymać porcję i bilans.']
  },
  {
    id: 'r_v2_n04',
    code: 'N04',
    name: 'Żelki owocowe (garść)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1582058091505-f87a2e55a40f?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_gummies', grams: 55, unitLabel: '1 garść (55g)' }],
    steps: ['Odsyp ok. 55g żelków do miseczki — praktycznie zero tłuszczu.']
  },
  {
    id: 'r_v2_n05',
    code: 'N05',
    name: 'Krówki mleczne (4 sztuki)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1548907040-4baa42d10919?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_fudge', grams: 52, unitLabel: '4 szt.' }],
    steps: ['4 klasyczne krówki — idealnie odmierzone w bilansie.']
  },
  {
    id: 'r_v2_n06',
    code: 'N06',
    name: 'Herbatniki lub biszkopty do herbaty',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_biscuits', grams: 50, unitLabel: 'ok. 7-8 szt.' }],
    steps: ['Porcja herbatników lub biszkoptów do ciepłej herbaty.']
  },
  {
    id: 'r_v2_n07',
    code: 'N07',
    name: 'Czekolada mleczna lub gorzka (5 kostek)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_chocolate', grams: 35, unitLabel: '5 kostek' }],
    steps: ['5 kostek ulubionej czekolady w ramach wieczornej niespodzianki.']
  },
  {
    id: 'r_v2_n08',
    code: 'N08',
    name: 'Lody w kubku lub na patyku',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_icecream_classic', grams: 90, unitLabel: '1 porcja' }],
    steps: ['Porcja lodów na patyku lub z kubeczka wliczona w bilans dnia.']
  }
];

export function createInitialDatabase(): AppDatabase {
  return {
    version: CURRENT_DB_VERSION,
    settings: {
      appName: 'FitPlan',
      targetKcal: 2000,
      targetProtein: 150,
      targetFat: 60,
      targetCarbs: 215,
      goalWeightKg: undefined,
      bodyProfile: { ...DEFAULT_BODY_PROFILE },
      mealSlots: DEFAULT_MEAL_SLOTS,
      surpriseDaysOfWeek: [3, 6] // Środa i Sobota (2 dni w tygodniu)
    },
    products: SEED_PRODUCTS,
    recipes: SEED_RECIPES,
    entries: [],
    weights: [],
    shoppingCheckedKeys: {},
    customShoppingItems: []
  };
}
