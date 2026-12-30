import {
  AppDatabase,
  MealSlotConfig,
  Product,
  Recipe,
  ShoppingTemplate
} from '../types';
import { DEFAULT_BODY_PROFILE } from '../utils/nutrition';

export const CURRENT_DB_VERSION = 11;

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
  { id: 'dinner', name: 'Kolacja', defaultTime: '19:30', codePrefix: 'K', enabled: true },
  { id: 'sweets', name: 'Słodycze', defaultTime: '21:00', codePrefix: 'C', enabled: true }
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
    packGrams: 500,
    packName: 'opak. 500 g',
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
    packGrams: 500,
    packName: 'opak. 500 g',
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
    packGrams: 120,
    packName: 'puszka 120 g',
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
    packGrams: 180,
    packName: 'kostka 180 g',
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
    defaultUnitName: 'kostka',
    defaultUnitGrams: 250,
    packGrams: 250,
    packName: 'kostka 250 g',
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
    defaultUnitName: 'kubek',
    defaultUnitGrams: 450,
    packGrams: 450,
    packName: 'kubek 450 g',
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
    packGrams: 400,
    packName: 'kubek 400 g',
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
    packGrams: 125,
    packName: 'opak. 125 g',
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
    packGrams: 100,
    packName: 'woreczek 100 g',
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
    defaultUnitName: 'szt.',
    defaultUnitGrams: 280,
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
    defaultUnitName: 'szt.',
    defaultUnitGrams: 160,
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
    defaultUnitName: 'główka',
    defaultUnitGrams: 700,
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
    defaultUnitName: 'główka',
    defaultUnitGrams: 300,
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
    defaultUnitName: 'tacka',
    defaultUnitGrams: 250,
    packGrams: 250,
    packName: 'tacka 250 g',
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
    defaultUnitName: 'pęczek',
    defaultUnitGrams: 30,
    packGrams: 30,
    packName: 'pęczek',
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
    defaultUnitName: 'puszka',
    defaultUnitGrams: 280,
    packGrams: 280,
    packName: 'puszka 280 g',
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
    defaultUnitName: 'puszka',
    defaultUnitGrams: 240,
    packGrams: 240,
    packName: 'puszka 240 g',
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
    defaultUnitName: 'paczka',
    defaultUnitGrams: 750,
    packGrams: 750,
    packName: 'paczka 750 g',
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
    packGrams: 450,
    packName: 'paczka 450 g',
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
    packGrams: 450,
    packName: 'paczka 450 g',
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
    packGrams: 450,
    packName: 'paczka 450 g',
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
      'Odmierz na wadze wszystkie składniki z listy powyżej (chleb tostowy, szynkę, ser żółty, ketchup oraz warzywa).',
      'Rozłóż połowę kromek chleba na desce. Na każdą połóż równą część plastrów szynki oraz sera żółtego, a następnie przykryj pozostałymi kromkami, lekko dociskając dłonią.',
      'Rozgrzej air fryera do 180°C (ok. 1 min). Włóż złożone tosty do koszyka (możesz docisnąć kratką lub wykałaczką, żeby wierzch nie uniósł się od nawiewu) i piecz przez 5–6 minut, aż pieczywo będzie złociste i chrupiące, a ser całkowicie się rozpuści. Alternatywa: podpiecz na suchej patelni po 2,5 min z każdej strony pod przykrywką.',
      'W trakcie pieczenia umyj i pokrój w słupki lub plastry świeżego ogórka i paprykę — posyp warzywa 1 g soli (szczyptą), jeśli lubisz.',
      'Wyjmij gorące tosty, przekrój po przekątnej na trójkąty i podawaj z odmierzoną porcją ketchupu oraz świeżymi warzywami obok.'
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
      'Umyj i osusz pieczarki, pokrój je w cienkie plasterki (ok. 3 mm). Szynkę pokrój w kostkę ok. 1 cm, szczypiorek drobno posiekaj, a świeżego ogórka pokrój w plastry.',
      'Rozgrzej patelnię na średnim ogniu i rozpuść na niej odmierzoną ilość masła (uważaj, żeby nie przypalić).',
      'Wrzuć pieczarki i szynkę na patelnię, dopraw 1 g soli i 0,5 g czarnego pieprzu. Smaż przez 3–4 minuty, mieszając co chwilę, aż pieczarki odparują wodę i lekko się zarumienią.',
      'Zmniejsz ogień na mały. Wbij odmierzone jajka bezpośrednio na patelnię, dodaj jeszcze ok. 1 g soli i 0,5 g pieprzu. Mieszaj spokojnie łopatką przez 2–3 minuty, aż białko się zetnie, a jajecznica pozostanie kremowa (nie przesuszaj).',
      'Zdejmij z ognia, posyp posiekanym szczypiorkiem i podawaj z odmierzonym chlebem żytnim oraz świeżym ogórkiem.'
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
      'Odsącz kukurydzę na sitku i odważ potrzebną porcję. Poszatkuj kapustę pekińską w cienkie paski, a szynkę pokrój w mniejsze kawałki lub paski.',
      'Wbij jajka do miseczki, dodaj 1 g soli oraz 0,5 g pieprzu i dokładnie roztrzep widelcem na jednolitą masę.',
      'Rozgrzej nieprzywierającą patelnię (ok. 24–26 cm) na średnio-małym ogniu (możesz przetrzeć ją 1–2 g oleju ręcznikiem papierowym). Wylej masę jajeczną i rozprowadź po całym dnie.',
      'Po ok. 60–90 sekundach, gdy spód jajka się zetnie, a wierzch będzie jeszcze lekko wilgotny, połóż na nim placek tortilli i lekko dociśnij. Po kolejnych 30 sekundach energicznie obróć całość na drugą stronę (tortillą do dołu).',
      'Na jajku ułóż szynkę, tartą mozzarellę i kukurydzę. Smaż na małym ogniu ok. 2 minuty pod przykrywką, aż ser całkowicie się roztopi.',
      'Zsuń na talerz, dołóż na środek poszatkowaną kapustę pekińską i odmierzoną porcję ketchupu, po czym ciasno zwiń w rulon i przekrój na pół.'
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
      'Zdejmij osłonki z parówek i natnij każdą płytko w 2–3 miejscach wzdłuż (nie przekrawaj na wylot). Bułkę przekrój wzdłuż tak, żeby jedna krawędź pozostała połączona jak kieszonka.',
      'Włóż odmierzone plastry sera żółtego do wnętrza bułki lub owiń nim parówki i umieść parówki w środku bułki.',
      'Rozgrzej air fryera do 180°C i piecz całość przez 5 minut, aż bułka będzie lekko chrupiąca, parówki gorące, a ser całkowicie roztopiony. Alternatywa bez air fryera: podgrzej parówki z serem w mikrofali przez 90 sekund (700–800 W), a bułkę podpiecz chwilę na suchej patelni.',
      'W międzyczasie umyj paprykę, usuń gniazdo nasienne i pokrój ją w chrupiące paski.',
      'Polej gorącego hot-doga odmierzoną porcją ketchupu (możesz dodać 2 g musztardy, jeśli lubisz) i podawaj ze świeżą papryką.'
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
      'Przekrój bułki na równe połówki. Pieczarki umyj, osusz i pokrój w bardzo cienkie plasterki (ok. 2 mm — wtedy szybko się upieką). Szynkę pokrój w drobną kostkę.',
      'Posmaruj każdą połówkę bułki równą warstwą odmierzonego ketchupu. Jeśli lubisz, oprósz 1 g suszonego oregano lub ziół prowansalskich.',
      'Na ketchupie rozłóż równomiernie szynkę, następnie cienkie plasterki pieczarek (lekko posól — ok. 0,5 g soli) i na wierzch rozsyp całą odmierzoną mozzarellę.',
      'Włóż połówki bułek do air fryera rozgrzanego do 180°C i piecz przez 6–7 minut, aż ser się roztopi i lekko zrumieni. W piekarniku: 200°C (góra-dół) przez 10 minut.',
      'W trakcie pieczenia pokrój świeżego ogórka w plastry lub słupki. Wyjmij gorące zapiekanki, odczekaj 1 minutę, żeby ser nie parzył, i podawaj z ogórkiem.'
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
      'Pokrój szynkę i świeżą paprykę w drobną kostkę (ok. 0,5–1 cm), a kukurydzę dokładnie odsącz z zalewy i odważ.',
      'Wbij jajka do miski, dodaj 1,5 g soli, 0,5 g czarnego pieprzu i 1 g słodkiej papryki. Roztrzep widelcem przez ok. 30 sekund, aż masa lekko się spieni, a następnie wmieszaj pokrojoną szynkę, paprykę i kukurydzę.',
      'Rozgrzej nieprzywierającą patelnię na średnim ogniu i rozprowadź na niej odmierzoną ilość oleju.',
      'Wylej masę jajeczną na patelnię, natychmiast zmniejsz ogień na mały i przykryj szczelną pokrywką. Smaż przez 5–6 minut bez podnoszenia pokrywki, aż wierzch omletu się zetnie.',
      'Na ostatnią minutę smażenia połóż na wierzchu odmierzone plastry sera żółtego i ponownie przykryj, żeby ser się rozpuścił.',
      'Zsuń omlet na talerz (możesz złożyć go na pół) i podawaj z odmierzonym chlebem żytnim.'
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
      'Odważ twaróg i przełóż go do miski. Dodaj odmierzoną porcję jogurtu naturalnego i dokładnie rozgnieć widelcem przez ok. 1 minutę na gładką, kremową pastę.',
      'Drobno posiekaj szczypiorek, dodaj do pasty wraz z 1,5 g soli i 0,5 g świeżo mielonego pieprzu, a następnie dokładnie wymieszaj.',
      'Umyj świeżego ogórka i pokrój go w cienkie plasterki lub słupki.',
      'Posmaruj równo wszystkie kromki chleba żytniego przygotowaną pastą twarogową, ułóż na wierzchu plastry szynki oraz pokrojonego ogórka i od razu podawaj.'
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
      'Jeśli nie masz ugotowanych jajek: włóż je do rondelka z zimną wodą (tyle, by zakryła jajka), zagotuj i gotuj dokładnie 8 minut od zawrzenia. Następnie zalej zimną wodą na 2 minuty, obierz i pokrój w kostkę lub ćwiartki.',
      'W małej miseczce wymieszaj odmierzoną ilość jogurtu naturalnego z majonezem lekkim, 1 g czosnku granulowanego, 0,5 g soli i 0,5 g pieprzu na gładki sos czosnkowy.',
      'Poszatkuj kapustę pekińską w cienkie paski. Rozłóż placek tortilli na płasko i posmaruj jego środek przygotowanym sosem, zostawiając ok. 2 cm wolnego brzegu dookoła.',
      'Na sosie ułóż plastry szynki, ser żółty, pokrojone jajka na twardo oraz kapustę pekińską.',
      'Złóż najpierw prawy i lewy bok tortilli do środka (na ok. 3 cm), a następnie ciasno zwiń od dołu do góry w szczelnego wrapa. Przekrój po skosie na pół.'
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
      'Wsyp odważone płatki owsiane do głębokiej miski (większej niż objętość mleka, żeby nie wykipiało) i dodaj szczyptę soli (ok. 0,5 g — świetnie podbija słodki smak).',
      'Wlej odmierzoną ilość mleka, zamieszaj i podgrzewaj w mikrofali przez 2 minuty (moc 700–800 W), mieszając raz w połowie. Alternatywa w rondelku: gotuj 3 minuty na małym ogniu, stale mieszając, aż płatki zgęstnieją.',
      'Odczekaj 30–60 sekund, aż owsianka lekko przestygnie (nie wrząca — wtedy odżywka się nie zetnie), po czym wsyp odważoną odżywkę białkową WPC i energicznie wymieszaj na gładki krem (w razie potrzeby dolej 20–30 ml ciepłej wody).',
      'Obierz banana, pokrój w plasterki i ułóż na wierzchu owsianki. Na sam koniec dodaj odważone masło orzechowe (od ciepła owsianki lekko się roztopi).'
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
      'Odważ skyr naturalny do miski. Wsyp odważoną odżywkę białkową WPC oraz erytrytol (opcjonalnie dodaj 1 g cynamonu).',
      'Mieszaj dokładnie łyżką przez ok. 30–40 sekund, aż odżywka całkowicie się rozpuści i uzyskasz gęsty, jednolity krem bez grudek.',
      'Umyj jabłko, usuń gniazdo nasienne i pokrój owoc w równą kostkę (ok. 1 cm). Herbatniki połam w dłoniach na mniejsze kawałki.',
      'Na kremie ze skyru ułóż pokrojone jabłko, posyp pokruszonymi herbatnikami i polej odważonym masłem orzechowym. Zjedz od razu, żeby herbatniki pozostały chrupiące.'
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
      'Oczyść pierś z kurczaka z błon, osusz ręcznikiem papierowym i pokrój w równą kostkę (ok. 2–2,5 cm). Przełóż mięso do dużej miski.',
      'Wlej do miski z kurczakiem połowę odmierzonego oleju i wsyp przyprawy (na każdą 1 porcję dzienną ok. 2 g soli, 2 g słodkiej papryki lub przyprawy gyros, 1 g czosnku granulowanego i 0,5 g pieprzu). Dokładnie wymieszaj, żeby każdy kawałek mięsa był pokryty.',
      'Wsyp do miski (lub bezpośrednio na patelnię / do kosza air fryera) mrożone warzywa na patelnię z ziemniakami (nie rozmrażaj ich wcześniej) i skrop pozostałą częścią oleju. Jeśli gotujesz na 2–3 dni naraz i air fryer jest za mały, użyj dużej patelni (min. 28 cm) albo piekarnika (blacha z papierem, 200°C z termoobiegiem, 22–25 min).',
      'Air fryer: piecz w 190°C przez 15–18 minut, potrząsając koszem lub mieszając po 8 minutach, aż kurczak będzie w środku całkowicie biały, a ziemniaki miękkie i rumiane. Patelnia: smaż na średnio-dużym ogniu 5 min bez przykrycia (żeby odparowała woda z mrożonki), potem przykryj i duś 10 min mieszając co 3 min.',
      'W osobnej miseczce przygotuj zimny sos czosnkowy: wymieszaj jogurt naturalny z 1 g czosnku granulowanego i 0,5 g soli (sos i ketchup nakładaj na świeżo przy każdym posiłku, nie podgrzewaj ich z mięsem).',
      'Porcjowanie (przy gotowaniu na kilka dni): podziel gorącą zawartość patelni/blachy na równą liczbę pudełek (np. 2 lub 3 równe porcje). Po wystudzeniu przechowuj w lodówce do 3 dni. Odgrzewanie: 2,5–3 min w mikrofali (700 W) lub 4 min na patelni z 15 ml wody.'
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
      'Rozgrzej dużą, głęboką patelnię (min. 28 cm) lub szeroki garnek na średnio-dużym ogniu i wlej odmierzony olej.',
      'Wrzuć mięso mielone wieprzowe i rozdrabniaj je drewnianą łopatką na małe grudki. Smaż ok. 5–6 minut, aż mięso całkowicie zmieni kolor z różowego na szarobrązowy i odparuje nadmiar wody.',
      'Dopraw mięso (na każdą 1 porcję dzienną: ok. 2 g soli, 2 g słodkiej papryki, 1 g czosnku granulowanego, 1 g ziół prowansalskich i 0,5 g czarnego pieprzu) i dokładnie wymieszaj.',
      'Wsyp bezpośrednio na patelnię mrożone warzywa na patelnię z ziemniakami (bez rozmrażania). Wymieszaj z mięsem, przykryj pokrywką i duś na średnim ogniu przez 10–12 minut, mieszając co 3–4 minuty. Na ostatnie 2 minuty zdejmij pokrywkę, żeby odparował nadmiar płynu.',
      'Porcjowanie i podanie: podziel gotowe danie równo na planowaną liczbę dni (pudełek). Ketchup nakładaj na świeżo dopiero na talerzu (nie mieszaj go do pudełek na zapas). Odgrzewanie: 2,5–3 min w mikrofali (700 W).'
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
      'Obierz ziemniaki, umyj i pokrój w równe słupki (frytki ok. 1 × 1 cm) lub ósemki. Przełóż do miski, zalej zimną wodą na 5 minut (opcjonalnie, dla lepszej chrupkości), po czym dokładnie osusz ręcznikiem papierowym.',
      'Pierś z kurczaka osusz i pokrój w podłużne paski (stripsy ok. 2 cm szerokości). W osobnej misce wymieszaj mięso z połową oleju oraz przyprawami (na 1 porcję: 2 g soli, 2 g słodkiej papryki, 1 g czosnku granulowanego, 0,5 g pieprzu).',
      'Ziemniaki wymieszaj w misce z drugą połową oleju i 1,5 g soli (na porcję). Włóż najpierw same ziemniaki do air fryera rozgrzanego do 195°C na 8 minut (lub na blachę do piekarnika 200°C termoobieg na 10 min).',
      'Po 8 minutach przemieszaj ziemniaki i dorzuć stripsy z kurczaka. Piecz wszystko razem kolejne 11–12 minut w 195°C (w piekarniku 14–15 min), mieszając w połowie, aż kurczak będzie soczysty i ścięty w środku, a frytki złociste.',
      'Surówka (najlepiej przygotować świeżą albo przechowywać bez sosu): drobno poszatkuj kapustę pekińską, obierz i zetrzyj marchewkę na grubych oczkach. Wymieszaj jogurt naturalny z majonezem lekkim, 1 g soli i 0,5 g pieprzu, po czym połącz z warzywami.',
      'Podanie i porcjowanie: podziel stripsy i frytki równo na liczbę dni. Ketchup i surówkę dokładaj codziennie na świeżo. Odgrzewanie kolejnego dnia: najlepiej w air fryerze (180°C, 4 min — wraca chrupkość) lub w mikrofali (2,5 min).'
    ],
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
      'Wsyp odważony suchy ryż do garnka, przepłucz raz zimną wodą na sitku, a następnie zalej wodą w proporcji ok. 200 ml wody na każde 100 g ryżu (dodaj 2 g soli). Gotuj pod przykryciem na małym ogniu ok. 12–14 minut, aż ryż wchłonie wodę, po czym odstaw pod pokrywką na 5 min.',
      'W trakcie gotowania ryżu pokrój pierś z kurczaka w równą kostkę (ok. 1,5–2 cm), a paprykę w kostkę 1 cm. Kukurydzę i czerwoną fasolę dokładnie odsącz na sitku i przepłucz zimną wodą.',
      'Rozgrzej głęboką patelnię lub szeroki garnek na średnio-dużym ogniu, wlej olej i wrzuć kurczaka. Dopraw (na każdą 1 porcję: 2 g soli, 2 g słodkiej papryki, 1 g wędzonej papryki, 1 g czosnku granulowanego, 0,5 g pieprzu i opcjonalnie 0,5 g kminu rzymskiego). Smaż 5–6 minut, aż mięso się zetnie.',
      'Dorzuć pokrojoną paprykę, kukurydzę, czerwoną fasolę oraz odważony koncentrat pomidorowy. Dolej ok. 80–100 ml wody na każdą 1 porcję (żeby powstał gęsty sos), dokładnie wymieszaj i duś pod przykryciem 5–6 minut na średnim ogniu.',
      'Wsyp ugotowany ryż bezpośrednio do sosu z kurczakiem i warzywami (albo układaj obok w pudełkach). Wymieszaj dokładnie całość, spróbuj i w razie potrzeby dosól.',
      'Porcjowanie: podziel gorącą całość równo na planowaną liczbę porcji (np. 3 pudełka po 1/3 garnka). Przechowuj w lodówce do 3 dni; odgrzewaj w mikrofali 2,5–3 min (możesz skropić 15 ml wody przed podgrzaniem).'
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
      'Zagotuj duży garnek wody (ok. 1 litr na każde 100 g suchego makaronu) z 5–8 g soli. Wrzuć odważony makaron i gotuj al dente (ok. 1 minutę krócej niż na opakowaniu). Przed odcedzeniem koniecznie odlej do kubka ok. 60–80 ml wody z gotowania na każdą 1 porcję!',
      'W międzyczasie pokrój pierś z kurczaka w kostkę ok. 1,5 cm, a umyte pieczarki w plasterki (ok. 4 mm).',
      'Rozgrzej dużą patelnię na średnio-dużym ogniu, wlej olej i podsmaż kurczaka z przyprawami (na 1 porcję: 2 g soli, 1 g czosnku granulowanego, 1 g ziół prowansalskich, 0,5 g pieprzu) przez 4 minuty.',
      'Dorzuć pieczarki i smaż razem kolejne 4–5 minut, aż pieczarki odparują wodę i lekko się zarumienią.',
      'Zmniejsz ogień na absolutne minimum (ważne, żeby jogurt się nie zwarzył!). Wlej zachowaną ciepłą wodę z makaronu, dodaj jogurt naturalny oraz tartą mozzarellę i energicznie mieszaj przez ok. 1 minutę, aż ser się rozpuści i powstanie gładki, kremowy sos.',
      'Wrzuć odcedzony makaron na patelnię i dokładnie obtocz w sosie. Podziel całość równo na planowaną liczbę porcji (pudełek). Przy odgrzewaniu kolejnego dnia (mikrofala 2,5 min) dodaj 20–30 ml wody i zamieszaj w połowie, żeby sos znów był kremowy.'
    ],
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
      'Obierz ziemniaki, pokrój w równą kostkę (ok. 3 cm), zalej wodą tak, aby je przykryła, dodaj 5 g soli i gotuj pod przykryciem ok. 18–20 minut do miękkości (sprawdź widelcem).',
      'W dużej misce połącz mięso mielone z kurczaka, jajko (przy gotowaniu na 3 dni wchodzi równo 1 całe jajko), płatki owsiane oraz przyprawy (na każdą 1 porcję: 2 g soli, 1,5 g słodkiej papryki, 1 g czosnku granulowanego, 0,5 g pieprzu). Wyrabiaj dłonią przez ok. 2 minuty, aż masa będzie zwarta.',
      'Zwilż dłonie zimną wodą i uformuj równe, lekko spłaszczone kotleciki (po 2–3 sztuki na każdy dzień, np. 6 lub 9 sztuk na 3 dni — dzięki temu łatwo podzielisz porcje bez ważenia).',
      'Piecz kotlety w air fryerze w 185°C przez 14–16 minut (obróć na drugą stronę po 8 minutach) albo w piekarniku na papierze do pieczenia (200°C z termoobiegiem, 20 minut).',
      'W osobnym garnku zagotuj osoloną wodę (ok. 3 g soli) i wrzuć mrożoną fasolkę szparagową. Gotuj 6–8 minut do miękkości, odcedź i wymieszaj z odważonym masłem (albo dodaj masło do gorących, odcedzonych ziemniaków).',
      'Porcjowanie: rozłóż kotleciki po równo do pudełek, dołóż równą część ziemniaków i fasolki. Przechowuj w lodówce do 3 dni, odgrzewaj w mikrofali ok. 3 minuty.'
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
      'Zagotuj osoloną wodę i ugotuj odważony makaron al dente (1 minutę krócej niż na opakowaniu). Przed odcedzeniem zachowaj w kubku ok. 80 ml wody z gotowania na każdą 1 porcję.',
      'Pokrój świeżą paprykę w kostkę 1 cm, odsącz kukurydzę na sitku, a ser żółty zetrzyj na grubych oczkach (lub porwij na małe kawałki).',
      'Rozgrzej dużą, głęboką patelnię z olejem na średnio-dużym ogniu. Wrzuć mięso mielone wieprzowe, rozdrabniaj łopatką i smaż 5–6 minut, aż całkowicie straci różowy kolor.',
      'Dorzuć pokrojoną paprykę oraz przyprawy (na 1 porcję: 2 g soli, 2 g słodkiej papryki, 1 g ziół prowansalskich, 1 g czosnku granulowanego, 0,5 g pieprzu). Smaż 3 minuty.',
      'Dodaj kukurydzę, koncentrat pomidorowy oraz zachowaną wodę z makaronu. Wymieszaj dokładnie i duś 3–4 minuty, aż sos ładnie zgęstnieje.',
      'Wsyp ugotowany makaron na patelnię, wymieszaj z sosem i podziel na równą liczbę porcji (pudełek). Starty ser żółty posypuj na wierzch na gorąco (albo dopiero przed odgrzaniem w mikrofali — 2,5–3 min w 700 W).'
    ],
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
      'Przepłucz odważony ryż na sitku, przełóż do garnka, zalej wodą (ok. 200 ml na 100 g ryżu), posól (2 g soli) i gotuj pod przykryciem na małym ogniu ok. 12–14 minut.',
      'Pierś z kurczaka pokrój w kostkę ok. 2 cm. Marchewkę obierz i pokrój w bardzo cienkie półplasterki (ok. 2–3 mm, żeby szybko zmiękła).',
      'Rozgrzej głęboką patelnię z olejem na średnio-dużym ogniu. Wrzuć kurczaka i marchewkę, dopraw (na 1 porcję: 3 g łagodnej przyprawy curry, 2 g soli, 0,5 g pieprzu i opcjonalnie 1 g czosnku granulowanego). Smaż 5–6 minut, często mieszając.',
      'Dorzuć mrożony szpinak i wlej ok. 60 ml wody na każdą 1 porcję. Przykryj pokrywką i duś na średnim ogniu 6–7 minut, mieszając co chwilę, aż szpinak całkowicie się rozmrozi, a marchewka zmięknie.',
      'Zdejmij patelnię z ognia, odczekaj 1 minutę (żeby sos lekko przestygł i jogurt się nie zwarzył), a następnie wmieszaj dokładnie odważony jogurt naturalny.',
      'Podziel ryż i sos curry równo na planowaną liczbę porcji (pudełek). Przechowuj w lodówce do 3 dni. Odgrzewaj w mikrofali 2,5–3 min (700 W), mieszając w połowie.'
    ],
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
      'Pierś z kurczaka pokrój w cienkie paski (ok. 1,5 cm). Przełóż do miski, dodaj olej oraz przyprawy (na 1 porcję: 3 g przyprawy gyros/kebab, 1,5 g soli, 0,5 g pieprzu) i dokładnie wymieszaj.',
      'Upiecz kurczaka w air fryerze rozgrzanym do 190°C przez 12 minut (potrząśnij koszem po 6 minutach) lub usmaż na rozgrzanej patelni przez 7–8 minut, aż mięso będzie dobrze ścięte i rumiane.',
      'W miseczce przygotuj sos czosnkowy: wymieszaj jogurt naturalny z majonezem lekkim, 1,5 g czosnku granulowanego, 0,5 g soli i 0,5 g pieprzu.',
      'Poszatkuj kapustę pekińską w cienkie paski, pokrój świeżego ogórka w półplasterki, a kukurydzę odsącz z zalewy.',
      'Składanie (przy gotowaniu na kilka dni upiecz od razu całe mięso, ale wrapy zwijaj codziennie na świeżo, żeby tortilla nie rozmokła!): podgrzej tortille 15 sekund w mikrofali lub na suchej patelni, posmaruj sosem, ułóż warzywa i ciepłego kurczaka, po czym ciasno zwiń jak kebaba.'
    ],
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
      'Rozmroź wcześniej filety z mintaja (w lodówce przez noc lub 15 min w zimnej wodzie w woreczku), a następnie bardzo dokładnie odciśnij nadmiar wody w ręcznik papierowy — dzięki temu ryba się upiecze, a nie ugotuje.',
      'Ziemniaki obierz (lub dobrze wyszoruj), pokrój w równe ćwiartki/łódeczki, wymieszaj w misce z połową oleju i 2 g soli (na porcję). Włóż do air fryera na 195°C na pierwsze 10 minut (w piekarniku 200°C termoobieg na 12 min).',
      'W tym czasie natrzyj filety z mintaja pozostałą połową oleju i dopraw (na 1 porcję: 2 g soli, 1 g ziół prowansalskich lub suszonego koperku, 0,5 g czosnku granulowanego, 0,5 g pieprzu i opcjonalnie kilka kropel soku z cytryny).',
      'Po 10 minutach przemieszaj ziemniaki i ułóż na nich (lub obok) doprawioną rybę. Piecz razem kolejne 10–12 minut w 190°C, aż mięso ryby łatwo będzie się dzielić widelcem na białe płatki.',
      'Surówka: obierz marchewkę i umyj jabłko (usuń gniazdo nasienne), zetrzyj oba składniki na grubych oczkach tarki i wymieszaj z odważonym jogurtem naturalnym (możesz dodać szczyptę soli i 1 g erytrytolu).',
      'Porcjowanie: podziel rybę i ziemniaki równo na 2 dni. Surówkę najlepiej trzymać w osobnym pojemniku i dokładać na zimno. Odgrzewanie: 2,5 min w mikrofali lub 4 min w air fryerze (180°C).'
    ],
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
      'Pokrój szynkę w paski lub kostkę ok. 1 cm, paprykę w drobną kostkę (ok. 0,5 cm), a kukurydzę odsącz dokładnie na sitku i odważ.',
      'Rozłóż placek tortilli na płasko. Na jednej połowie rozsyp najpierw połowę tartej mozzarelli (zadziała jak klej), następnie ułóż szynkę, paprykę, kukurydzę i przykryj drugą połową mozzarelli. Oprósz 1 g ziół prowansalskich lub słodkiej papryki.',
      'Złóż pustą połowę tortilli na farsz (w półksiężyc) i delikatnie dociśnij dłonią.',
      'Air fryer: piecz w 180°C przez 5 minut (możesz przycisnąć kratką, żeby wierzch się nie otworzył). Patelnia: smaż na suchej patelni na średnim ogniu po 2–2,5 min z każdej strony, dociskając łopatką, aż tortilla będzie chrupiąca, a ser ciągnący.',
      'Przełóż na deskę, odczekaj 1 minutę, przekrój ostrym nożem na 3 trójkąty i podawaj z odważonym ketchupem.'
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
      'Dokładnie odsącz tuńczyka z sosu własnego (odciśnij go w puszce pokrywką), a kukurydzę i czerwoną fasolę przepłucz na sitku zimną wodą i osącz.',
      'Poszatkuj kapustę pekińską w cienkie paski, a świeżego ogórka pokrój w kostkę ok. 1 cm. Przełóż wszystkie warzywa i tuńczyka do dużej miski.',
      'W małym kubeczku wymieszaj odważony jogurt naturalny z majonezem lekkim, 1,5 g soli, 0,5 g czarnego pieprzu i opcjonalnie 1 g czosnku granulowanego lub suszonego koperku.',
      'Polej sałatkę sosem i dokładnie wymieszaj, rozdrabniając większe kawałki tuńczyka widelcem.',
      'Podawaj z odważonym chlebem żytnim (możesz go krótko podpiec w tosterze lub air fryerze przez 2 minuty w 180°C, żeby był chrupiący).'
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
      'Umyj i osusz pieczarki, pokrój je w bardzo cienkie plasterki (ok. 2 mm — wtedy dobrze się upieką w krótkim czasie). Szynkę pokrój na mniejsze kawałki dopasowane do wielkości kromek.',
      'Rozłóż kromki chleba tostowego na desce i posmaruj każdą równą warstwą odważonego ketchupu. Oprósz 1 g suszonego oregano.',
      'Ułóż na kromkach szynkę, cienkie plastry pieczarek (lekko posól — ok. 0,5 g soli) i na wierzchu równomiernie rozsyp tartą mozzarellę.',
      'Zapiekaj w air fryerze rozgrzanym do 180°C przez 6–7 minut (lub w piekarniku 200°C przez 9–10 min), aż brzegi chleba będą chrupiące, a ser całkowicie roztopiony i lekko zrumieniony.',
      'W trakcie pieczenia pokrój świeżego ogórka w plastry i podawaj obok gorących tostów.'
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
      'Jeśli nie masz ugotowanych jajek: ugotuj je na twardo (8 minut od momentu zagotowania wody), zalej zimną wodą na 2 minuty i obierz ze skorupek.',
      'Przełóż jajka i odważony twaróg do miski. Rozgnieć całość dokładnie widelcem (ok. 1 minuta), aż nie będzie dużych kawałków białka ani grudek sera.',
      'Dodaj odważony jogurt naturalny, majonez lekki, drobno posiekany szczypiorek, 1,5 g soli oraz 0,5 g czarnego pieprzu. Wymieszaj na kremową, jednolitą pastę.',
      'Umyj paprykę, usuń gniazdo nasienne i pokrój ją w paski. Posmaruj przygotowaną pastą odważone kromki chleba żytniego i podawaj z chrupiącą papryką.'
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
      'Pierś z kurczaka pokrój w drobną kostkę (ok. 1,5 cm), przełóż do miski i wymieszaj z 3 g przyprawy gyros, 1 g soli i ewentualnie 2–3 g wody (żeby przyprawa się przykleiła). Jeśli masz gotowego kurczaka z obiadu, po prostu odważ go i pokrój.',
      'Upiecz kurczaka w air fryerze w 190°C przez 10–11 minut (potrząsając koszem w połowie) lub usmaż na suchej, nieprzywierającej patelni przez 6–7 minut.',
      'W tym czasie poszatkuj kapustę pekińską w paski, pokrój ogórka w kostkę ok. 1 cm i odsącz kukurydzę na sitku. Wrzuć warzywa do dużej miski.',
      'W kubeczku wymieszaj odważony jogurt naturalny, majonez lekki i ketchup z 1 g czosnku granulowanego i 0,5 g soli, tworząc sos tysiąca wysp / gyros.',
      'Do warzyw dodaj ciepłego lub przestudzonego kurczaka, polej sosem, wymieszaj (albo ułóż warstwowo) i zjedz z odważoną chrupiącą bułką.'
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
      'Odsącz czerwoną fasolę oraz kukurydzę na sitku i odważ potrzebne porcje. Szynkę pokrój w paski, a sałatę umyj, osusz i porwij na mniejsze kawałki.',
      'Rozłóż placek tortilli na płasko. Na środku rozprowadź odważony ketchup, a następnie ułóż warstwowo szynkę, czerwoną fasolę, kukurydzę i ser żółty. Oprósz 1 g słodkiej lub wędzonej papryki oraz 0,5 g soli.',
      'Złóż najpierw dwa przeciwległe boki tortilli do środka (na ok. 3 cm), a potem ciasno zwiń całość w szczelne burrito.',
      'Podgrzej burrito w air fryerze (180°C przez 4–5 minut — tortilla będzie chrupiąca) albo na suchej patelni (po 2 min z każdej strony) lub w mikrofali (60 sekund, 700 W), aż ser w środku się rozpuści.',
      'Świeżą sałatę zjedz obok jako chrupiący dodatek (albo wsuń do środka tuż przed jedzeniem, żeby nie zwiędła od ciepła).'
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
      'Odważ twaróg do miski i dodaj odważony jogurt naturalny oraz erytrytol (opcjonalnie 1 g cynamonu lub 2–3 krople aromatu waniliowego).',
      'Rozgniataj dokładnie widelcem (lub zblenduj przez 20 sekund), aż masa będzie gładka i kremowa. Jeśli twaróg jest bardzo suchy, dolej 15–20 ml wody lub mleka.',
      'Obierz banana, pokrój go w plasterki (ok. 0,5 cm) i ułóż na wierzchu kremu twarogowego.',
      'Polej całość odważonym masłem orzechowym i jedz na przemian z chrupiącymi waflami ryżowymi (możesz też pokruszyć wafle bezpośrednio do miski).'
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
      'Zdejmij osłonki z parówek i przekrój każdą wzdłuż na pół. Świeżego ogórka umyj i pokrój w plastry.',
      'Rozgrzej patelnię na średnim ogniu i rozpuść na niej odważone masło. Połóż parówki przekrojoną stroną do dołu i podsmażaj przez ok. 2 minuty, aż lekko się zarumienią.',
      'Przesuń parówki na jedną połowę patelni i zmniejsz ogień na mały. Na wolnej części wbij jajka (starając się nie uszkodzić żółtek), posyp 1 g soli i 0,5 g czarnego pieprzu.',
      'Przykryj patelnię pokrywką i smaż przez 3–4 minuty — białko ładnie się zetnie, a żółtko pozostanie płynne (jeśli wolisz ścięte żółtko, smaż 1,5 min dłużej).',
      'Przełóż jajka i parówki na talerz, podawaj z odważoną bułką, ketchupem oraz pokrojonym ogórkiem.'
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
      'Odważ mrożone owoce do małej miseczki i podgrzej je w mikrofali przez 40–50 sekund (moc 700 W), aż lekko zmiękną i puszczą sok (możesz też rozmrozić je wcześniej w lodówce).',
      'W większej misce wymieszaj dokładnie odważony skyr naturalny z odżywką białkową WPC oraz erytrytolem — mieszaj ok. 30 sekund, aż uzyskasz gładki, gęsty krem.',
      'Wsyp do kremu odważone płatki owsiane (błyskawiczne lub górskie) i dokładnie wymieszaj (jeśli lubisz bardziej miękkie płatki, odstaw miskę na 5–10 minut).',
      'Na wierzch wyłóż ciepłe owoce wraz z sokiem i posyp całość odważonymi, lekko posiekanymi orzeszkami ziemnymi.'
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
    steps: [
      'Odważ skyr naturalny do miski, dosyp odważony erytrytol (opcjonalnie 0,5 g cynamonu) i dokładnie wymieszaj łyżką.',
      'Obierz banana, odważ potrzebną porcję i pokrój w plasterki (ok. 0,5 cm).',
      'Ułóż banana na skyrze, a tuż przed jedzeniem pokrusz na wierzch odważone herbatniki, żeby pozostały chrupiące.'
    ]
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
    steps: [
      'Wlej odważone mleko do kielicha blendera (lub szejkera). Wsyp odważoną odżywkę białkową WPC.',
      'Obierz banana, odważ i połam na 3–4 kawałki, a następnie wrzuć do blendera razem z odważonym masłem orzechowym.',
      'Blenduj przez 25–30 sekund na gładki, kremowy koktajl. Jeśli używasz szejkera bez blendera: wstrząśnij samo mleko z WPC przez 15 sekund, a banana i masło orzechowe zjedz obok.'
    ]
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
    steps: [
      'Umyj jabłko, wytnij gniazdo nasienne i pokrój w cienkie półplasterki lub ósemki.',
      'Odważ wafle ryżowe i równomiernie posmaruj je odważonym masłem orzechowym (możesz oprószyć 0,5 g cynamonu).',
      'Przełóż odważony skyr do miseczki (opcjonalnie dosłodź 5 g erytrytolu) i zjedz wszystko razem jako chrupiącą przekąskę.'
    ]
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
    steps: [
      'Umyj świeżego ogórka i pokrój go w długie, cienkie słupki (łatwo się wtedy zwija).',
      'Rozłóż placek tortilli na płasko, posmaruj równą warstwą odważonego ketchupu (zostaw ok. 2 cm wolnego brzegu).',
      'Ułóż plastry szynki, ser żółty oraz słupki ogórka wzdłuż dolnej części placka, złóż boki do środka i ciasno zwiń w rulon. Przekrój na pół.'
    ]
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
    steps: [
      'Odważ twaróg do miski, dodaj odważony jogurt naturalny i dokładnie rozgnieć widelcem na jednolitą pastę.',
      'Posiekaj drobno szczypiorek, dodaj do twarogu razem z 1 g soli oraz 0,5 g czarnego pieprzu i wymieszaj.',
      'Umyj i pokrój ogórka w plasterki. Nakładaj pastę na odważone wafle ryżowe tuż przed zjedzeniem, zagryzając ogórkiem.'
    ]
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
    steps: [
      'Odważ skyr naturalny do miski, wsyp odżywkę białkową WPC oraz erytrytol i mieszaj dokładnie przez ok. 30 sekund do uzyskania gładkiego kremu bez grudek.',
      'Umyj jabłko, usuń gniazdo nasienne i pokrój w drobną kostkę ok. 1 cm.',
      'Wsyp jabłko do miski ze skyrem i posyp z wierzchu odważonymi orzeszkami ziemnymi.'
    ]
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
    steps: [
      'Odważ 1 standardowy wafelek (ok. 36 g — Princessa, Grześki lub odpowiednik z dyskontu) zgodnie z tabelą składników.',
      'Zjedz spokojnie po kolacji lub do herbaty — kalorie są już wliczone w dzienny bilans dzięki mniejszej kolacji.'
    ]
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
    steps: [
      'Odważ 1 batonik czekoladowy (ok. 45 g, np. Pawełek lub inny klasyczny batonik) zgodnie z tabelą składników.',
      'Zjedz spokojnie jako wieczorną niespodziankę — całość jest wliczona w bilans dnia.'
    ]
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
    steps: [
      'Odważ na wadze ok. 50 g ptasiego mleczka (zwykle 4 pełne kostki) i przełóż na mały talerzyk, a resztę pudełka od razu schowaj do szafki.',
      'Zjedz spokojnie po kolacji — porcja jest dokładnie wliczona w dzienny bilans.'
    ]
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
    steps: [
      'Odważ na wadze 55 g żelków owocowych do małej miseczki, a resztę paczki od razu zamknij i odłóż.',
      'Praktycznie zero tłuszczu — idealna słodka przekąska wliczona w wieczorne makro.'
    ]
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
    steps: [
      'Odważ ok. 52 g krówek mlecznych (zazwyczaj 4 sztuki) na talerzyk i schowaj resztę opakowania.',
      'Zjedz spokojnie do herbaty lub kawy zbożowej — porcja mieści się w dziennym bilansie.'
    ]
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
    steps: [
      'Odważ 50 g herbatników lub biszkoptów (ok. 7–8 sztuk) na talerzyk i odłóż resztę paczki.',
      'Podawaj do ciepłej herbaty lub kawy jako zaplanowaną wieczorną niespodziankę.'
    ]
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
    steps: [
      'Odłam i odważ 35 g ulubionej czekolady mlecznej lub gorzkiej (zwykle 5–6 kostek) i schowaj resztę tabliczki.',
      'Zjedz powoli po kolacji — dokładnie wliczone w dzienny bilans.'
    ]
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
    steps: [
      'Odważ porcję 90 g lodów w kubeczku lub weź 1 klasycznego loda na patyku o podobnej gramaturze (sprawdź masę na opakowaniu).',
      'Zjedz jako zaplanowaną wieczorną niespodziankę — całość jest uwzględniona w bilansie dnia.'
    ]
  }
];

