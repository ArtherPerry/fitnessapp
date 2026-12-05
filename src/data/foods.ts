import type { L10n } from '../lib/types';
// `FoodCategory` is defined in `lib/foods.ts`, not here, even though it's this file's own field
// below — see that file's comment: a *value* import from here into a statically-imported module
// would defeat the dynamic-import lazy-loading this file exists to be lazy-loaded behind. A
// type-only import back the other way is erased at build time, so this isn't a real cycle.
import type { FoodCategory } from '../lib/foods';

export type Food = {
  id: string;
  category: FoodCategory;
  name: L10n;
  /** The unit a serving is counted in (bowl, piece, cup, …), for display next to the qty stepper. */
  serving: L10n;
  /** Weight of one serving, grams. */
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** A named reference (CONTENT §4) — for a mixed dish, the ingredient breakdown, not just a
   * database name. */
  source: string;
  /** Nutrients estimated (similar-dish stand-in, interpolated, or a home-recipe guess) rather than
   * read straight off a source — never silently invented; flagged here and in FOODS_REVIEW.md. */
  review?: true;
};

const USDA = 'USDA FoodData Central';
const THAI = 'Thai Food Composition Tables 2015 (Institute of Nutrition, Mahidol University)';
const ASEAN = 'ASEAN Food Composition Database';
const FAO = 'FAO/Myanmar Food Atlas (portion weights)';

