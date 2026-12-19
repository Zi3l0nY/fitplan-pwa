import {
  AppDatabase,
  MealSlotConfig,
  PlannedMealEntry,
  Product,
  Recipe,
  WeightEntry
} from '../types';
import { addDaysISO, toISODate } from '../utils/nutrition';

export const CURRENT_DB_VERSION = 2;

export const DEFAULT_MEAL_SLOTS: MealSlotConfig[] = [
  { id: 'breakfast', name: 'Śniadanie', defaultTime: '9:00', codePrefix: 'S', enabled: true },
  {
    id: 'second_breakfast',
    name: 'II Śniadanie',
    defaultTime: '11:30',
    codePrefix: 'D',
    enabled: false
  },
  { id: 'lunch', name: 'Obiad', defaultTime: '13:30', codePrefix: 'O', enabled: true },
  { id: 'snack', name: 'Podwieczorek', defaultTime: '17:00', codePrefix: 'P', enabled: true },
  { id: 'dinner', name: 'Kolacja', defaultTime: '20:00', codePrefix: 'K', enabled: true }
];

export const SEED_PRODUCTS: Product[] = [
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
    id: 'p_bacon',
    name: 'Boczek wędzony w plastrach',
    category: 'meat',
    kcalPer100g: 335,
    proteinPer100g: 14.5,
    fatPer100g: 30,
    carbsPer100g: 1,
    defaultUnitName: 'plaster',
    defaultUnitGrams: 20,
    sourceKind: 'ready'
  },
  {
    id: 'p_kaiser_roll',
    name: 'Bułka pszenna / grahamka',
    category: 'grains',
    kcalPer100g: 274,
    proteinPer100g: 8.8,
    fatPer100g: 2.2,
    carbsPer100g: 54,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 65,
    sourceKind: 'ready'
  },
  {
    id: 'p_tortilla',
    name: 'Tortilla pełnoziarnista (wrap)',
    category: 'grains',
    kcalPer100g: 298,
    proteinPer100g: 8.9,
    fatPer100g: 6.4,
    carbsPer100g: 49,
    defaultUnitName: 'placek',
    defaultUnitGrams: 62,
    sourceKind: 'ready'
  },
  {
    id: 'p_turkey_ham',
    name: 'Szynka z piersi indyka / kurczaka',
    category: 'meat',
    kcalPer100g: 104,
    proteinPer100g: 21.5,
    fatPer100g: 1.6,
    carbsPer100g: 1.2,
    defaultUnitName: 'plaster',
    defaultUnitGrams: 20,
    sourceKind: 'ready'
  },
  {
    id: 'p_mozzarella_light',
    name: 'Mozzarella light',
    category: 'dairy',
    kcalPer100g: 157,
    proteinPer100g: 19,
    fatPer100g: 8.5,
    carbsPer100g: 1,
    defaultUnitName: 'kulka',
    defaultUnitGrams: 125,
    sourceKind: 'ready'
  },
  {
    id: 'p_chicken_breast',
    name: 'Pierś z kurczaka (filet)',
    category: 'meat',
    kcalPer100g: 109,
    proteinPer100g: 23.2,
    fatPer100g: 1.5,
    carbsPer100g: 0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 200,
    sourceKind: 'homemade'
  },
  {
    id: 'p_pasta_durum',
    name: 'Makaron durum / pełnoziarnisty (suchy)',
    category: 'grains',
    kcalPer100g: 354,
    proteinPer100g: 13,
    fatPer100g: 1.8,
    carbsPer100g: 70,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 100,
    sourceKind: 'homemade'
  },
  {
    id: 'p_cream_cheese_light',
    name: 'Serek śmietankowy lekki / Philadelphia Light',
    category: 'dairy',
    kcalPer100g: 152,
    proteinPer100g: 8.2,
    fatPer100g: 11,
    carbsPer100g: 4.5,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 30,
    sourceKind: 'ready'
  },
  {
    id: 'p_cheddar',
    name: 'Ser Cheddar / Gouda tarty',
    category: 'dairy',
    kcalPer100g: 356,
    proteinPer100g: 25,
    fatPer100g: 28,
    carbsPer100g: 1.2,
    defaultUnitName: 'garść',
    defaultUnitGrams: 35,
    sourceKind: 'ready'
  },
  {
    id: 'p_olive_oil',
    name: 'Oliwa z oliwek',
    category: 'fats_spices',
    kcalPer100g: 884,
    proteinPer100g: 0,
    fatPer100g: 100,
    carbsPer100g: 0,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 5,
    sourceKind: 'homemade'
  },
  {
    id: 'p_butter',
    name: 'Masło ekstra 82%',
    category: 'dairy',
    kcalPer100g: 748,
    proteinPer100g: 0.7,
    fatPer100g: 82,
    carbsPer100g: 0.7,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 10,
    sourceKind: 'homemade'
  },
  {
    id: 'p_protein_pudding',
    name: 'Pudding proteinowy czekoladowy (High Protein)',
    brand: 'Pilos / Go Active / Ehrmann',
    category: 'sweets_snacks',
    kcalPer100g: 77,
    proteinPer100g: 10,
    fatPer100g: 1.5,
    carbsPer100g: 5.5,
    defaultUnitName: 'kubeczek',
    defaultUnitGrams: 200,
    sourceKind: 'ready'
  },
  {
    id: 'p_strawberries',
    name: 'Truskawki (świeże lub mrożone)',
    category: 'produce',
    kcalPer100g: 33,
    proteinPer100g: 0.7,
    fatPer100g: 0.3,
    carbsPer100g: 7.7,
    defaultUnitName: 'garść',
    defaultUnitGrams: 120,
    sourceKind: 'homemade'
  },
  {
    id: 'p_oats',
    name: 'Płatki owsiane górskie / chrupkie',
    category: 'grains',
    kcalPer100g: 372,
    proteinPer100g: 12.5,
    fatPer100g: 7,
    carbsPer100g: 60,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 15,
    sourceKind: 'homemade'
  },
  {
    id: 'p_peanut_butter',
    name: 'Masło orzechowe 100%',
    category: 'fats_spices',
    kcalPer100g: 596,
    proteinPer100g: 26,
    fatPer100g: 49,
    carbsPer100g: 13,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 15,
    sourceKind: 'ready'
  },
  {
    id: 'p_sausages_93',
    name: 'Parówki z szynki 93% mięsa',
    category: 'meat',
    kcalPer100g: 228,
    proteinPer100g: 15.5,
    fatPer100g: 18,
    carbsPer100g: 1.2,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 50,
    sourceKind: 'ready'
  },
  {
    id: 'p_hotdog_bun',
    name: 'Bułka do hot-dogów / burgerowa',
    category: 'grains',
    kcalPer100g: 282,
    proteinPer100g: 8.5,
    fatPer100g: 4.2,
    carbsPer100g: 52,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 62,
    sourceKind: 'ready'
  },
  {
    id: 'p_ketchup_mustard',
    name: 'Sos lekki / Ketchup + musztarda',
    category: 'fats_spices',
    kcalPer100g: 105,
    proteinPer100g: 2.2,
    fatPer100g: 1.8,
    carbsPer100g: 19,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 30,
    sourceKind: 'ready'
  },
  {
    id: 'p_tomato',
    name: 'Pomidor',
    category: 'produce',
    kcalPer100g: 19,
    proteinPer100g: 0.9,
    fatPer100g: 0.2,
    carbsPer100g: 3.9,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 140,
    sourceKind: 'homemade'
  },
  {
    id: 'p_cucumber',
    name: 'Ogórek świeży / kiszony',
    category: 'produce',
    kcalPer100g: 15,
    proteinPer100g: 0.7,
    fatPer100g: 0.1,
    carbsPer100g: 3.2,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 100,
    sourceKind: 'homemade'
  },
  {
    id: 'p_bell_pepper',
    name: 'Papryka czerwona',
    category: 'produce',
    kcalPer100g: 31,
    proteinPer100g: 1,
    fatPer100g: 0.3,
    carbsPer100g: 6,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 160,
    sourceKind: 'homemade'
  },
  {
    id: 'p_salad_mix',
    name: 'Mix sałat / rukola',
    category: 'produce',
    kcalPer100g: 20,
    proteinPer100g: 1.5,
    fatPer100g: 0.3,
    carbsPer100g: 2.8,
    defaultUnitName: 'garść',
    defaultUnitGrams: 50,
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
    sourceKind: 'homemade'
  },
  {
    id: 'p_skyr',
    name: 'Skyr naturalny',
    brand: 'Piątnica / Pilos',
    category: 'dairy',
    kcalPer100g: 64,
    proteinPer100g: 12,
    fatPer100g: 0.2,
    carbsPer100g: 4.1,
    defaultUnitName: 'kubeczek',
    defaultUnitGrams: 150,
    sourceKind: 'ready'
  },
  {
    id: 'p_cottage_cheese',
    name: 'Serek wiejski lekki 3%',
    brand: 'Piątnica',
    category: 'dairy',
    kcalPer100g: 81,
    proteinPer100g: 11,
    fatPer100g: 3,
    carbsPer100g: 2.4,
    defaultUnitName: 'opakowanie',
    defaultUnitGrams: 200,
    sourceKind: 'ready'
  },
  {
    id: 'p_twarog_chudy',
    name: 'Twaróg chudy / półtłusty',
    category: 'dairy',
    kcalPer100g: 98,
    proteinPer100g: 19.5,
    fatPer100g: 1.5,
    carbsPer100g: 3.5,
    defaultUnitName: 'kostka',
    defaultUnitGrams: 250,
    sourceKind: 'ready'
  },
  {
    id: 'p_whey_wpc',
    name: 'Odżywka białkowa WPC',
    category: 'sweets_snacks',
    kcalPer100g: 388,
    proteinPer100g: 78,
    fatPer100g: 5.8,
    carbsPer100g: 6.2,
    defaultUnitName: 'miarka',
    defaultUnitGrams: 30,
    sourceKind: 'ready'
  },
  {
    id: 'p_flour',
    name: 'Mąka pszenna / orkiszowa',
    category: 'grains',
    kcalPer100g: 342,
    proteinPer100g: 10.5,
    fatPer100g: 1.2,
    carbsPer100g: 71,
    defaultUnitName: 'łyżka',
    defaultUnitGrams: 20,
    sourceKind: 'homemade'
  },
  {
    id: 'p_honey',
    name: 'Miód pszczeli',
    category: 'fats_spices',
    kcalPer100g: 324,
    proteinPer100g: 0.3,
    fatPer100g: 0,
    carbsPer100g: 80,
    defaultUnitName: 'łyżeczka',
    defaultUnitGrams: 12,
    sourceKind: 'homemade'
  },
  {
    id: 'p_sundried_tomato',
    name: 'Suszone pomidory (odsączone)',
    category: 'fats_spices',
    kcalPer100g: 195,
    proteinPer100g: 4.5,
    fatPer100g: 11,
    carbsPer100g: 18,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 40,
    sourceKind: 'ready'
  },
  {
    id: 'p_rice',
    name: 'Ryż basmati / jaśminowy (suchy)',
    category: 'grains',
    kcalPer100g: 351,
    proteinPer100g: 7.8,
    fatPer100g: 0.8,
    carbsPer100g: 78,
    defaultUnitName: 'woreczek',
    defaultUnitGrams: 100,
    sourceKind: 'homemade'
  },
  {
    id: 'p_beef_lean',
    name: 'Wołowina mielona (chuda <10% tł.)',
    category: 'meat',
    kcalPer100g: 172,
    proteinPer100g: 20.5,
    fatPer100g: 10,
    carbsPer100g: 0,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 200,
    sourceKind: 'homemade'
  },
  {
    id: 'p_tomato_passata',
    name: 'Passata pomidorowa / pomidory krojone',
    category: 'produce',
    kcalPer100g: 28,
    proteinPer100g: 1.3,
    fatPer100g: 0.2,
    carbsPer100g: 5.1,
    defaultUnitName: 'szklanka',
    defaultUnitGrams: 200,
    sourceKind: 'ready'
  },
  {
    id: 'p_banana',
    name: 'Banan',
    category: 'produce',
    kcalPer100g: 89,
    proteinPer100g: 1.1,
    fatPer100g: 0.3,
    carbsPer100g: 22.8,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 120,
    sourceKind: 'homemade'
  },
  {
    id: 'p_blueberries',
    name: 'Borówki amerykańskie',
    category: 'produce',
    kcalPer100g: 57,
    proteinPer100g: 0.7,
    fatPer100g: 0.3,
    carbsPer100g: 14.5,
    defaultUnitName: 'garść',
    defaultUnitGrams: 80,
    sourceKind: 'homemade'
  },
  {
    id: 'p_milk_15',
    name: 'Mleko 1,5% / napój proteinowy',
    category: 'dairy',
    kcalPer100g: 47,
    proteinPer100g: 3.4,
    fatPer100g: 1.5,
    carbsPer100g: 4.9,
    defaultUnitName: 'szklanka',
    defaultUnitGrams: 250,
    sourceKind: 'ready'
  },
  {
    id: 'p_rye_bread',
    name: 'Chleb żytni razowy / tostowy pełnoziarnisty',
    category: 'grains',
    kcalPer100g: 224,
    proteinPer100g: 6.4,
    fatPer100g: 1.7,
    carbsPer100g: 45,
    defaultUnitName: 'kromka',
    defaultUnitGrams: 40,
    sourceKind: 'ready'
  },
  {
    id: 'p_smoked_salmon',
    name: 'Łosoś wędzony na zimno',
    category: 'meat',
    kcalPer100g: 178,
    proteinPer100g: 21,
    fatPer100g: 10.2,
    carbsPer100g: 0,
    defaultUnitName: 'opakowanie',
    defaultUnitGrams: 100,
    sourceKind: 'ready'
  },
  {
    id: 'p_potatoes',
    name: 'Ziemniaki',
    category: 'produce',
    kcalPer100g: 77,
    proteinPer100g: 2,
    fatPer100g: 0.1,
    carbsPer100g: 17,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 300,
    sourceKind: 'homemade'
  },
  // Produkty do modułu "Niespodzianek" (batony, lody, słodkości)
  {
    id: 'p_kinder_bueno',
    name: 'Baton Kinder Bueno (opakowanie 2 szt.)',
    brand: 'Ferrero',
    category: 'sweets_snacks',
    kcalPer100g: 572,
    proteinPer100g: 8.6,
    fatPer100g: 37.3,
    carbsPer100g: 49.5,
    defaultUnitName: 'opakowanie',
    defaultUnitGrams: 43,
    sourceKind: 'ready'
  },
  {
    id: 'p_magnum_icecream',
    name: 'Lody na patyku w czekoladzie z migdałami',
    brand: 'Magnum / Marletto',
    category: 'sweets_snacks',
    kcalPer100g: 325,
    proteinPer100g: 4.5,
    fatPer100g: 21,
    carbsPer100g: 29,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 82,
    sourceKind: 'ready'
  },
  {
    id: 'p_snickers',
    name: 'Baton Snickers / Mars',
    category: 'sweets_snacks',
    kcalPer100g: 484,
    proteinPer100g: 8.6,
    fatPer100g: 22.5,
    carbsPer100g: 60.5,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 50,
    sourceKind: 'ready'
  },
  {
    id: 'p_protein_icecream',
    name: 'Lody proteinowe Słony Karmel / Czekolada',
    brand: 'Lidl Gelatelli / Biedronka',
    category: 'sweets_snacks',
    kcalPer100g: 138,
    proteinPer100g: 8.4,
    fatPer100g: 4.2,
    carbsPer100g: 16.5,
    defaultUnitName: 'porcja',
    defaultUnitGrams: 160,
    sourceKind: 'ready'
  },
  {
    id: 'p_protein_bar',
    name: 'Baton proteinowy w czekoladzie',
    brand: 'Go Active / SFD',
    category: 'sweets_snacks',
    kcalPer100g: 392,
    proteinPer100g: 30,
    fatPer100g: 15,
    carbsPer100g: 34,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 50,
    sourceKind: 'ready'
  },
  {
    id: 'p_knoppers',
    name: 'Wafelek Knoppers / Prince Polo',
    category: 'sweets_snacks',
    kcalPer100g: 548,
    proteinPer100g: 8.8,
    fatPer100g: 33.2,
    carbsPer100g: 52.4,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 40,
    sourceKind: 'ready'
  },
  {
    id: 'p_cone_icecream',
    name: 'Lody śmietankowo-truskawkowe w rożku',
    category: 'sweets_snacks',
    kcalPer100g: 275,
    proteinPer100g: 3.8,
    fatPer100g: 13.5,
    carbsPer100g: 34,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 85,
    sourceKind: 'ready'
  },
  {
    id: 'p_sweet_bun',
    name: 'Drożdżówka z budyniem / Cynamonka',
    category: 'sweets_snacks',
    kcalPer100g: 325,
    proteinPer100g: 6.5,
    fatPer100g: 10.5,
    carbsPer100g: 51,
    defaultUnitName: 'szt.',
    defaultUnitGrams: 90,
    sourceKind: 'ready'
  }
];