export const SEED_SHOPPING_TEMPLATES: ShoppingTemplate[] = [
  {
    id: 'tpl_kurczak_patelnia',
    name: 'Kurczak + Tosty + Skyr',
    description: 'Najprostszy zestaw z air fryera i patelni — schodzą całe paczki warzyw, szynki i skyru.',
    days: 3,
    meals: [
      { slotId: 'breakfast', recipeId: 'r_v2_s01', days: 3, servings: 1 },
      { slotId: 'lunch', recipeId: 'r_v2_o01', days: 3, servings: 1 },
      { slotId: 'dinner', recipeId: 'r_v2_k09', days: 3, servings: 1 }
    ]
  },
  {
    id: 'tpl_tortille_meksyk',
    name: 'Meksyk + Tortille zero-waste',
    description: 'Wspólna puszka kukurydzy, fasoli, paczka tortilli i szynka — zero resztek po 3 dniach.',
    days: 3,
    meals: [
      { slotId: 'breakfast', recipeId: 'r_v2_s03', days: 3, servings: 1 },
      { slotId: 'lunch', recipeId: 'r_v2_o04', days: 3, servings: 1 },
      { slotId: 'dinner', recipeId: 'r_v2_k06', days: 3, servings: 1 }
    ]
  },
  {
    id: 'tpl_makaron_pieczarki',
    name: 'Makaron + Jajecznica + Twaróg',
    description: 'Tacka pieczarek, jajka i chleb żytni rozłożone równo na śniadania, obiady i kolacje.',
    days: 3,
    meals: [
      { slotId: 'breakfast', recipeId: 'r_v2_s02', days: 3, servings: 1 },
      { slotId: 'lunch', recipeId: 'r_v2_o05', days: 3, servings: 1 },
      { slotId: 'dinner', recipeId: 'r_v2_k04', days: 3, servings: 1 }
    ]
  },
  {
    id: 'tpl_kebab_owsianka',
    name: 'Kebab + Owsianka + Gyros',
    description: 'Kurczak z air fryera i kapusta pekińska na obiad i kolację, rano szybka owsianka.',
    days: 3,
    meals: [
      { slotId: 'breakfast', recipeId: 'r_v2_s09', days: 3, servings: 1 },
      { slotId: 'lunch', recipeId: 'r_v2_o09', days: 3, servings: 1 },
      { slotId: 'dinner', recipeId: 'r_v2_k05', days: 3, servings: 1 }
    ]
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
      surpriseDaysOfWeek: [3, 6], // Środa i Sobota (2 dni w tygodniu)
      showLegacyPlannerShopping: false
    },
    products: SEED_PRODUCTS,
    recipes: SEED_RECIPES,
    entries: [],
    weights: [],
    shoppingCheckedKeys: {},
    customShoppingItems: [],
    shoppingTemplates: SEED_SHOPPING_TEMPLATES,
    fridgeItems: [],
    pantryItems: [],
    dailyTargets: {}
  };
}