export const FOODS: Food[] = [
  // Staples
  { id: 'white-rice-bowl', category: 'rice-curry', name: { en: 'Rice (white), bowl', my: 'ထမင်းဖြူ (ပုဂံ)' }, serving: { en: 'bowl', my: 'ပုဂံ' }, grams: 200, kcal: 260, protein: 5, carbs: 57, fat: 0, source: `${USDA}, cooked white rice, ${FAO} for the bowl weight` },
  { id: 'brown-rice-bowl', category: 'rice-curry', name: { en: 'Rice (brown), bowl', my: 'ထမင်းနီ (ပုဂံ)' }, serving: { en: 'bowl', my: 'ပုဂံ' }, grams: 195, kcal: 215, protein: 5, carbs: 45, fat: 2, source: `${USDA}, cooked brown rice` },
  { id: 'sticky-rice', category: 'rice-curry', name: { en: 'Sticky rice', my: 'ကောက်ညှင်းထမင်း' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 174, kcal: 290, protein: 6, carbs: 63, fat: 1, source: `${USDA}, glutinous rice, steamed` },
  { id: 'rice-porridge', category: 'rice-curry', name: { en: 'Rice porridge, plain', my: 'ဆန်ပြုတ်' }, serving: { en: 'bowl', my: 'ပုဂံ' }, grams: 250, kcal: 120, protein: 2, carbs: 26, fat: 0, source: `${USDA}, rice congee, plain` },
  { id: 'bread-white', category: 'basics', name: { en: 'White bread, slice', my: 'ပေါင်မုန့်ဖြူ (၁ ချပ်)' }, serving: { en: 'slice', my: 'ချပ်' }, grams: 28, kcal: 75, protein: 3, carbs: 14, fat: 1, source: USDA },
  { id: 'bread-brown', category: 'basics', name: { en: 'Whole wheat bread, slice', my: 'ပေါင်မုန့်အညို (၁ ချပ်)' }, serving: { en: 'slice', my: 'ချပ်' }, grams: 28, kcal: 70, protein: 4, carbs: 12, fat: 1, source: USDA },
  { id: 'rice-noodles', category: 'noodles', name: { en: 'Rice noodles, cooked', my: 'ဆန်ခေါက်ဆွဲ' }, serving: { en: 'bowl', my: 'ပုဂံ' }, grams: 180, kcal: 190, protein: 3, carbs: 42, fat: 0, source: USDA },
  { id: 'instant-noodles', category: 'noodles', name: { en: 'Instant noodles, cooked', my: 'ခေါက်ဆွဲအသင့်စား' }, serving: { en: 'pack', my: 'ထုပ်' }, grams: 85, kcal: 380, protein: 8, carbs: 51, fat: 15, source: `${USDA} + typical manufacturer average — varies by brand`, review: true },

  // Mixed Myanmar dishes (recipe = sum of ingredients)
  { id: 'mohinga', category: 'noodles', name: { en: 'Mohinga', my: 'မုန့်ဟင်းခါး' }, serving: { en: 'bowl', my: 'ပွဲ' }, grams: 400, kcal: 420, protein: 18, carbs: 55, fat: 14, source: `Recipe: rice noodles 150g (${USDA}) + fish/catfish flake broth 80g (${THAI}) + banana-stem/chickpea fritters 50g + onion oil 2 tsp`, review: true },
  { id: 'shan-noodles', category: 'noodles', name: { en: 'Shan noodles', my: 'ရှမ်းခေါက်ဆွဲ' }, serving: { en: 'bowl', my: 'ပွဲ' }, grams: 350, kcal: 380, protein: 15, carbs: 58, fat: 9, source: `Recipe: rice noodles 200g + pork/chicken mince 60g (${THAI}) + pickled mustard + peanut oil 1 tsp`, review: true },
  { id: 'ohn-no-khao-swe', category: 'noodles', name: { en: 'Coconut chicken noodles (Ohn-no khao swe)', my: 'အုန်းနို့ခေါက်ဆွဲ' }, serving: { en: 'bowl', my: 'ပွဲ' }, grams: 400, kcal: 520, protein: 22, carbs: 55, fat: 22, source: `Recipe: egg noodles 150g + chicken 100g + coconut milk 100ml (${USDA}) + chickpea-flour thickener`, review: true },
  { id: 'nan-gyi-thoke', category: 'noodles', name: { en: 'Nan gyi thoke', my: 'နန်းကြီးသုပ်' }, serving: { en: 'plate', my: 'ပွဲ' }, grams: 350, kcal: 450, protein: 18, carbs: 50, fat: 18, source: `Recipe: thick rice noodles 200g + chicken curry 80g + chickpea powder + half boiled egg`, review: true },
  { id: 'laphet-thoke', category: 'tea-shop', name: { en: 'Tea leaf salad', my: 'လက်ဖက်သုပ်' }, serving: { en: 'small plate', my: 'ပန်းကန်' }, grams: 150, kcal: 220, protein: 6, carbs: 14, fat: 16, source: `Recipe: fermented tea leaves 30g + fried bean/nut/sesame mix 50g (${ASEAN}) + cabbage/tomato 60g + oil 1 tbsp`, review: true },
  { id: 'danbauk', category: 'rice-curry', name: { en: 'Myanmar biryani (Danbauk)', my: 'ဒံပေါက်' }, serving: { en: 'plate', my: 'ပွဲ' }, grams: 350, kcal: 550, protein: 20, carbs: 70, fat: 20, source: `Recipe: basmati rice 200g (${USDA}) + chicken 100g + ghee/oil 1.5 tbsp`, review: true },
  { id: 'htamin-jaw', category: 'rice-curry', name: { en: 'Fried rice', my: 'ထမင်းကြော်' }, serving: { en: 'plate', my: 'ပွဲ' }, grams: 300, kcal: 480, protein: 12, carbs: 65, fat: 18, source: `Recipe: cooked rice 250g + 1 egg + oil 1.5 tbsp + vegetables`, review: true },
  { id: 'kat-kyi-kaw', category: 'noodles', name: { en: 'Fried flat rice noodles', my: 'ကတ်ကြေးကော်' }, serving: { en: 'plate', my: 'ပွဲ' }, grams: 300, kcal: 420, protein: 14, carbs: 50, fat: 16, source: `Recipe: flat rice noodles 200g + 1 egg + pork/chicken 60g + oil`, review: true },
  { id: 'chicken-curry', category: 'rice-curry', name: { en: 'Chicken curry', my: 'ကြက်သားဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 200, kcal: 320, protein: 24, carbs: 6, fat: 22, source: `${THAI}, home-style oil-based chicken curry`, review: true },
  { id: 'pork-curry', category: 'rice-curry', name: { en: 'Pork curry', my: 'ဝက်သားဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 200, kcal: 380, protein: 20, carbs: 6, fat: 30, source: `${THAI}, home-style pork curry`, review: true },
  { id: 'beef-curry', category: 'rice-curry', name: { en: 'Beef curry', my: 'အမဲသားဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 200, kcal: 350, protein: 26, carbs: 6, fat: 25, source: `${THAI}, home-style beef curry`, review: true },
  { id: 'fish-curry', category: 'rice-curry', name: { en: 'Fish curry', my: 'ငါးဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 200, kcal: 260, protein: 24, carbs: 5, fat: 15, source: `${THAI}, home-style fish curry`, review: true },
  { id: 'prawn-curry', category: 'rice-curry', name: { en: 'Prawn curry', my: 'ပုစွန်ဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 180, kcal: 220, protein: 20, carbs: 5, fat: 13, source: `${THAI}, home-style prawn curry`, review: true },
  { id: 'egg-curry', category: 'rice-curry', name: { en: 'Egg curry (2 eggs)', my: 'ဥဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 180, kcal: 280, protein: 14, carbs: 6, fat: 22, source: `${THAI}, home-style egg curry`, review: true },
  { id: 'tofu-curry', category: 'rice-curry', name: { en: 'Tofu curry', my: 'တိုဟူးဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 180, kcal: 220, protein: 12, carbs: 8, fat: 16, source: `${ASEAN}, tofu + home-style curry oil`, review: true },
  { id: 'nga-baung-doke', category: 'rice-curry', name: { en: 'Steamed fish parcel', my: 'ငါးပေါင်းထုပ်' }, serving: { en: 'piece', my: 'လုံး' }, grams: 150, kcal: 180, protein: 20, carbs: 4, fat: 9, source: `${THAI}, steamed fish in banana leaf`, review: true },
  { id: 'chin-yay-thoke', category: 'noodles', name: { en: 'Rainbow salad (Chin yay thoke)', my: 'ချဉ်ရည်သုပ်' }, serving: { en: 'plate', my: 'ပွဲ' }, grams: 250, kcal: 300, protein: 8, carbs: 40, fat: 12, source: `Recipe: rice vermicelli + mixed vegetables + tamarind sauce + fried-onion oil`, review: true },
  { id: 'mont-lin-ma-ya', category: 'snacks-sweets', name: { en: 'Mont lin ma ya (rice-coconut snack)', my: 'မုန့်လင်မယား' }, serving: { en: 'piece', my: 'လုံး' }, grams: 60, kcal: 150, protein: 2, carbs: 20, fat: 7, source: `${ASEAN}, rice-coconut snack`, review: true },
  { id: 'pe-hinga', category: 'rice-curry', name: { en: 'Bean soup (Pe hinga)', my: 'ပဲဟင်းခါး' }, serving: { en: 'bowl', my: 'ပွဲ' }, grams: 300, kcal: 220, protein: 10, carbs: 30, fat: 7, source: `${ASEAN}, lentil soup`, review: true },
  { id: 'kyar-zan-chat', category: 'rice-curry', name: { en: 'Crispy pork belly stir-fry', my: 'ကြက်သွန်နီကြော် ဝက်သားကြွပ်' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 180, kcal: 420, protein: 18, carbs: 5, fat: 36, source: `${THAI}, crispy fried pork belly`, review: true },

  // Protein basics
  { id: 'egg-boiled', category: 'basics', name: { en: 'Boiled egg', my: 'ကြက်ဥပြုတ်' }, serving: { en: 'egg', my: 'လုံး' }, grams: 50, kcal: 78, protein: 6, carbs: 1, fat: 5, source: USDA },
  { id: 'egg-fried', category: 'basics', name: { en: 'Fried egg', my: 'ကြက်ဥကြော်' }, serving: { en: 'egg', my: 'လုံး' }, grams: 50, kcal: 90, protein: 6, carbs: 0, fat: 7, source: USDA },
  { id: 'chicken-breast-grilled', category: 'basics', name: { en: 'Grilled chicken breast', my: 'ကြက်ရင်သားကင်' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 165, protein: 31, carbs: 0, fat: 4, source: USDA },
  { id: 'chicken-thigh', category: 'basics', name: { en: 'Chicken thigh, cooked', my: 'ကြက်ပေါင်သား' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 209, protein: 26, carbs: 0, fat: 11, source: USDA },
  { id: 'pork-lean', category: 'basics', name: { en: 'Pork, lean, cooked', my: 'ဝက်သား (အဆီနည်း)' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 200, protein: 27, carbs: 0, fat: 10, source: USDA },
  { id: 'beef-lean', category: 'basics', name: { en: 'Beef, lean, cooked', my: 'အမဲသား (အဆီနည်း)' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 205, protein: 28, carbs: 0, fat: 10, source: USDA },
  { id: 'fish-steamed', category: 'basics', name: { en: 'Steamed white fish', my: 'ငါးပြုတ်' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 110, protein: 23, carbs: 0, fat: 1, source: USDA },
  { id: 'prawns-boiled', category: 'basics', name: { en: 'Boiled prawns', my: 'ပုစွန်ပြုတ်' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 99, protein: 24, carbs: 0, fat: 0, source: USDA },
  { id: 'tofu-plain', category: 'basics', name: { en: 'Tofu, firm', my: 'တိုဟူး' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 76, protein: 8, carbs: 2, fat: 5, source: USDA },
  { id: 'pe-kyaw', category: 'tea-shop', name: { en: 'Fried split-pea fritters', my: 'ပဲကြော်' }, serving: { en: '3 pieces', my: '၃ လုံး' }, grams: 60, kcal: 180, protein: 6, carbs: 16, fat: 10, source: `${ASEAN}, fried legume fritter`, review: true },

  // Legumes
  { id: 'lentils-cooked', category: 'basics', name: { en: 'Lentils, cooked', my: 'ပဲနီပြုတ်' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 200, kcal: 230, protein: 18, carbs: 40, fat: 1, source: USDA },
  { id: 'chickpea-tofu', category: 'basics', name: { en: 'Shan tofu (chickpea tofu)', my: 'ရှမ်းတိုဟူး' }, serving: { en: '100 g', my: '၁၀၀ ဂရမ်' }, grams: 100, kcal: 90, protein: 4, carbs: 14, fat: 3, source: ASEAN, review: true },
  { id: 'mung-bean-boiled', category: 'basics', name: { en: 'Mung beans, boiled', my: 'ပဲတီစိမ်းပြုတ်' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 200, kcal: 210, protein: 14, carbs: 38, fat: 1, source: USDA },
  { id: 'pe-pyoke', category: 'basics', name: { en: 'Mashed yellow split peas', my: 'ပဲပြုတ်နယ်' }, serving: { en: 'bowl', my: 'ပွဲ' }, grams: 200, kcal: 240, protein: 14, carbs: 38, fat: 4, source: ASEAN, review: true },
  { id: 'chickpeas-boiled', category: 'basics', name: { en: 'Chickpeas, boiled', my: 'ကုလားပဲပြုတ်' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 200, kcal: 280, protein: 15, carbs: 45, fat: 4, source: USDA },

  // Dairy/drinks
  { id: 'milk-whole', category: 'basics', name: { en: 'Milk, whole, cup', my: 'နွားနို့ (၁ ခွက်)' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 240, kcal: 150, protein: 8, carbs: 12, fat: 8, source: USDA },
  { id: 'milk-condensed', category: 'basics', name: { en: 'Condensed milk', my: 'နို့ဓာတ်ပျော့' }, serving: { en: '2 tbsp', my: '၂ ဇွန်း' }, grams: 40, kcal: 130, protein: 3, carbs: 22, fat: 3, source: USDA },
  { id: 'yogurt-plain', category: 'basics', name: { en: 'Yogurt, plain', my: 'ဒိန်ချဉ်' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 245, kcal: 150, protein: 9, carbs: 17, fat: 4, source: USDA },
  { id: 'milk-tea-myanmar', category: 'tea-shop', name: { en: 'Myanmar milk tea', my: 'လက်ဖက်ရည်' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 250, kcal: 120, protein: 2, carbs: 18, fat: 5, source: `Recipe: black tea + condensed milk 1.5 tbsp + evaporated milk`, review: true },
  { id: 'coffee-black', category: 'tea-shop', name: { en: 'Black coffee, no sugar', my: 'ကော်ဖီ (သကြားမပါ)' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 240, kcal: 2, protein: 0, carbs: 0, fat: 0, source: USDA },
  { id: 'sugarcane-juice', category: 'drinks', name: { en: 'Sugarcane juice', my: 'ကြံရည်' }, serving: { en: 'glass', my: 'ဖန်ခွက်' }, grams: 250, kcal: 180, protein: 0, carbs: 45, fat: 0, source: ASEAN, review: true },
  { id: 'coconut-water', category: 'drinks', name: { en: 'Coconut water', my: 'အုန်းရည်' }, serving: { en: 'glass', my: 'ဖန်ခွက်' }, grams: 250, kcal: 60, protein: 1, carbs: 15, fat: 0, source: USDA },
  { id: 'shwe-yin-aye', category: 'snacks-sweets', name: { en: 'Shwe yin aye (dessert)', my: 'ရွှေရင်အေး' }, serving: { en: 'bowl', my: 'ပွဲ' }, grams: 250, kcal: 280, protein: 4, carbs: 45, fat: 9, source: `Recipe: coconut milk + sago/bread/jelly + condensed milk`, review: true },

  // Fruits
  { id: 'banana', category: 'fruit', name: { en: 'Banana', my: 'ငှက်ပျောသီး' }, serving: { en: 'medium', my: 'လုံး' }, grams: 120, kcal: 105, protein: 1, carbs: 27, fat: 0, source: USDA },
  { id: 'mango', category: 'fruit', name: { en: 'Mango', my: 'သရက်သီး' }, serving: { en: 'cup sliced', my: 'ခွက် (လှီးထား)' }, grams: 165, kcal: 100, protein: 1, carbs: 25, fat: 0, source: USDA },
  { id: 'papaya', category: 'fruit', name: { en: 'Papaya', my: 'သင်္ဘောသီး' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 140, kcal: 55, protein: 1, carbs: 14, fat: 0, source: USDA },
  { id: 'watermelon', category: 'fruit', name: { en: 'Watermelon', my: 'ဖရဲသီး' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 150, kcal: 46, protein: 1, carbs: 12, fat: 0, source: USDA },
  { id: 'apple', category: 'fruit', name: { en: 'Apple', my: 'ပန်းသီး' }, serving: { en: 'medium', my: 'လုံး' }, grams: 180, kcal: 95, protein: 0, carbs: 25, fat: 0, source: USDA },
  { id: 'orange', category: 'fruit', name: { en: 'Orange', my: 'လိမ္မော်သီး' }, serving: { en: 'medium', my: 'လုံး' }, grams: 130, kcal: 62, protein: 1, carbs: 15, fat: 0, source: USDA },
  { id: 'pineapple', category: 'fruit', name: { en: 'Pineapple', my: 'နာနတ်သီး' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 165, kcal: 83, protein: 1, carbs: 22, fat: 0, source: USDA },
  { id: 'guava', category: 'fruit', name: { en: 'Guava', my: 'မာလကာသီး' }, serving: { en: 'medium', my: 'လုံး' }, grams: 100, kcal: 68, protein: 3, carbs: 14, fat: 1, source: USDA },
  { id: 'dragon-fruit', category: 'fruit', name: { en: 'Dragon fruit', my: 'စိမ်းပြာသီး' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 150, kcal: 85, protein: 2, carbs: 18, fat: 0, source: USDA },
  { id: 'grapes', category: 'fruit', name: { en: 'Grapes', my: 'စပျစ်သီး' }, serving: { en: 'cup', my: 'ခွက်' }, grams: 150, kcal: 104, protein: 1, carbs: 27, fat: 0, source: USDA },

  // Vegetables/sides
  { id: 'mixed-vegetables-stir-fry', category: 'rice-curry', name: { en: 'Mixed vegetable stir-fry', my: 'ဟင်းသီးဟင်းရွက်ကြော်' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 150, kcal: 110, protein: 3, carbs: 10, fat: 7, source: `Recipe: mixed vegetables 130g + oil 1 tsp`, review: true },
  { id: 'morning-glory-stir-fry', category: 'rice-curry', name: { en: 'Stir-fried morning glory', my: 'ကန်စွန်းရွက်ကြော်' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 150, kcal: 100, protein: 3, carbs: 6, fat: 7, source: `Recipe: morning glory 140g + garlic oil 1 tsp`, review: true },
  { id: 'cabbage-stir-fry', category: 'rice-curry', name: { en: 'Stir-fried cabbage', my: 'ဂေါ်ဖီထုပ်ကြော်' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 150, kcal: 90, protein: 2, carbs: 8, fat: 6, source: `Recipe: cabbage 140g + oil 1 tsp`, review: true },
  { id: 'pumpkin-curry', category: 'rice-curry', name: { en: 'Pumpkin curry', my: 'ရွှေဖရုံသီးဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 180, kcal: 110, protein: 2, carbs: 15, fat: 5, source: `Recipe: pumpkin 160g + oil`, review: true },
  { id: 'long-bean-stir-fry', category: 'rice-curry', name: { en: 'Stir-fried long beans', my: 'ပဲတောင့်ရှည်ကြော်' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 150, kcal: 100, protein: 3, carbs: 9, fat: 6, source: `Recipe: long beans 140g + oil 1 tsp`, review: true },
  { id: 'eggplant-curry', category: 'rice-curry', name: { en: 'Eggplant curry', my: 'ခရုပ်ဥဟင်း' }, serving: { en: 'serving', my: 'ပွဲ' }, grams: 180, kcal: 130, protein: 2, carbs: 12, fat: 9, source: `Recipe: eggplant 160g + oil`, review: true },
  { id: 'cucumber-salad', category: 'rice-curry', name: { en: 'Cucumber salad', my: 'သခွားသီးသုပ်' }, serving: { en: 'small plate', my: 'ပန်းကန်' }, grams: 150, kcal: 60, protein: 1, carbs: 8, fat: 3, source: `Recipe: cucumber 140g + light dressing`, review: true },
  { id: 'tomato-salad', category: 'rice-curry', name: { en: 'Tomato salad', my: 'ခရမ်းချဉ်သီးသုပ်' }, serving: { en: 'small plate', my: 'ပန်းကန်' }, grams: 150, kcal: 80, protein: 2, carbs: 9, fat: 4, source: `Recipe: tomato 130g + onion + oil`, review: true },

  // Snacks/street food
  { id: 'samosa', category: 'tea-shop', name: { en: 'Samosa', my: 'ဆမူဆာ' }, serving: { en: 'piece', my: 'လုံး' }, grams: 50, kcal: 150, protein: 3, carbs: 17, fat: 8, source: `${ASEAN}, fried pastry, potato filling`, review: true },
  { id: 'mont-let-saung', category: 'snacks-sweets', name: { en: 'Mont let saung (dessert)', my: 'မုန့်လက်ဆောင်း' }, serving: { en: 'bowl', my: 'ပွဲ' }, grams: 200, kcal: 260, protein: 3, carbs: 42, fat: 9, source: `Recipe: rice noodle strands + coconut milk + jaggery`, review: true },
  { id: 'e-kya-kway', category: 'tea-shop', name: { en: 'Fried dough stick', my: 'ဧကြာကွေး' }, serving: { en: 'piece', my: 'ချောင်း' }, grams: 40, kcal: 160, protein: 3, carbs: 18, fat: 9, source: `${ASEAN}, fried dough`, review: true },
  { id: 'palata', category: 'tea-shop', name: { en: 'Palata (fried flatbread)', my: 'ပလာတာ' }, serving: { en: 'piece', my: 'ချပ်' }, grams: 90, kcal: 310, protein: 6, carbs: 35, fat: 16, source: `${ASEAN}, fried flatbread (roti/paratha)`, review: true },
  { id: 'spring-roll-fried', category: 'snacks-sweets', name: { en: 'Fried spring roll', my: 'ကော်ပြန့်ကြော်' }, serving: { en: '2 pieces', my: '၂ ချောင်း' }, grams: 80, kcal: 220, protein: 5, carbs: 24, fat: 12, source: ASEAN, review: true },
  { id: 'quail-egg-fried', category: 'snacks-sweets', name: { en: 'Fried quail eggs', my: 'ငုံးဥကြော်' }, serving: { en: '5 pieces', my: '၅ လုံး' }, grams: 45, kcal: 95, protein: 6, carbs: 1, fat: 7, source: `${USDA}, quail egg + frying oil`, review: true },
  { id: 'grilled-corn', category: 'snacks-sweets', name: { en: 'Grilled corn', my: 'ပြောင်းဖူးကင်' }, serving: { en: 'ear', my: 'ဖူး' }, grams: 150, kcal: 140, protein: 4, carbs: 30, fat: 2, source: USDA },
  { id: 'falooda', category: 'drinks', name: { en: 'Falooda', my: 'ဖာလူဒါ' }, serving: { en: 'glass', my: 'ဖန်ခွက်' }, grams: 250, kcal: 300, protein: 4, carbs: 50, fat: 10, source: `Recipe: milk + rose syrup + vermicelli + basil seeds + ice cream scoop`, review: true },
  { id: 'pe-byote', category: 'tea-shop', name: { en: 'Split pea fritter (tea shop)', my: 'ပဲဗြောက်' }, serving: { en: '3 pieces', my: '၃ လုံး' }, grams: 60, kcal: 170, protein: 6, carbs: 15, fat: 10, source: ASEAN, review: true },

  // Basics / Western equivalents
  { id: 'peanut-butter', category: 'basics', name: { en: 'Peanut butter', my: 'မြေပဲဆီပျစ်' }, serving: { en: 'tbsp', my: 'ဇွန်း' }, grams: 16, kcal: 95, protein: 4, carbs: 3, fat: 8, source: USDA },
  { id: 'olive-oil', category: 'basics', name: { en: 'Olive oil', my: 'သံလွင်ဆီ' }, serving: { en: 'tsp', my: 'ဇွန်း' }, grams: 5, kcal: 40, protein: 0, carbs: 0, fat: 5, source: USDA },
  { id: 'butter', category: 'basics', name: { en: 'Butter', my: 'ထောပတ်' }, serving: { en: 'tsp', my: 'ဇွန်း' }, grams: 5, kcal: 36, protein: 0, carbs: 0, fat: 4, source: USDA },
  { id: 'honey', category: 'basics', name: { en: 'Honey', my: 'ပျားရည်' }, serving: { en: 'tbsp', my: 'ဇွန်း' }, grams: 21, kcal: 64, protein: 0, carbs: 17, fat: 0, source: USDA },
];