export const SEED_RECIPES: Recipe[] = [
  // ==================== ŚNIADANIA (S01 - S10) ====================
  {
    id: 'r_s01',
    code: 'S01',
    name: 'Tortilla z jajkiem, szynką i mozzarellą',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 9,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 62, unitLabel: '1 placek' },
      { productId: 'p_egg', grams: 140, unitLabel: '2,5 szt.' },
      { productId: 'p_turkey_ham', grams: 65, unitLabel: '3 plastry' },
      { productId: 'p_mozzarella_light', grams: 90, unitLabel: '3/4 kulki' },
      { productId: 'p_tomato', grams: 80, unitLabel: '1/2 szt.' }
    ],
    steps: [
      'Rozbełtaj jajka ze szczyptą soli i pieprzu, wylej na rozgrzaną patelnię.',
      'Gdy jajka lekko się zetną, połóż na wierzch placek tortilli, dociśnij i po minucie obróć.',
      'Ułóż plastry szynki z indyka oraz porwaną mozzarellę light, złóż na pół i podpiecz aż ser się rozpuści.',
      'Podawaj z pokrojonym pomidorem.'
    ]
  },
  {
    id: 'r_s02',
    code: 'S02',
    name: 'Bułki z mozzarellą, szynką i pomidorem',
    mealTypes: ['breakfast', 'second_breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_kaiser_roll', grams: 120, unitLabel: '2 bułki' },
      { productId: 'p_mozzarella_light', grams: 95, unitLabel: '3/4 kulki' },
      { productId: 'p_turkey_ham', grams: 65, unitLabel: '3 plastry' },
      { productId: 'p_tomato', grams: 140, unitLabel: '1 szt.' },
      { productId: 'p_cream_cheese_light', grams: 25, unitLabel: '1 łyżka' }
    ],
    steps: [
      'Przekrój bułki na pół i posmaruj cienko serkiem śmietankowym light.',
      'Ułóż szynkę z indyka, plastry mozzarelli oraz świeżego pomidora.',
      'Oprósz świeżo mielonym pieprzem i bazylią.'
    ]
  },
  {
    id: 'r_s03',
    code: 'S03',
    name: 'Jajka sadzone z boczkiem',
    mealTypes: ['breakfast'],
    group: 'jajeczne',
    prepMinutes: 8,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 168, unitLabel: '3 szt.' },
      { productId: 'p_bacon', grams: 48, unitLabel: '2,5 plastra' },
      { productId: 'p_kaiser_roll', grams: 65, unitLabel: '1 bułka' },
      { productId: 'p_tomato', grams: 100, unitLabel: 'kilka plastrów' }
    ],
    steps: [
      'Na suchej patelni wytop na chrupko plastry boczku wędzonego i przełóż na talerz.',
      'Na tej samej patelni usmaż 3 jajka sadzone do ulubionego stopnia ścięcia żółtka.',
      'Podawaj ze świeżą chrupiącą bułką i pomidorem.'
    ]
  },
  {
    id: 'r_s04',
    code: 'S04',
    name: 'Owsianka proteinowa z bananem i masłem orzechowym',
    mealTypes: ['breakfast', 'second_breakfast'],
    group: 'slodkie',
    prepMinutes: 5,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1517673400267-0251440c45dc?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_oats', grams: 70, unitLabel: '7 łyżek' },
      { productId: 'p_milk_15', grams: 220, unitLabel: 'niecała szklanka' },
      { productId: 'p_whey_wpc', grams: 30, unitLabel: '1 miarka' },
      { productId: 'p_banana', grams: 120, unitLabel: '1 szt.' },
      { productId: 'p_peanut_butter', grams: 15, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Zagotuj płatki owsiane na mleku przez 3 minuty, aż zgęstnieją.',
      'Zdejmij z ognia i dokładnie wymieszaj z miarką odżywki białkowej.',
      'Na wierzch ułóż plasterki banana i dodaj łyżeczkę masła orzechowego.'
    ]
  },
  {
    id: 'r_s05',
    code: 'S05',
    name: 'Kanapki żytnie z wędzonym łososiem i serkiem',
    mealTypes: ['breakfast', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 4,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_rye_bread', grams: 120, unitLabel: '3 kromki' },
      { productId: 'p_smoked_salmon', grams: 100, unitLabel: '1 opakowanie' },
      { productId: 'p_cream_cheese_light', grams: 45, unitLabel: '1,5 łyżki' },
      { productId: 'p_cucumber', grams: 100, unitLabel: '1 szt.' }
    ],
    steps: [
      'Kromki chleba żytniego posmaruj serkiem śmietankowym light.',
      'Ułóż kawałki wędzonego łososia i plasterki świeżego ogórka.'
    ]
  },
  {
    id: 'r_s06',
    code: 'S06',
    name: 'Jajecznica królewska na maśle z szynką i bułką',
    mealTypes: ['breakfast'],
    group: 'jajeczne',
    prepMinutes: 7,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1525351326368-efbb5cb6814d?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 196, unitLabel: '3,5 szt.' },
      { productId: 'p_turkey_ham', grams: 60, unitLabel: '3 plastry' },
      { productId: 'p_butter', grams: 10, unitLabel: '1 łyżeczka' },
      { productId: 'p_kaiser_roll', grams: 65, unitLabel: '1 bułka' },
      { productId: 'p_tomato', grams: 120, unitLabel: '1 szt.' }
    ],
    steps: [
      'Rozpuść masło na patelni i podsmaż pokrojoną szynkę z indyka.',
      'Wbij jajka i mieszaj powoli na małym ogniu do kremowej konsystencji.',
      'Podawaj ze świeżą bułką i pomidorem.'
    ]
  },
  {
    id: 'r_s07',
    code: 'S07',
    name: 'Omlet szarlotkowy z jabłkiem, cynamonem i skyrem',
    mealTypes: ['breakfast', 'snack'],
    group: 'slodkie',
    prepMinutes: 11,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1506084868230-bb9d95c24759?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 168, unitLabel: '3 szt.' },
      { productId: 'p_oats', grams: 45, unitLabel: '3 łyżki' },
      { productId: 'p_apple', grams: 150, unitLabel: '1 szt.' },
      { productId: 'p_skyr', grams: 100, unitLabel: '2/3 kubeczka' },
      { productId: 'p_honey', grams: 12, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Zblenduj lub wymieszaj jajka z płatkami owsianymi i cynamonem, wylej na patelnię pod przykryciem.',
      'Posmaruj gotowy omlet skyrem, ułóż pokrojone jabłko i polej miodem.'
    ]
  },
  {
    id: 'r_s08',
    code: 'S08',
    name: 'Tosty francuskie proteinowe z truskawkami',
    mealTypes: ['breakfast', 'second_breakfast'],
    group: 'slodkie',
    prepMinutes: 9,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_rye_bread', grams: 120, unitLabel: '3 kromki' },
      { productId: 'p_egg', grams: 112, unitLabel: '2 szt.' },
      { productId: 'p_milk_15', grams: 80, unitLabel: '1/3 szklanki' },
      { productId: 'p_skyr', grams: 120, unitLabel: 'do podania' },
      { productId: 'p_strawberries', grams: 120, unitLabel: 'garść' },
      { productId: 'p_honey', grams: 12, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Roztrzep jajka z mlekiem i cynamonem, namocz kromki pieczywa i usmaż na złoto.',
      'Podawaj z kleksem skyru, truskawkami i miodem.'
    ]
  },
  {
    id: 'r_s09',
    code: 'S09',
    name: 'Szakszuka z jajkami w pomidorach i mozzarellą',
    mealTypes: ['breakfast', 'dinner'],
    group: 'jajeczne',
    prepMinutes: 13,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1590412200988-a436970781fa?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 168, unitLabel: '3 szt.' },
      { productId: 'p_tomato_passata', grams: 200, unitLabel: '1 szklanka' },
      { productId: 'p_mozzarella_light', grams: 65, unitLabel: '1/2 kulki' },
      { productId: 'p_kaiser_roll', grams: 65, unitLabel: '1 bułka' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Podgrzej passatę z czosnkiem i przyprawami na oliwie, zrób wgłębienia i wbij 3 jajka.',
      'Posyp mozzarellą, przykryj na 4 minuty aż białko się zetnie. Podawaj z bułką.'
    ]
  },
  {
    id: 'r_s10',
    code: 'S10',
    name: 'Ciepła bułka śniadaniowa z jajkiem, bekonem i cheddarem',
    mealTypes: ['breakfast'],
    group: 'kanapki_tortille',
    prepMinutes: 8,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1550507992-eb63ffee0847?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_hotdog_bun', grams: 90, unitLabel: '1 duża bułka' },
      { productId: 'p_egg', grams: 112, unitLabel: '2 szt.' },
      { productId: 'p_bacon', grams: 40, unitLabel: '2 plastry' },
      { productId: 'p_cheddar', grams: 25, unitLabel: 'plaster sera' },
      { productId: 'p_ketchup_mustard', grams: 20, unitLabel: 'sos' }
    ],
    steps: [
      'Podpiecz przekrojoną bułkę, wytop chrupiący boczek i usmaż jajka.',
      'Złóż kanapkę z gorącym jajkiem, serem cheddar, boczkiem i sosem.'
    ]
  },

  // ==================== OBIADY (O01 - O10) ====================
  {
    id: 'r_o01',
    code: 'O01',
    name: 'Makaron z kurczakiem w sosie serowym',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 20,
    reheatMinutes: 4,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 220, unitLabel: '1 duży filet' },
      { productId: 'p_pasta_durum', grams: 95, unitLabel: '1 porcja sucha' },
      { productId: 'p_cream_cheese_light', grams: 60, unitLabel: '2 łyżki' },
      { productId: 'p_cheddar', grams: 25, unitLabel: 'tarty ser' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' },
      { productId: 'p_bell_pepper', grams: 80, unitLabel: '1/2 szt.' }
    ],
    steps: [
      'Ugotuj makaron al dente w osolonej wodzie, zachowaj 1/3 szklanki wody z gotowania.',
      'Kurczaka pokrój w kostkę, dopraw papryką wędzoną, czosnkiem i solą, podsmaż na oliwie razem z papryką.',
      'Zmniejsz ogień, dodaj serek śmietankowy, tarty cheddar i odrobinę wody z makaronu — mieszaj do kremowego sosu.',
      'Wymieszaj z makaronem. Świetnie smakuje również po odgrzaniu przez 2–3 kolejne dni!'
    ]
  },
  {
    id: 'r_o02',
    code: 'O02',
    name: 'Kurczak słodko-ostry z ryżem jaśminowym',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 22,
    reheatMinutes: 4,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 230, unitLabel: '1 duży filet' },
      { productId: 'p_rice', grams: 100, unitLabel: '1 woreczek' },
      { productId: 'p_bell_pepper', grams: 150, unitLabel: '1 szt.' },
      { productId: 'p_olive_oil', grams: 8, unitLabel: '1,5 łyżeczki' },
      { productId: 'p_ketchup_mustard', grams: 35, unitLabel: 'sos sweet-chili' }
    ],
    steps: [
      'Ugotuj ryż zgodnie z instrukcją na opakowaniu.',
      'Pierś z kurczaka pokrój w kostkę i podsmaż na złoto z pokrojoną papryką.',
      'Dodaj sos i duś razem 2 minuty. Podawaj z ryżem lub zapakuj do pudełek na 3 dni.'
    ]
  },
  {
    id: 'r_o03',
    code: 'O03',
    name: 'Spaghetti bolognese z chudej wołowiny',
    mealTypes: ['lunch', 'dinner'],
    group: 'miesne',
    prepMinutes: 25,
    reheatMinutes: 4,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1598866594230-a7c12756260f?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_beef_lean', grams: 180, unitLabel: '1 porcja' },
      { productId: 'p_pasta_durum', grams: 95, unitLabel: '1 porcja' },
      { productId: 'p_tomato_passata', grams: 220, unitLabel: '1 szklanka' },
      { productId: 'p_cheddar', grams: 20, unitLabel: 'do posypania' }
    ],
    steps: [
      'Podsmaż mieloną wołowinę z czosnkiem, oregano i bazylią.',
      'Wlej passatę pomidorową i duś pod przykryciem ok. 12 minut.',
      'Wymieszaj z ugotowanym makaronem i posyp tartym serem.'
    ]
  },
  {
    id: 'r_o04',
    code: 'O04',
    name: 'Pieczone ziemniaczki z soczystym kurczakiem i skyrem',
    mealTypes: ['lunch'],
    group: 'miesne',
    prepMinutes: 30,
    reheatMinutes: 5,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 240, unitLabel: '1 duży filet' },
      { productId: 'p_potatoes', grams: 350, unitLabel: 'porcja łódeczek' },
      { productId: 'p_olive_oil', grams: 10, unitLabel: '2 łyżeczki' },
      { productId: 'p_skyr', grams: 100, unitLabel: 'sos czosnkowy' },
      { productId: 'p_cucumber', grams: 120, unitLabel: 'mizeria' }
    ],
    steps: [
      'Ziemniaki pokrój w łódeczki, wymieszaj z oliwą i rozmarynem, upiecz w AirFryerze lub piekarniku (200°C, 22 min).',
      'Kurczaka zamarynuj w przyprawie gyros i usmaż lub upiecz obok ziemniaków.',
      'Podawaj z sosem czosnkowym na bazie skyru i ogórkiem.'
    ]
  },
  {
    id: 'r_o05',
    code: 'O05',
    name: 'Kurczak Tikka Masala w sosie kremowym z ryżem',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 24,
    reheatMinutes: 4,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 220, unitLabel: '1 duży filet' },
      { productId: 'p_rice', grams: 95, unitLabel: '1 woreczek' },
      { productId: 'p_tomato_passata', grams: 180, unitLabel: 'sos' },
      { productId: 'p_cream_cheese_light', grams: 45, unitLabel: '1,5 łyżki' },
      { productId: 'p_olive_oil', grams: 6, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Podsmaż kurczaka w przyprawie curry / garam masala na oliwie.',
      'Dodaj passatę oraz serek śmietankowy, duś 8 minut do aksamitnego sosu i podawaj z ryżem.'
    ]
  },
  {
    id: 'r_o06',
    code: 'O06',
    name: 'Makaron z kurczakiem, suszonymi pomidorami i mozzarellą',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 18,
    reheatMinutes: 4,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 210, unitLabel: '1 filet' },
      { productId: 'p_pasta_durum', grams: 95, unitLabel: '1 porcja' },
      { productId: 'p_sundried_tomato', grams: 45, unitLabel: 'kilka sztuk' },
      { productId: 'p_mozzarella_light', grams: 75, unitLabel: 'pół kulki' },
      { productId: 'p_salad_mix', grams: 40, unitLabel: 'garść rukoli' }
    ],
    steps: [
      'Ugotuj makaron, a kurczaka podsmaż z pokrojonymi suszonymi pomidorami.',
      'Połącz z gorącym makaronem, mozzarellą i rukolą.'
    ]
  },
  {
    id: 'r_o07',
    code: 'O07',
    name: 'Domowy Burger Wołowy Fit z łódeczkami ziemniaków',
    mealTypes: ['lunch', 'dinner'],
    group: 'miesne',
    prepMinutes: 22,
    reheatMinutes: 5,
    defaultBatchDays: 2,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_beef_lean', grams: 170, unitLabel: '1 kotlet' },
      { productId: 'p_hotdog_bun', grams: 75, unitLabel: '1 bułka burgerowa' },
      { productId: 'p_cheddar', grams: 25, unitLabel: '1 plaster' },
      { productId: 'p_potatoes', grams: 220, unitLabel: 'frytki z piekarnika' },
      { productId: 'p_ketchup_mustard', grams: 30, unitLabel: 'sos burgerowy' },
      { productId: 'p_tomato', grams: 80, unitLabel: 'plastry' }
    ],
    steps: [
      'Upiecz ziemniaki pokrojone w frytki w AirFryerze/piekarniku.',
      'Uformuj i usmaż burgera z wołowiny, rozpuść na nim cheddar i złóż w podpieczonej bułce z warzywami i sosem.'
    ]
  },
  {
    id: 'r_o08',
    code: 'O08',
    name: 'Ryż smażony po azjatycku z kurczakiem i jajkiem',
    mealTypes: ['lunch'],
    group: 'makarony_ryz',
    prepMinutes: 19,
    reheatMinutes: 4,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 200, unitLabel: '1 filet' },
      { productId: 'p_rice', grams: 95, unitLabel: '1 woreczek' },
      { productId: 'p_egg', grams: 56, unitLabel: '1 szt.' },
      { productId: 'p_bell_pepper', grams: 120, unitLabel: 'warzywa' },
      { productId: 'p_olive_oil', grams: 6, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Podsmaż na dużym ogniu kurczaka z papryką, przesuń na bok i zetnij jajko.',
      'Wrzuć ugotowany ryż, dopraw sosem sojowym/czosnkiem i smaż 2 minuty.'
    ]
  },
  {
    id: 'r_o09',
    code: 'O09',
    name: 'Duży Wrap Gyros z kurczakiem i sosem czosnkowym',
    mealTypes: ['lunch', 'dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 16,
    reheatMinutes: 4,
    defaultBatchDays: 2,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 124, unitLabel: '2 placki' },
      { productId: 'p_chicken_breast', grams: 210, unitLabel: '1 filet' },
      { productId: 'p_skyr', grams: 90, unitLabel: 'sos czosnkowy' },
      { productId: 'p_tomato', grams: 100, unitLabel: 'warzywa' },
      { productId: 'p_cucumber', grams: 80, unitLabel: 'ogórek' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Usmaż paski kurczaka w przyprawie gyros.',
      'Posmaruj tortille sosem czosnkowym ze skyru, dodaj kurczaka i warzywa, zwiń i zgrilluj na suchej patelni.'
    ]
  },
  {
    id: 'r_o10',
    code: 'O10',
    name: 'Klopsiki wołowe w sosie pomidorowym z makaronem',
    mealTypes: ['lunch'],
    group: 'miesne',
    prepMinutes: 26,
    reheatMinutes: 4,
    defaultBatchDays: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1515516969-d4008cc6241a?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_beef_lean', grams: 185, unitLabel: 'porcja klopsików' },
      { productId: 'p_pasta_durum', grams: 95, unitLabel: '1 porcja' },
      { productId: 'p_tomato_passata', grams: 220, unitLabel: 'sos' },
      { productId: 'p_mozzarella_light', grams: 50, unitLabel: 'na wierzch' }
    ],
    steps: [
      'Uformuj małe klopsiki z przyprawionej wołowiny, obsmaż krótko i duś 12 minut w passacie.',
      'Podawaj z makaronem i roztopioną mozzarellą.'
    ]
  },

  // ==================== PODWIECZORKI (P01 - P09) ====================
  {
    id: 'r_p01',
    code: 'P01',
    name: 'Pudding proteinowy z truskawkami i płatkami',
    mealTypes: ['snack', 'second_breakfast'],
    group: 'slodkie',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_protein_pudding', grams: 200, unitLabel: '1 kubeczek' },
      { productId: 'p_strawberries', grams: 120, unitLabel: 'garść' },
      { productId: 'p_oats', grams: 50, unitLabel: '3,5 łyżki' },
      { productId: 'p_peanut_butter', grams: 11, unitLabel: 'niepełna łyżeczka' }
    ],
    steps: [
      'Przełóż czekoladowy pudding proteinowy do miseczki.',
      'Na wierzchu ułóż pokrojone truskawki, posyp płatkami i polej odrobiną masła orzechowego.'
    ]
  },
  {
    id: 'r_p02',
    code: 'P02',
    name: 'Skyr z borówkami, bananem i chrupiącymi płatkami',
    mealTypes: ['snack', 'second_breakfast'],
    group: 'slodkie',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_skyr', grams: 200, unitLabel: '1 duży skyr' },
      { productId: 'p_banana', grams: 110, unitLabel: '1 szt.' },
      { productId: 'p_blueberries', grams: 80, unitLabel: 'garść' },
      { productId: 'p_oats', grams: 40, unitLabel: '3 łyżki' }
    ],
    steps: [
      'Wymieszaj skyr z płatkami owsianymi w miseczce.',
      'Dodaj pokrojonego banana i borówki.'
    ]
  },
  {
    id: 'r_p03',
    code: 'P03',
    name: 'Szejk białkowo-bananowy z masłem orzechowym',
    mealTypes: ['snack', 'second_breakfast'],
    group: 'gotowce',
    prepMinutes: 2,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_milk_15', grams: 280, unitLabel: '1 szklanka' },
      { productId: 'p_whey_wpc', grams: 35, unitLabel: '1 kopiasta miarka' },
      { productId: 'p_banana', grams: 120, unitLabel: '1 szt.' },
      { productId: 'p_peanut_butter', grams: 15, unitLabel: '1 łyżeczka' }
    ],
    steps: ['Wrzuć wszystkie składniki do blendera i zmiksuj przez 25 sekund na gładki koktajl.']
  },
  {
    id: 'r_p04',
    code: 'P04',
    name: 'Serek wiejski na słodko z bananem, miodem i masłem orzechowym',
    mealTypes: ['snack', 'second_breakfast'],
    group: 'slodkie',
    prepMinutes: 3,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_cottage_cheese', grams: 200, unitLabel: '1 opakowanie' },
      { productId: 'p_banana', grams: 120, unitLabel: '1 szt.' },
      { productId: 'p_peanut_butter', grams: 15, unitLabel: '1 łyżeczka' },
      { productId: 'p_honey', grams: 12, unitLabel: '1 łyżeczka' }
    ],
    steps: ['Przełóż serek wiejski do miseczki, dodaj pokrojonego banana, miód i masło orzechowe.']
  },
  {
    id: 'r_p05',
    code: 'P05',
    name: 'Deser pucharkowy „Fit Tiramisu” ze skyrem i kawą',
    mealTypes: ['snack'],
    group: 'slodkie',
    prepMinutes: 5,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_skyr', grams: 200, unitLabel: 'krem' },
      { productId: 'p_oats', grams: 45, unitLabel: 'warstwa płatków' },
      { productId: 'p_honey', grams: 15, unitLabel: 'do osłodzenia' },
      { productId: 'p_banana', grams: 100, unitLabel: 'plasterki' }
    ],
    steps: [
      'Płatki skrop odrobiną zaparzonej kawy, ułóż warstwowo ze skyrem wymieszanym z miodem i bananem, oprósz kakao.'
    ]
  },
  {
    id: 'r_p06',
    code: 'P06',
    name: 'Pancakes proteinowe z truskawkami',
    mealTypes: ['snack', 'breakfast'],
    group: 'slodkie',
    prepMinutes: 12,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_flour', grams: 50, unitLabel: '2,5 łyżki' },
      { productId: 'p_whey_wpc', grams: 25, unitLabel: 'miarka białka' },
      { productId: 'p_egg', grams: 56, unitLabel: '1 szt.' },
      { productId: 'p_milk_15', grams: 70, unitLabel: 'do ciasta' },
      { productId: 'p_strawberries', grams: 120, unitLabel: 'na wierzch' }
    ],
    steps: [
      'Wymieszaj mąkę, odżywkę białkową, jajko i mleko na gęste ciasto.',
      'Smaż małe placuszki na suchej patelni i podawaj z truskawkami.'
    ]
  },
  {
    id: 'r_p07',
    code: 'P07',
    name: 'Koktajl truskawkowo-waniliowy High Protein',
    mealTypes: ['snack', 'second_breakfast'],
    group: 'gotowce',
    prepMinutes: 3,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_skyr', grams: 150, unitLabel: '1 kubeczek' },
      { productId: 'p_milk_15', grams: 200, unitLabel: 'mleko' },
      { productId: 'p_strawberries', grams: 160, unitLabel: 'duża garść' },
      { productId: 'p_oats', grams: 35, unitLabel: '2,5 łyżki' },
      { productId: 'p_honey', grams: 12, unitLabel: '1 łyżeczka' }
    ],
    steps: ['Zmiksuj wszystkie składniki w blenderze na gęsty shake owocowy.']
  },
  {
    id: 'r_p08',
    code: 'P08',
    name: 'Kremowy twarożek z borówkami i masłem orzechowym',
    mealTypes: ['snack', 'second_breakfast'],
    group: 'slodkie',
    prepMinutes: 4,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_twarog_chudy', grams: 150, unitLabel: 'porcja' },
      { productId: 'p_skyr', grams: 80, unitLabel: 'dla kremowości' },
      { productId: 'p_blueberries', grams: 100, unitLabel: 'garść' },
      { productId: 'p_peanut_butter', grams: 18, unitLabel: 'łyżeczka' },
      { productId: 'p_honey', grams: 12, unitLabel: 'łyżeczka' }
    ],
    steps: ['Rozgnieć twaróg ze skyrem i miodem, posyp borówkami i dodaj masło orzechowe.']
  },
  {
    id: 'r_p09',
    code: 'P09',
    name: 'Ryż na mleku z białkiem i cynamonowym jabłkiem',
    mealTypes: ['snack', 'second_breakfast'],
    group: 'slodkie',
    prepMinutes: 15,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1517673400267-0251440c45dc?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_rice', grams: 60, unitLabel: 'pół woreczka' },
      { productId: 'p_milk_15', grams: 200, unitLabel: 'mleko' },
      { productId: 'p_whey_wpc', grams: 25, unitLabel: 'miarka' },
      { productId: 'p_apple', grams: 150, unitLabel: '1 szt.' }
    ],
    steps: [
      'Ugotuj ryż na miękko w mleku, wymieszaj z odżywką białkową i podaj z podduszonym jabłkiem z cynamonem.'
    ]
  },

  // ==================== KOLACJE (K01 - K09) ====================
  {
    id: 'r_k01',
    code: 'K01',
    name: 'Domowe hot dogi',
    mealTypes: ['dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 8,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1619740455993-9e612b1af08a?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_hotdog_bun', grams: 124, unitLabel: '2 bułki' },
      { productId: 'p_sausages_93', grams: 110, unitLabel: '2 parówki z szynki' },
      { productId: 'p_cheddar', grams: 25, unitLabel: 'tarty ser' },
      { productId: 'p_cucumber', grams: 80, unitLabel: 'ogórek w plasterkach' },
      { productId: 'p_ketchup_mustard', grams: 30, unitLabel: 'ketchup i musztarda' }
    ],
    steps: [
      'Podgrzej parówki z szynki, a bułki natnij wzdłuż i podpiecz przez 3 minuty.',
      'Włóż ogórka, parówki i posyp serem, aby lekko się roztopił.',
      'Polej ketchupem i musztardą.'
    ]
  },
  {
    id: 'r_k02',
    code: 'K02',
    name: 'Quesadilla z kurczakiem, mozzarellą i papryką',
    mealTypes: ['dinner', 'lunch'],
    group: 'kanapki_tortille',
    prepMinutes: 12,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1618040996337-56904b7850b9?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 124, unitLabel: '2 placki' },
      { productId: 'p_turkey_ham', grams: 90, unitLabel: 'szynka lub kurczak' },
      { productId: 'p_mozzarella_light', grams: 100, unitLabel: 'starta mozzarella' },
      { productId: 'p_bell_pepper', grams: 80, unitLabel: '1/2 szt.' },
      { productId: 'p_ketchup_mustard', grams: 25, unitLabel: 'sos pomidorowy' }
    ],
    steps: [
      'Posmaruj placek tortilli sosem, ułóż szynkę/kurczaka, drobno pokrojoną paprykę i mozzarellę.',
      'Przykryj drugim plackiem i podpiecz na suchej patelni po 2–3 minuty z każdej strony.'
    ]
  },
  {
    id: 'r_k03',
    code: 'K03',
    name: 'Twarożek ze szczypiorkiem i pieczywem żytnim',
    mealTypes: ['dinner', 'breakfast'],
    group: 'salatki',
    prepMinutes: 5,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_twarog_chudy', grams: 200, unitLabel: 'porcja twarogu' },
      { productId: 'p_skyr', grams: 75, unitLabel: 'pół kubeczka' },
      { productId: 'p_rye_bread', grams: 120, unitLabel: '3 kromki' },
      { productId: 'p_tomato', grams: 140, unitLabel: '1 szt.' }
    ],
    steps: [
      'Rozgnieć twaróg widelcem ze skyrem, solą i pieprzem na kremową masę.',
      'Dodaj pokrojone warzywa i podawaj z pieczywem żytnim.'
    ]
  },
  {
    id: 'r_k04',
    code: 'K04',
    name: 'Sałatka Cezar z grillowanym kurczakiem i grzankami',
    mealTypes: ['dinner'],
    group: 'salatki',
    prepMinutes: 14,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1550304943-4f24f54ddde9?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_chicken_breast', grams: 180, unitLabel: '1 filet' },
      { productId: 'p_salad_mix', grams: 80, unitLabel: 'duża porcja' },
      { productId: 'p_kaiser_roll', grams: 65, unitLabel: 'grzanki z bułki' },
      { productId: 'p_cheddar', grams: 25, unitLabel: 'wiórki sera' },
      { productId: 'p_skyr', grams: 60, unitLabel: 'lekki sos cezar' },
      { productId: 'p_olive_oil', grams: 5, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Usmaż paski kurczaka i podpiecz pokrojoną w kostkę bułkę na grzanki.',
      'Wymieszaj sałatę z sosem na bazie skyru i musztardy, ułóż kurczaka, grzanki i ser.'
    ]
  },
  {
    id: 'r_k05',
    code: 'K05',
    name: 'Domowe zapiekanki z szynką, sosem i mozzarellą',
    mealTypes: ['dinner'],
    group: 'kanapki_tortille',
    prepMinutes: 10,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_kaiser_roll', grams: 130, unitLabel: '2 bułki / pół bagietki' },
      { productId: 'p_turkey_ham', grams: 80, unitLabel: '4 plastry' },
      { productId: 'p_mozzarella_light', grams: 100, unitLabel: 'starty ser' },
      { productId: 'p_ketchup_mustard', grams: 30, unitLabel: 'ketchup' },
      { productId: 'p_tomato', grams: 100, unitLabel: 'dodatek' }
    ],
    steps: [
      'Przekrój pieczywo, ułóż szynkę i mozzarellę, zapiecz 6 minut w 200°C (lub AirFryerze) i polej ketchupem.'
    ]
  },
  {
    id: 'r_k06',
    code: 'K06',
    name: 'Wrap z wędzonym łososiem, serkiem i rukolą',
    mealTypes: ['dinner', 'breakfast'],
    group: 'kanapki_tortille',
    prepMinutes: 5,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_tortilla', grams: 93, unitLabel: '1,5 placka' },
      { productId: 'p_smoked_salmon', grams: 100, unitLabel: '1 opakowanie' },
      { productId: 'p_cream_cheese_light', grams: 45, unitLabel: '1,5 łyżki' },
      { productId: 'p_salad_mix', grams: 40, unitLabel: 'rukola' },
      { productId: 'p_cucumber', grams: 80, unitLabel: 'słupki' }
    ],
    steps: ['Posmaruj tortillę serkiem, ułóż łososia, rukolę i ogórka, ciasno zwiń w rulon.']
  },
  {
    id: 'r_k07',
    code: 'K07',
    name: 'Chrupiące tosty z szynką z indyka i podwójnym cheddarem',
    mealTypes: ['dinner', 'breakfast'],
    group: 'kanapki_tortille',
    prepMinutes: 6,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_rye_bread', grams: 140, unitLabel: '4 kromki' },
      { productId: 'p_turkey_ham', grams: 80, unitLabel: '4 plastry' },
      { productId: 'p_cheddar', grams: 45, unitLabel: '2 plastry' },
      { productId: 'p_ketchup_mustard', grams: 25, unitLabel: 'ketchup' },
      { productId: 'p_tomato', grams: 120, unitLabel: 'obok' }
    ],
    steps: ['Złóż tosty z szynką i serem, zapiecz na chrupko w opiekaczu lub na patelni.']
  },
  {
    id: 'r_k08',
    code: 'K08',
    name: 'Sałatka Caprese Fit z szynką i grzankami żytnimi',
    mealTypes: ['dinner'],
    group: 'salatki',
    prepMinutes: 6,
    sourceKind: 'ready',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_mozzarella_light', grams: 125, unitLabel: '1 kulka' },
      { productId: 'p_turkey_ham', grams: 60, unitLabel: '3 plastry' },
      { productId: 'p_tomato', grams: 180, unitLabel: '1 duży' },
      { productId: 'p_rye_bread', grams: 100, unitLabel: '2,5 kromki' },
      { productId: 'p_olive_oil', grams: 6, unitLabel: '1 łyżeczka' }
    ],
    steps: [
      'Pokrój mozzarellę i pomidora, dodaj porwaną szynkę, skrop oliwą i podaj z grzankami.'
    ]
  },
  {
    id: 'r_k09',
    code: 'K09',
    name: 'Omlet wytrawny „Pizza” z szynką i ciągnącą mozzarellą',
    mealTypes: ['dinner', 'breakfast'],
    group: 'jajeczne',
    prepMinutes: 10,
    sourceKind: 'homemade',
    inPlanner: true,
    image:
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80',
    ingredients: [
      { productId: 'p_egg', grams: 168, unitLabel: '3 szt.' },
      { productId: 'p_flour', grams: 25, unitLabel: '1 kopiasta łyżka' },
      { productId: 'p_tomato_passata', grams: 60, unitLabel: 'sos pizza' },
      { productId: 'p_turkey_ham', grams: 60, unitLabel: '3 plastry' },
      { productId: 'p_mozzarella_light', grams: 80, unitLabel: 'ser' }
    ],
    steps: [
      'Usmaż spód z jajek wymieszanych z mąką i oregano, obróć na drugą stronę.',
      'Posmaruj passatą, ułóż szynkę i mozzarellę, przykryj na 2 minuty aż ser się roztopi.'
    ]
  },

  // ==================== NIESPODZIANKI (N01 - N08: 2x w tygodniu do mniejszej kolacji!) ====================
  {
    id: 'r_n01',
    code: 'N01',
    name: 'Baton Kinder Bueno (2 paluszki)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_kinder_bueno', grams: 43, unitLabel: '1 opakowanie' }],
    steps: ['Słodka niespodzianka wliczona w makro przy mniejszej kolacji!']
  },
  {
    id: 'r_n02',
    code: 'N02',
    name: 'Lody na patyku w czekoladzie z migdałami (Magnum)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_magnum_icecream', grams: 82, unitLabel: '1 lód na patyku' }],
    steps: ['Wyjmij z zamrażarki 2 minuty przed jedzeniem. Wliczone w bilans dnia!']
  },
  {
    id: 'r_n03',
    code: 'N03',
    name: 'Baton Snickers',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_snickers', grams: 50, unitLabel: '1 baton' }],
    steps: ['Klasyczny baton wliczony w plan dnia dzięki mniejszej porcji kolacji.']
  },
  {
    id: 'r_n04',
    code: 'N04',
    name: 'Lody proteinowe Słony Karmel (160 g)',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_protein_icecream', grams: 160, unitLabel: 'solidna porcja' }],
    steps: ['Duża porcja lodów z ekstra białkiem w ramach wieczornej niespodzianki.']
  },
  {
    id: 'r_n05',
    code: 'N05',
    name: 'Baton proteinowy w czekoladzie',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1622484212850-eb596d769edc?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_protein_bar', grams: 50, unitLabel: '1 baton' }],
    steps: ['Słodki baton z 15 g białka na deser po kolacji.']
  },
  {
    id: 'r_n06',
    code: 'N06',
    name: 'Wafelek Knoppers / Prince Polo',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_knoppers', grams: 40, unitLabel: '1 szt.' }],
    steps: ['Chrupiący wafelek do wieczornej herbaty lub kawy zbożowej.']
  },
  {
    id: 'r_n07',
    code: 'N07',
    name: 'Lody śmietankowo-truskawkowe w rożku',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_cone_icecream', grams: 85, unitLabel: '1 rożek' }],
    steps: ['Chrupiący rożek lodowy wliczony w wieczorny bilans kaloryczny.']
  },
  {
    id: 'r_n08',
    code: 'N08',
    name: 'Drożdżówka z budyniem / Cynamonka',
    mealTypes: ['dinner', 'snack'],
    group: 'niespodzianki',
    prepMinutes: 1,
    sourceKind: 'ready',
    inPlanner: true,
    isSurprise: true,
    image:
      'https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&w=400&q=80',
    ingredients: [{ productId: 'p_sweet_bun', grams: 90, unitLabel: '1 szt.' }],
    steps: ['Możesz lekko podgrzać przez 15 sekund w mikrofalówce lub piekarniku.']
  }
];

