# Foods needing a human check

`src/data/foods.ts` entries with `review: true` — their nutrient numbers are either a home-recipe
estimate (a mixed dish's kcal/protein/carbs/fat summed from typical ingredient amounts, since no
Myanmar-specific composition table exists for the finished dish), a similar-dish stand-in, or a
manufacturer-average guess (packaged instant noodles). Check these against a real source before
trusting them for precise logging; everything else in `foods.ts` traces directly to a named table
(USDA FoodData Central, Thai Food Composition Tables 2015, or the ASEAN Food Composition Database)
for a close equivalent food, not a recipe guess.

Keep this file in sync by hand when editing `foods.ts` (CONTENT.md §4) — add a line for any new or
changed `review: true` entry, remove it once confirmed and `review` is dropped.

| id | English | Burmese |
| --- | --- | --- |
| `instant-noodles` | Instant noodles, cooked | ခေါက်ဆွဲအသင့်စား |
| `mohinga` | Mohinga | မုန့်ဟင်းခါး |
| `shan-noodles` | Shan noodles | ရှမ်းခေါက်ဆွဲ |
| `ohn-no-khao-swe` | Coconut chicken noodles (Ohn-no khao swe) | အုန်းနို့ခေါက်ဆွဲ |
| `nan-gyi-thoke` | Nan gyi thoke | နန်းကြီးသုပ် |
| `laphet-thoke` | Tea leaf salad | လက်ဖက်သုပ် |
| `danbauk` | Myanmar biryani (Danbauk) | ဒံပေါက် |
| `htamin-jaw` | Fried rice | ထမင်းကြော် |
| `kat-kyi-kaw` | Fried flat rice noodles | ကတ်ကြေးကော် |
| `chicken-curry` | Chicken curry | ကြက်သားဟင်း |
| `pork-curry` | Pork curry | ဝက်သားဟင်း |
| `beef-curry` | Beef curry | အမဲသားဟင်း |
| `fish-curry` | Fish curry | ငါးဟင်း |
| `prawn-curry` | Prawn curry | ပုစွန်ဟင်း |
| `egg-curry` | Egg curry (2 eggs) | ဥဟင်း |
| `tofu-curry` | Tofu curry | တိုဟူးဟင်း |
| `nga-baung-doke` | Steamed fish parcel | ငါးပေါင်းထုပ် |
| `chin-yay-thoke` | Rainbow salad (Chin yay thoke) | ချဉ်ရည်သုပ် |
| `mont-lin-ma-ya` | Mont lin ma ya (rice-coconut snack) | မုန့်လင်မယား |
| `pe-hinga` | Bean soup (Pe hinga) | ပဲဟင်းခါး |
| `kyar-zan-chat` | Crispy pork belly stir-fry | ကြက်သွန်နီကြော် ဝက်သားကြွပ် |
| `pe-kyaw` | Fried split-pea fritters | ပဲကြော် |
| `chickpea-tofu` | Shan tofu (chickpea tofu) | ရှမ်းတိုဟူး |
| `pe-pyoke` | Mashed yellow split peas | ပဲပြုတ်နယ် |
| `milk-tea-myanmar` | Myanmar milk tea | လက်ဖက်ရည် |
| `sugarcane-juice` | Sugarcane juice | ကြံရည် |
| `shwe-yin-aye` | Shwe yin aye (dessert) | ရွှေရင်အေး |
| `mixed-vegetables-stir-fry` | Mixed vegetable stir-fry | ဟင်းသီးဟင်းရွက်ကြော် |
| `morning-glory-stir-fry` | Stir-fried morning glory | ကန်စွန်းရွက်ကြော် |
| `cabbage-stir-fry` | Stir-fried cabbage | ဂေါ်ဖီထုပ်ကြော် |
| `pumpkin-curry` | Pumpkin curry | ရွှေဖရုံသီးဟင်း |
| `long-bean-stir-fry` | Stir-fried long beans | ပဲတောင့်ရှည်ကြော် |
| `eggplant-curry` | Eggplant curry | ခရုပ်ဥဟင်း |
| `cucumber-salad` | Cucumber salad | သခွားသီးသုပ် |
| `tomato-salad` | Tomato salad | ခရမ်းချဉ်သီးသုပ် |
| `samosa` | Samosa | ဆမူဆာ |
| `mont-let-saung` | Mont let saung (dessert) | မုန့်လက်ဆောင်း |
| `e-kya-kway` | Fried dough stick | ဧကြာကွေး |
| `palata` | Palata (fried flatbread) | ပလာတာ |
| `spring-roll-fried` | Fried spring roll | ကော်ပြန့်ကြော် |
| `quail-egg-fried` | Fried quail eggs | ငုံးဥကြော် |
| `falooda` | Falooda | ဖာလူဒါ |
| `pe-byote` | Split pea fritter (tea shop) | ပဲဗြောက် |

43 of 82 entries (the basics — plain rice, bread, eggs, meats, dairy, fruit, oils — trace directly
to USDA/Thai FCT/ASEAN FCD values for a close equivalent and aren't listed here).
