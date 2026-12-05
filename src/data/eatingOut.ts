import type { L10n } from '../lib/types';

/** Short eating-out guidance cards (ROADMAP M2.17 #7, Learn → Eating out) — lighter swaps and
 * portion tips for common places the user actually eats, not a "good food/bad food" list. No food
 * is called out as off-limits; every card just nudges toward a lighter pick and a sane portion. */
export type EatingOutCard = { id: string; title: L10n; swap: L10n; portionTip: L10n };

export const EATING_OUT: EatingOutCard[] = [
  {
    id: 'tea-shop',
    title: { en: 'Tea shop', my: 'လက်ဖက်ရေဆိုင်' },
    swap: {
      en: 'Plain or less-sweet tea instead of the condensed-milk version; boiled or grilled snacks over deep-fried ones when there is a choice.',
      my: 'နို့ဆီထည့်တဲ့ လက်ဖက်ရေအစား ရေနွေးကြမ်း (သို့) ချိုနည်းတာယူပါ၊ ရွေးလို့ရရင် ဆီကြော်ထက် ပေါင်း/ကင်တာကို ရွေးပါ။',
    },
    portionTip: {
      en: 'One or two snacks with your tea is a full stop — no need for a third round.',
      my: 'လက်ဖက်ရေနဲ့ တစ်ခု နှစ်ခုလုံလောက်ပါတယ် — သုံးခါမြောက် မထပ်မှာဝယ်ပါနဲ့။',
    },
  },
  {
    id: 'noodle-shop',
    title: { en: 'Noodle shop', my: 'ခေါက်ဆွဲဆိုင်' },
    swap: {
      en: 'A smaller bowl, or share a big one; a clear-broth noodle sits lighter than a fried or coconut-milk one.',
      my: 'ပမာဏနည်းတဲ့ပွဲ ယူပါ (သို့) တွဲစားပါ — အုန်းနို့ သို့ ကြော်ထားတဲ့ မုန့်ထက် ရေဟင်းနုန်း ပိုပေါ့ပါတယ်။',
    },
    portionTip: {
      en: 'A regular bowl plus a side of greens is plenty — finishing every drop of rich broth is optional.',
      my: 'ပုံမှန်ပွဲတစ်ခွက်နဲ့ ဟင်းသီးဟင်းရွက် ပေါ့ပေါ့ တစ်ခြမ်း လုံလောက်ပါတယ် — ဟင်းရည်အကုန် သောက်ချဖို့ မလိုပါ။',
    },
  },
  {
    id: 'curry-rice',
    title: { en: 'Curry rice', my: 'ထမင်းဟင်းဆိုင်' },
    swap: {
      en: 'One or two curries with more vegetables and less oil on top; ask for the rice you actually want, not the default scoop.',
      my: 'ဟင်းသီးဟင်းရွက်ပိုပြီး ဆီအနည်းဆုံးပါတဲ့ ဟင်းတစ်ခွက် နှစ်ခွက်ယူပါ — ထမင်းကိုလည်း ကိုယ်စားချင်တဲ့ ပမာဏပဲ ပြောပါ။',
    },
    portionTip: {
      en: 'A fist of rice with a palm of protein and a cupped handful of curry sauce is a solid plate — extra rice refills are easy to skip.',
      my: 'လက်သီးစာ ထမင်း၊ လက်ဝေါစာ အသား/ငါး၊ လက်ဖဝါးစာ ဟင်းရည်လောက်က ပြည့်စုံတဲ့ပွဲတစ်ခုပါ — ထမင်းထပ်မယူလည်း ရပါတယ်။',
    },
  },
  {
    id: 'street-snacks',
    title: { en: 'Street snacks', my: 'လမ်းဘေးစားစရာ' },
    swap: {
      en: 'Grilled corn, boiled peanuts or fruit are easy swaps for fried snacks between meals.',
      my: 'အစားအစာ ကြားကာလမှာ ဆီကြော်အစား ပြောင်းဖူးကင်၊ ပဲပြုတ် (သို့) အသီးကို ရွေးလို့ရပါတယ်။',
    },
    portionTip: {
      en: 'One snack is a treat, not a meal — real hunger is worth a real meal instead.',
      my: 'အစားအစာတစ်ခုက အရသာစားဖို့ပါ၊ အစားအစာအစစ်မဟုတ်ပါ — အစာအစစ်ဆာရင် အစားအစာအစစ်ကို စားပါ။',
    },
  },
  {
    id: 'drinks',
    title: { en: 'Drinks', my: 'အချိုရည်' },
    swap: {
      en: 'Plain water, soda water or unsweetened tea instead of sweet bottled drinks or extra-sugar milk tea.',
      my: 'ချိုတဲ့ ဘူးထုတ်အချိုရည် (သို့) သကြားပိုထည့်တဲ့ လက်ဖက်ရေနို့ အစား ရေကြမ်း၊ ဆိုဒါရေ (သို့) သကြားမထည့်တဲ့ လက်ဖက်ရေသောက်ပါ။',
    },
    portionTip: {
      en: 'If you want something sweet, half a glass is enough to enjoy it without undoing a meal.',
      my: 'ချိုတာတစ်ခု သောက်ချင်ရင် ဖန်ခွက်တစ်ဝက်လောက်ပဲ သောက်ပါ — အဲ့ဒီလောက်ဆို အစားအစာတစ်ပွဲကို မထိခိုက်ပါ။',
    },
  },
];