export function createInitialDatabase(): AppDatabase {
  const today = toISODate(new Date());
  const yesterday = addDaysISO(today, -1);
  const tomorrow = addDaysISO(today, 1);

  const batchLunchId = 'batch_seed_lunch';

  const entries: PlannedMealEntry[] = [
    // Yesterday (Day 1 of 3)
    {
      id: 'e_y1',
      date: yesterday,
      slotId: 'breakfast',
      time: '9:00',
      kind: 'recipe',
      recipeId: 'r_s01',
      servings: 1,
      eaten: true
    },
    {
      id: 'e_y2',
      date: yesterday,
      slotId: 'lunch',
      time: '13:30',
      kind: 'recipe',
      recipeId: 'r_o01',
      servings: 1,
      eaten: true,
      batchGroupId: batchLunchId,
      batchDayIndex: 1,
      batchTotalDays: 3
    },
    {
      id: 'e_y3',
      date: yesterday,
      slotId: 'snack',
      time: '17:00',
      kind: 'recipe',
      recipeId: 'r_p02',
      servings: 1,
      eaten: true
    },
    {
      id: 'e_y4',
      date: yesterday,
      slotId: 'dinner',
      time: '20:00',
      kind: 'recipe',
      recipeId: 'r_k02',
      servings: 1,
      eaten: true
    },

    // Today (Day 2 of 3)
    {
      id: 'e_t1',
      date: today,
      slotId: 'breakfast',
      time: '9:00',
      kind: 'recipe',
      recipeId: 'r_s03',
      servings: 1,
      eaten: true
    },
    {
      id: 'e_t2',
      date: today,
      slotId: 'lunch',
      time: '13:30',
      kind: 'recipe',
      recipeId: 'r_o01',
      servings: 1,
      eaten: true,
      batchGroupId: batchLunchId,
      batchDayIndex: 2,
      batchTotalDays: 3
    },
    {
      id: 'e_t3',
      date: today,
      slotId: 'snack',
      time: '17:00',
      kind: 'recipe',
      recipeId: 'r_p01',
      servings: 1,
      eaten: false
    },
    {
      id: 'e_t4',
      date: today,
      slotId: 'dinner',
      time: '20:00',
      kind: 'recipe',
      recipeId: 'r_k01',
      servings: 1,
      eaten: false
    },

    // Tomorrow (Day 3 of 3)
    {
      id: 'e_tm1',
      date: tomorrow,
      slotId: 'breakfast',
      time: '9:00',
      kind: 'recipe',
      recipeId: 'r_s02',
      servings: 1,
      eaten: false
    },
    {
      id: 'e_tm2',
      date: tomorrow,
      slotId: 'lunch',
      time: '13:30',
      kind: 'recipe',
      recipeId: 'r_o01',
      servings: 1,
      eaten: false,
      batchGroupId: batchLunchId,
      batchDayIndex: 3,
      batchTotalDays: 3
    },
    {
      id: 'e_tm3',
      date: tomorrow,
      slotId: 'snack',
      time: '17:00',
      kind: 'recipe',
      recipeId: 'r_p01',
      servings: 1,
      eaten: false
    },
    {
      id: 'e_tm4',
      date: tomorrow,
      slotId: 'dinner',
      time: '20:00',
      kind: 'recipe',
      recipeId: 'r_k03',
      servings: 1,
      eaten: false
    }
  ];

  const weights: WeightEntry[] = [
    { date: addDaysISO(today, -14), weightKg: 86.4, note: 'Start planu' },
    { date: addDaysISO(today, -11), weightKg: 86.1 },
    { date: addDaysISO(today, -8), weightKg: 85.8 },
    { date: addDaysISO(today, -5), weightKg: 85.5 },
    { date: addDaysISO(today, -2), weightKg: 85.2 },
    { date: today, weightKg: 84.9, note: 'Poranny pomiar' }
  ];

  return {
    version: CURRENT_DB_VERSION,
    settings: {
      appName: 'FitPlan',
      targetKcal: 2700,
      targetProtein: 180,
      targetFat: 80,
      targetCarbs: 311,
      goalWeightKg: 80,
      mealSlots: DEFAULT_MEAL_SLOTS,
      surpriseDaysOfWeek: [3, 6] // Środa i Sobota (2 dni w tygodniu)
    },
    products: SEED_PRODUCTS,
    recipes: SEED_RECIPES,
    entries,
    weights,
    shoppingCheckedKeys: {},
    customShoppingItems: []
  };
}
