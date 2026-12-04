"""Build src/data/exercises.json and public/ex/*.webp from the RepDB free-tier dataset.

Usage: python3 scripts/build-exercises.py /path/to/exercise-dataset
Images and texts: "Exercise data by RepDB (repdb.co)" - free for in-app use with attribution.
"""
import json, shutil, sys, os

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/dl/exercise-dataset'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_IMG = os.path.join(ROOT, 'public', 'ex')
OUT_JSON = os.path.join(ROOT, 'src', 'data', 'exercises.json')

# appId, English, Burmese, repdb id (or None), equipment, kind (reps|time), easier, harder, inPlan
E = [
    ('dynamic-stretch', 'Dynamic stretching', 'လှုပ်ရှား ကြွက်သားဆန့်', 'leg-swing-front-to-back', 'none', 'time', None, None),
    ('warm-up-walk', 'Warm-up walk', 'ကိုယ်ပူ လမ်းလျှောက်', 'incline-treadmill-walk', 'machine', 'time', None, None),
    ('static-stretch', 'Static stretching', 'ငြိမ်ငြိမ် ကြွက်သားဆန့်', 'wall-hamstring-stretch', 'none', 'time', None, None),
    ('bend-and-lift', 'Bend and lift', 'ကိုယ်ကိုင်းပြီး မခြင်း', 'dumbbell-deadlift', 'dumbbell', 'reps', 'glute-bridge', 'bend-and-lift-bb'),
    ('bend-and-lift-bb', 'Bend and lift (barbell)', 'ဘားဘဲ ကိုယ်ကိုင်း မခြင်း', 'deadlift', 'barbell', 'reps', 'bend-and-lift', None),
    ('dumbbell-swing', 'Dumbbell swing', 'ဒမ်ဘဲ လွှဲခြင်း', 'one-arm-dumbbell-swing', 'dumbbell', 'reps', 'glute-bridge', 'kettlebell-swing'),
    ('lunges', 'Lunges', 'ခြေလှမ်း ထိုင်ခြင်း', 'db-lunge', 'dumbbell', 'reps', 'reverse-lunge', None),
    ('squat-press', 'Squat press', 'ထိုင်ထပြီး ခေါင်းပေါ်တွန်း', 'thruster', 'dumbbell', 'reps', 'bodyweight-squat', None),
    ('wood-chop', 'Wood chop', 'ထင်းခုတ်ပုံ လှည့်ခြင်း', None, 'cable', 'reps', 'russian-twist', None),
    ('reverse-wood-chop', 'Reverse wood chop', 'အောက်မှအပေါ် လှည့်ခုတ်', None, 'cable', 'reps', 'russian-twist', None),
    ('hay-bailer', 'Hay bailer', 'ကောက်ရိုးပစ်ပုံ လှည့်ခြင်း', None, 'dumbbell', 'reps', 'russian-twist', None),
    ('chest-press-machine', 'Chest press machine', 'ရင်တွန်းစက်', 'chest-press-machine', 'machine', 'reps', 'wall-push-up', 'db-chest-press'),
    ('shoulder-press', 'Shoulder press', 'ပခုံး ခေါင်းပေါ်တွန်း', 'dumbbell-shoulder-press', 'dumbbell', 'reps', 'lateral-raise', None),
    ('shoulder-press-bb', 'Shoulder press (barbell)', 'ဘားဘဲ ပခုံးတွန်း', None, 'barbell', 'reps', 'shoulder-press', None),
    ('arnold-press-machine', 'Arnold press machine', 'အာနိုး ပခုံးတွန်းစက်', None, 'machine', 'reps', 'shoulder-press', None),
    ('lat-pulldown-close', 'Lat pulldown (close grip)', 'လက်ကျဉ်း ဆွဲချ', 'close-grip-lat-pulldown', 'machine', 'reps', None, None),
    ('lat-pulldown-wide', 'Lat pulldown (wide grip)', 'လက်ကျယ် ဆွဲချ', 'lat-pulldown', 'machine', 'reps', 'lat-pulldown-close', None),
    ('low-row', 'Low row (cable)', 'ကေဘယ် ထိုင်ဆွဲ', 'seated-cable-row', 'cable', 'reps', None, 'bent-over-row'),
    ('bent-over-row', 'Bent-over row (dumbbell)', 'ကိုယ်ကိုင်း ဒမ်ဘဲဆွဲ', 'bent-over-db-row', 'dumbbell', 'reps', 'low-row', None),
    ('db-row', 'One-arm dumbbell row', 'လက်တစ်ဖက် ဒမ်ဘဲဆွဲ', 'single-arm-db-row', 'dumbbell', 'reps', 'low-row', None),
    ('triceps-pushdown', 'Triceps pushdown', 'လက်မောင်းနောက် တွန်းချ', 'tricep-pushdown', 'cable', 'reps', None, None),
    ('triceps-kickback', 'Triceps kickback', 'ဒမ်ဘဲ နောက်ကန်', 'tricep-kickback', 'dumbbell', 'reps', 'triceps-pushdown', None),
    ('biceps-curl', 'Biceps curl', 'လက်မောင်းရှေ့ ကွေး', 'bicep-curl', 'dumbbell', 'reps', None, None),
    ('hammer-curl', 'Hammer curl', 'တူကိုင်ပုံ လက်ကွေး', 'hammer-curl', 'dumbbell', 'reps', 'biceps-curl', None),
    ('db-chest-press', 'Chest press (dumbbells)', 'ခုံပြား ဒမ်ဘဲ ရင်တွန်း', 'db-bench-press', 'dumbbell', 'reps', 'chest-press-machine', None),
    ('incline-press-machine', 'Incline press machine', 'စောင်း ရင်တွန်းစက်', None, 'machine', 'reps', 'chest-press-machine', None),
    ('crunch-leg-raise', 'Crunch + leg raise', 'ဗိုက်ကွေး + ခြေမြှောက်', 'crunches', 'mat', 'reps', 'dead-bug', None),
    ('jumping-jack', 'Jumping jack', 'ခုန်ပြီး လက်ခြေဖြန့်', 'jumping-jacks', 'none', 'time', 'step-jack', None),
    ('high-knees', 'High knees', 'ဒူးမြင့် ပြေး', 'high-knees', 'none', 'time', 'march', None),
    ('squat-high-touch', 'Squat high touch', 'ထိုင်ပြီး အမြင့်ထိ', 'bodyweight-squat', 'none', 'time', 'box-squat', None),
    ('high-knee-clap', 'High knee hand clap', 'ဒူးမြှင့် လက်ခုပ်တီး', None, 'none', 'time', 'march', None),
    ('step-up', 'Step-up', 'ခုံပေါ် တက်ခြင်း', 'step-ups', 'box', 'reps', 'march', 'step-up-db'),
    ('step-up-db', 'Step-up with dumbbells', 'ဒမ်ဘဲကိုင် ခုံပေါ်တက်', 'db-step-up-to-balance', 'dumbbell', 'reps', 'step-up', None),
    ('squat-pick-up', 'Squat and pick up', 'ထိုင်ပြီး ကောက်ယူ', None, 'none', 'time', 'box-squat', None),
    ('mountain-climbers', 'Mountain climbers', 'တောင်တက်ပုံ', 'mountain-climbers', 'none', 'time', 'incline-plank', None),
    ('burpees', 'Burpees', 'ဘာပီ', 'burpees', 'none', 'reps', 'bodyweight-squat', None),
    ('treadmill-or-bike', 'Treadmill walk or bike', 'ပြေးစက် / စက်ဘီး', 'stationary-bike', 'machine', 'time', None, None),
    ('kettlebell-swing', 'Kettlebell swing', 'ကက်တဲဘဲ လွှဲခြင်း', 'kettlebell-swing', 'kettlebell', 'reps', 'glute-bridge', None),
    ('db-squat', 'Dumbbell squat', 'ဒမ်ဘဲ ထိုင်ထ', 'db-squat', 'dumbbell', 'reps', 'box-squat', 'goblet-squat'),
    ('side-lunge', 'Side lunge', 'ဘေးဘက် ခြေလှမ်းထိုင်', 'side-lunge', 'none', 'reps', 'box-squat', None),
    ('leg-press', 'Leg press', 'ခြေတွန်းစက်', 'leg-press', 'machine', 'reps', 'box-squat', None),
    ('sumo-squat', 'Sumo squat (dumbbell)', 'ဆူမို ထိုင်ထ', 'db-sumo-squat', 'dumbbell', 'reps', 'box-squat', None),
    ('calf-raise', 'Calf raise', 'ခြေဖနောင့် မခြင်း', 'dumbbell-calf-raise', 'dumbbell', 'reps', 'calf-raise-bw', None),
    ('sit-up', 'Sit-up', 'ဗိုက်ထိုင်ထ', 'sit-ups', 'mat', 'reps', 'dead-bug', None),
    ('knee-raise', 'Knee raise', 'ဒူးမြှင့်', 'hanging-knee-raise', 'machine', 'reps', 'dead-bug', None),
    # Extras: easier and harder versions, common beginner moves
    ('box-squat', 'Box squat (sit to stand)', 'ခုံပေါ် ထိုင်ထ', 'box-squat', 'box', 'reps', None, 'db-squat'),
    ('bodyweight-squat', 'Bodyweight squat', 'ကိုယ်အလေး ထိုင်ထ', 'bodyweight-squat', 'none', 'reps', 'box-squat', 'db-squat'),
    ('goblet-squat', 'Goblet squat', 'ဂေါ်ဘလက် ထိုင်ထ', 'db-goblet-squat', 'dumbbell', 'reps', 'db-squat', None),
    ('glute-bridge', 'Glute bridge', 'တင်ပါး တံတားထိုး', 'glute-bridge', 'mat', 'reps', None, 'hip-thrust'),
    ('hip-thrust', 'Hip thrust (dumbbell)', 'တင်ပါး မတွန်း', 'dumbbell-hip-thrust', 'dumbbell', 'reps', 'glute-bridge', None),
    ('rdl', 'Romanian deadlift (dumbbells)', 'ရိုမေးနီးယန်း ဒက်လစ်', 'dumbbell-romanian-deadlift', 'dumbbell', 'reps', 'glute-bridge', None),
    ('reverse-lunge', 'Reverse lunge', 'နောက်ဆုတ် ခြေလှမ်းထိုင်', 'bodyweight-reverse-lunge', 'none', 'reps', 'box-squat', 'lunges'),
    ('wall-sit', 'Wall sit', 'နံရံမှီ ထိုင်', 'wall-sit', 'none', 'time', None, None),
    ('calf-raise-bw', 'Calf raise (bodyweight)', 'ကိုယ်အလေး ခြေဖနောင့်မ', 'bodyweight-calf-raise', 'none', 'reps', None, 'calf-raise'),
    ('wall-push-up', 'Wall push-up', 'နံရံ တွန်းထ', 'wall-push-ups', 'none', 'reps', None, 'incline-push-up'),
    ('incline-push-up', 'Incline push-up', 'စောင်း တွန်းထ', 'incline-push-ups', 'box', 'reps', 'wall-push-up', 'knee-push-up'),
    ('knee-push-up', 'Knee push-up', 'ဒူးထောက် တွန်းထ', 'knee-push-ups', 'mat', 'reps', 'incline-push-up', None),
    ('pec-deck', 'Pec deck', 'ပက်ဒက် စက်', 'pec-deck', 'machine', 'reps', None, None),
    ('lateral-raise', 'Lateral raise', 'ဘေးသို့ လက်မြှောက်', 'lateral-raise', 'dumbbell', 'reps', None, 'shoulder-press'),
    ('face-pull', 'Face pull', 'မျက်နှာဆီ ဆွဲ', 'face-pull', 'cable', 'reps', None, None),
    ('leg-curl', 'Seated leg curl', 'ထိုင် ခြေကွေးစက်', 'seated-leg-curl', 'machine', 'reps', None, None),
    ('leg-extension', 'Leg extension', 'ခြေဆန့်စက်', 'leg-extension', 'machine', 'reps', None, None),
    ('farmers-walk', "Farmer's walk", 'လက်ဆွဲ လမ်းလျှောက်', 'dumbbell-farmers-walk', 'dumbbell', 'time', None, None),
    ('incline-plank', 'Incline plank', 'စောင်း ပလန့်', 'incline-plank-hold', 'box', 'time', None, 'plank'),
    ('plank', 'Plank (high)', 'ပလန့်', 'high-plank', 'mat', 'time', 'incline-plank', None),
    ('dead-bug', 'Dead bug', 'ဒက်ဘတ်', 'dead-bug', 'mat', 'reps', None, 'crunch-leg-raise'),
    ('bird-dog', 'Bird dog', 'ဘတ်ဒေါ့', 'bird-dog', 'mat', 'reps', None, None),
    ('russian-twist', 'Russian twist', 'ရုရှား လှည့်', 'russian-twist', 'mat', 'reps', None, 'wood-chop'),
    ('cat-cow', 'Cat-cow', 'ကြောင်-နွား ဆန့်', 'cat-cow', 'mat', 'reps', None, None),
    ('march', 'March in place', 'နေရာမှာ ခြေလှမ်း', None, 'none', 'time', None, 'high-knees'),
    ('step-jack', 'Step jack (low impact)', 'ခြေလှမ်းပြီး လက်ဖြန့်', None, 'none', 'time', 'march', 'jumping-jack'),
    ('elliptical', 'Elliptical', 'အယ်လစ်တီကယ် စက်', 'elliptical-trainer', 'machine', 'time', None, None),
    ('rowing-machine', 'Rowing machine', 'လှေလှော်စက်', 'rowing-machine', 'machine', 'time', None, None),

    # Home & yoga routines (ROADMAP M2.15 #1) — RepDB exercises with equipment null,
    # difficulty beginner/intermediate, excluding bench-/banded- ids. appId == RepDB id.
    ('90-90-hold', '90/90 Hold', '၉၀/၉၀ ဒူးဆန့် ကိုင်ထား', '90-90-hold', 'none', 'time', None, None),
    ('90-90-switch', '90/90 Switch', '၉၀/၉၀ ဘက်ပြောင်း', '90-90-switch', 'none', 'time', None, None),
    ('back-extension', 'Back Extension', 'ကျောကုန်း ဆန့်ထ', 'back-extension', 'none', 'reps', None, None),
    ('bear-crawl', 'Bear Crawl', 'ဝက်ဝံပုံ တွားခြင်း', 'bear-crawl', 'none', 'reps', None, None),
    ('bear-plank-hold', 'Bear Plank Hold', 'ဝက်ဝံပုံ ပလန့်ကိုင်ထား', 'bear-plank-hold', 'none', 'time', None, None),
    ('bicycle-crunch', 'Bicycle Crunch', 'စက်ဘီးနင်းပုံ ဗိုက်ကွေး', 'bicycle-crunch', 'none', 'reps', None, None),
    ('bird-dog-hold', 'Bird Dog Hold', 'ဘတ်ဒေါ့ ကိုင်ထား', 'bird-dog-hold', 'none', 'time', None, None),
    ('boat-pose', 'Boat Pose', 'လှေပုံ ဟန်', 'boat-pose', 'none', 'time', None, None),
    ('bodyweight-good-morning', 'Bodyweight Good Morning', 'ကိုယ်အလေး ခါးငုံ့မ', 'bodyweight-good-morning', 'none', 'reps', None, None),
    ('bodyweight-lateral-raise', 'Bodyweight Lateral Raise', 'ကိုယ်အလေး ဘေးသို့ လက်မြှောက်', 'bodyweight-lateral-raise', 'none', 'reps', None, None),
    ('bodyweight-overhead-press', 'Bodyweight Overhead Press', 'ကိုယ်အလေး ခေါင်းပေါ်တွန်း', 'bodyweight-overhead-press', 'none', 'reps', None, None),
    ('bow-pose', 'Bow Pose', 'လေးကန်ပုံ ဟန်', 'bow-pose', 'none', 'time', None, None),
    ('butterfly-stretch', 'Butterfly Stretch', 'လိပ်ပြာထိုင် ဆန့်', 'butterfly-stretch', 'none', 'time', None, None),
    ('calf-raise-hold', 'Calf Raise Hold', 'ခြေဖနောင့်မ ကိုင်ထား', 'calf-raise-hold', 'none', 'time', None, None),
    ('camel-pose', 'Camel Pose', 'ကုလားအုတ်ပုံ ဟန်', 'camel-pose', 'none', 'time', None, None),
    ('captains-chair-knee-raise', "Captain's Chair Knee Raise", 'ကုလားထိုင်ကိုင် ဒူးမြှောက်', 'captains-chair-knee-raise', 'none', 'reps', None, None),
    ('captains-chair-leg-raise', "Captain's Chair Leg Raise", 'ကုလားထိုင်ကိုင် ခြေမြှောက်', 'captains-chair-leg-raise', 'none', 'reps', None, None),
    ('cat-stretch', 'Cat Stretch', 'ကြောင်ပုံ ဆန့်', 'cat-stretch', 'none', 'time', None, None),
    ('chair-pose', 'Chair Pose', 'ကုလားထိုင်ပုံ ဟန်', 'chair-pose', 'none', 'time', None, None),
    ('childs-pose', "Child's Pose", 'ကလေးငယ်ပုံ ဟန်', 'childs-pose', 'none', 'time', None, None),
    ('chin-tuck-hold', 'Chin Tuck Hold', 'မေးစေ့ပိတ် ကိုင်ထား', 'chin-tuck-hold', 'none', 'time', None, None),
    ('clamshells', 'Clamshells', 'ခရုခွံပုံ ဒူးဖွင့်', 'clamshells', 'none', 'reps', None, None),
    ('clamshells-hold', 'Clamshell Hold', 'ခရုခွံပုံ ဒူးဖွင့် ကိုင်ထား', 'clamshells-hold', 'none', 'time', None, None),
    ('close-grip-push-ups', 'Close Grip Push Ups', 'လက်ကပ် တွန်းထ', 'close-grip-push-ups', 'none', 'reps', None, None),
    ('cobra-stretch', 'Cobra Stretch', 'မြွေဖျံပုံ ဆန့်', 'cobra-stretch', 'none', 'time', None, None),
    ('cocoons', 'Cocoons', 'ပိတောက်သီးပုံ ခြေဒူးစု', 'cocoons', 'none', 'reps', None, None),
    ('cossack-squat', 'Cossack Squat', 'ဘေးဘက်နက်နက် ထိုင်ထ', 'cossack-squat', 'none', 'reps', None, None),
    ('cow-face-pose', 'Cow Face Pose', 'နွားမျက်နှာပုံ ဟန်', 'cow-face-pose', 'none', 'time', None, None),
    ('crab-dips', 'Crab Dips', 'ဂဏန်းပုံ လက်ကွေး', 'crab-dips', 'none', 'reps', None, None),
    ('crescent-lunge', 'Crescent Lunge', 'လရာပုံ ခြေလှမ်းထိုင်', 'crescent-lunge', 'none', 'time', None, None),
    ('cross-body-crunch', 'Cross-Body Crunch', 'ဖြတ်ကာ ဗိုက်ကွေး', 'cross-body-crunch', 'none', 'reps', None, None),
    ('cross-body-shoulder-stretch', 'Cross-Body Shoulder Stretch', 'ဖြတ်ကာ ပခုံးဆန့်', 'cross-body-shoulder-stretch', 'none', 'time', None, None),
    ('dead-bug-hold', 'Dead Bug Hold', 'ဒက်ဘတ် ကိုင်ထား', 'dead-bug-hold', 'none', 'time', None, None),
    ('decline-crunch', 'Decline Crunch', 'အောက်စောင်း ဗိုက်ကွေး', 'decline-crunch', 'none', 'reps', None, None),
    ('decline-push-up', 'Decline Push-Up', 'ခြေမြှင့် တွန်းထ', 'decline-push-up', 'none', 'reps', None, None),
    ('deep-squat-hold', 'Deep Squat Hold', 'နက်နက် ထိုင်ထ ကိုင်ထား', 'deep-squat-hold', 'none', 'time', None, None),
    ('diamond-push-ups', 'Diamond Push Ups', 'စိန်ပုံ တွန်းထ', 'diamond-push-ups', 'none', 'reps', None, None),
    ('dolphin-pose', 'Dolphin Pose', 'ဒေါ်ဖင်းငါးပုံ ဟန်', 'dolphin-pose', 'none', 'time', None, None),
    ('donkey-calf-raise', 'Donkey Calf Raise', 'ကိုယ်ကိုင်း ခြေဖနောင့်မ', 'donkey-calf-raise', 'none', 'reps', None, None),
    ('doorway-chest-stretch', 'Doorway Chest Stretch', 'တံခါးဝ ရင်ဘတ်ဆန့်', 'doorway-chest-stretch', 'none', 'time', None, None),
    ('downward-dog', 'Downward-Facing Dog', 'ခွေးဝပ်ပုံ ဟန်', 'downward-dog', 'none', 'time', None, None),
    ('downward-dog-knee-tuck', 'Downward Dog Knee Tuck', 'ခွေးဝပ်ပုံ ဒူးစု', 'downward-dog-knee-tuck', 'none', 'reps', None, None),
    ('downward-dog-pedal', 'Downward Dog Pedal', 'ခွေးဝပ်ပုံ ခြေဖနောင့်လှည့်', 'downward-dog-pedal', 'none', 'time', None, None),
    ('downward-dog-to-knee-drive', 'Downward Dog to Knee Drive', 'ခွေးဝပ်မှ ဒူးတွန်း', 'downward-dog-to-knee-drive', 'none', 'reps', None, None),
    ('downward-dog-to-low-lunge', 'Downward Dog to Low Lunge', 'ခွေးဝပ်မှ အနိမ့်ခြေလှမ်းထိုင်', 'downward-dog-to-low-lunge', 'none', 'time', None, None),
    ('downward-dog-to-plank', 'Downward Dog to Plank', 'ခွေးဝပ်မှ ပလန့်', 'downward-dog-to-plank', 'none', 'reps', None, None),
    ('downward-dog-to-upward-dog', 'Downward Dog to Upward Dog', 'ခွေးဝပ်မှ ခွေးမော့', 'downward-dog-to-upward-dog', 'none', 'reps', None, None),
    ('eagle-pose', 'Eagle Pose', 'လင်းယုန်ပုံ ဟန်', 'eagle-pose', 'none', 'time', None, None),
    ('easy-pose', 'Easy Pose', 'လွယ်ကူသော ထိုင်ဟန်', 'easy-pose', 'none', 'time', None, None),
    ('extended-side-angle', 'Extended Side Angle Pose', 'ဘေးထောင့် ဆန့်ထုတ် ဟန်', 'extended-side-angle', 'none', 'time', None, None),
    ('fire-hydrant', 'Fire Hydrant', 'ခွေးခြေမြှောက်ပုံ', 'fire-hydrant', 'none', 'reps', None, None),
    ('fish-pose', 'Fish Pose', 'ငါးပုံ ဟန်', 'fish-pose', 'none', 'time', None, None),
    ('flutter-kicks', 'Flutter Kicks', 'ခြေဖြန့်ခတ်', 'flutter-kicks', 'none', 'reps', None, None),
    ('frog-stretch', 'Frog Stretch', 'ဖားပုံ ဆန့်', 'frog-stretch', 'none', 'time', None, None),
    ('garland-pose', 'Garland Pose', 'ပန်းစည်းပုံ ဟန်', 'garland-pose', 'none', 'time', None, None),
    ('glute-bridge-hold', 'Glute Bridge Hold', 'တင်ပါး တံတားထိုး ကိုင်ထား', 'glute-bridge-hold', 'none', 'time', None, None),
    ('glute-kickback', 'Glute Kickback', 'တင်ပါး နောက်ကန်', 'glute-kickback', 'none', 'reps', None, None),
    ('glute-kickback-hold', 'Glute Kickback Hold', 'တင်ပါး နောက်ကန် ကိုင်ထား', 'glute-kickback-hold', 'none', 'time', None, None),
    ('half-kneeling-hip-flexor-rock', 'Half-Kneeling Hip Flexor Rock', 'ဒူးတစ်ဖက်ထောက် ခွေအနားတွန်း', 'half-kneeling-hip-flexor-rock', 'none', 'time', None, None),
    ('happy-baby', 'Happy Baby Pose', 'ပျော်ရွှင်သော ကလေးပုံ ဟန်', 'happy-baby', 'none', 'time', None, None),
    ('head-to-knee-pose', 'Head-to-Knee Pose', 'ခေါင်းနှင့်ဒူးထိ ဟန်', 'head-to-knee-pose', 'none', 'time', None, None),
    ('heel-flicks', 'Heel Flicks', 'ခြေဖနောင့် နောက်ကန်ခတ်', 'heel-flicks', 'none', 'reps', None, None),
    ('heel-to-toe-walk', 'Heel-to-Toe Walk', 'ခြေဖနောင့်-ဖဝါး လမ်းလျှောက်', 'heel-to-toe-walk', 'none', 'reps', None, None),
    ('heel-touches', 'Heel Touches', 'ခြေဖနောင့်ထိ ဗိုက်ကွေး', 'heel-touches', 'none', 'reps', None, None),
    ('hero-pose', 'Hero Pose', 'သူရဲကောင်းပုံ ဟန်', 'hero-pose', 'none', 'time', None, None),
    ('hollow-body-hold', 'Hollow Body Hold', 'ကိုယ်ခွေပုံ ကိုင်ထား', 'hollow-body-hold', 'none', 'time', None, None),
    ('hyperextension-hold-bench', 'Hyperextension Bench Hold', 'ခုံပေါ် ကျောကုန်းဆန့် ကိုင်ထား', 'hyperextension-hold-bench', 'none', 'time', None, None),
    ('inchworm', 'Inchworm', 'တီကောင်ပုံ တွားခြင်း', 'inchworm', 'none', 'reps', None, None),
    ('isometric-neck-side', 'Isometric Neck Lateral Flexion', 'လည်ပင်း ဘေးဖိ ကိုင်ထား', 'isometric-neck-side', 'none', 'time', None, None),
    ('isometric-split-squat', 'Isometric Split Squat', 'ခြေခွဲ ထိုင်ထ ကိုင်ထား', 'isometric-split-squat', 'none', 'time', None, None),
    ('jackknife-sit-up', 'Jackknife Sit-Up', 'ဓားသွားပုံ ဗိုက်ထိုင်ထ', 'jackknife-sit-up', 'none', 'reps', None, None),
    ('jump-squat', 'Jump Squat', 'ခုန်ထိုင်ထ', 'jump-squat', 'none', 'reps', None, None),
    ('knee-to-chest-stretch', 'Knee-to-Chest Stretch', 'ဒူးကိုရင်ဘက်ဆွဲ ဆန့်', 'knee-to-chest-stretch', 'none', 'time', None, None),
    ('kneeling-hip-flexor-stretch', 'Kneeling Hip Flexor Stretch', 'ဒူးထောက် ခွေအနားဆန့်', 'kneeling-hip-flexor-stretch', 'none', 'time', None, None),
    ('kneeling-wrist-stretch', 'Kneeling Wrist Stretch', 'ဒူးထောက် လက်ကောက်ဝတ်ဆန့်', 'kneeling-wrist-stretch', 'none', 'time', None, None),
    ('lateral-leg-swing', 'Lateral Leg Swing', 'ဘေးသို့ ခြေလွှဲ', 'lateral-leg-swing', 'none', 'time', None, None),
    ('lean-back-90-90-hold', 'Lean-Back 90/90 Hold', '၉၀/၉၀ နောက်စောင်း ကိုင်ထား', 'lean-back-90-90-hold', 'none', 'time', None, None),
    ('legs-up-the-wall', 'Legs-Up-the-Wall Pose', 'နံရံမှီ ခြေမြှောက်ဟန်', 'legs-up-the-wall', 'none', 'time', None, None),
    ('lizard-stretch', 'Lizard Stretch', 'လင်းနို့ပုံ ဆန့်', 'lizard-stretch', 'none', 'time', None, None),
    ('locust-pose', 'Locust Pose', 'ကျိုင်းကောင်ပုံ ဟန်', 'locust-pose', 'none', 'time', None, None),
    ('low-lunge', 'Low Lunge', 'အနိမ့် ခြေလှမ်းထိုင်', 'low-lunge', 'none', 'time', None, None),
    ('low-lunge-to-half-split', 'Low Lunge to Half Split', 'အနိမ့်ခြေလှမ်းထိုင်မှ တစ်ဝက်ကွဲဆန့်', 'low-lunge-to-half-split', 'none', 'time', None, None),
    ('lunge', 'Lunge', 'ခြေလှမ်းထိုင်', 'lunge', 'none', 'reps', None, None),
    ('lying-leg-raise', 'Lying Leg Raise', 'လဲလျောင်း ခြေမြှောက်', 'lying-leg-raise', 'none', 'reps', None, None),
    ('lying-quad-stretch', 'Lying Quad Stretch', 'လဲလျောင်း ပေါင်ရှေ့ဆန့်', 'lying-quad-stretch', 'none', 'time', None, None),
    ('mountain-pose', 'Mountain Pose', 'တောင်ပုံ ဟန်', 'mountain-pose', 'none', 'time', None, None),
    ('neck-side-stretch', 'Neck Side Stretch', 'လည်ပင်း ဘေးသို့ဆန့်', 'neck-side-stretch', 'none', 'time', None, None),
    ('overhead-triceps-stretch', 'Overhead Triceps Stretch', 'ခေါင်းပေါ် လက်မောင်းနောက်ဆန့်', 'overhead-triceps-stretch', 'none', 'time', None, None),
    ('pigeon-stretch', 'Pigeon Stretch', 'ချိုးငှက်ပုံ ဆန့်', 'pigeon-stretch', 'none', 'time', None, None),
    ('pike-push-ups', 'Pike Push Ups', 'ပိုက်ပုံ တွန်းထ', 'pike-push-ups', 'none', 'reps', None, None),
    ('pilates-kneeling-side-kick', 'Pilates Kneeling Side Kick', 'ပိုလေးတီး ဒူးထောက် ဘေးကန်', 'pilates-kneeling-side-kick', 'none', 'reps', None, None),
    ('pilates-leg-pull-back', 'Pilates Leg Pull Back', 'ပိုလေးတီး ခြေနောက်ဆွဲ', 'pilates-leg-pull-back', 'none', 'reps', None, None),
    ('pilates-leg-pull-front', 'Pilates Leg Pull Front', 'ပိုလေးတီး ခြေရှေ့ဆွဲ', 'pilates-leg-pull-front', 'none', 'reps', None, None),
    ('pilates-roll-down', 'Pilates Roll Down', 'ပိုလေးတီး ကိုယ်ခွေချ', 'pilates-roll-down', 'none', 'time', None, None),
    ('pilates-saw', 'Pilates Saw', 'ပိုလေးတီး လွှပုံ', 'pilates-saw', 'none', 'time', None, None),
    ('pilates-side-bend', 'Pilates Side Bend', 'ပိုလေးတီး ဘေးကွေး', 'pilates-side-bend', 'none', 'reps', None, None),
    ('pilates-spine-stretch-forward', 'Pilates Spine Stretch Forward', 'ပိုလေးတီး ကျောရိုးရှေ့ဆန့်', 'pilates-spine-stretch-forward', 'none', 'time', None, None),
    ('pilates-spine-twist', 'Pilates Spine Twist', 'ပိုလေးတီး ကျောရိုးလှည့်', 'pilates-spine-twist', 'none', 'time', None, None),
    ('planche-lean-floor', 'Planche Lean', 'ပလန်ရှ် စောင်းထိုး', 'planche-lean-floor', 'none', 'time', None, None),
    ('plank-knee-tuck', 'Plank Knee Tuck', 'ပလန့် ဒူးစု', 'plank-knee-tuck', 'none', 'reps', None, None),
    ('plow-pose', 'Plow Pose', 'ထယ်ပုံ ဟန်', 'plow-pose', 'none', 'time', None, None),
    ('plyo-lunge', 'Plyo Lunge', 'ခုန် ခြေလှမ်းထိုင်', 'plyo-lunge', 'none', 'reps', None, None),
    ('plyo-push-up', 'Plyo Push-Up', 'ခုန် တွန်းထ', 'plyo-push-up', 'none', 'reps', None, None),
    ('puppy-pose', 'Puppy Pose', 'ခွေးကလေးပုံ ဟန်', 'puppy-pose', 'none', 'time', None, None),
    ('push-up', 'Push-Up', 'တွန်းထ', 'push-up', 'none', 'reps', None, None),
    ('pyramid-pose', 'Pyramid Pose', 'ပိရမစ်ပုံ ဟန်', 'pyramid-pose', 'none', 'time', None, None),
    ('reclined-butterfly', 'Reclined Butterfly', 'လဲလျောင်း လိပ်ပြာဟန်', 'reclined-butterfly', 'none', 'time', None, None),
    ('reverse-crunches', 'Reverse Crunches', 'ပြောင်းပြန် ဗိုက်ကွေး', 'reverse-crunches', 'none', 'reps', None, None),
    ('reverse-nordic-curl', 'Reverse Nordic Curl', 'ပြောင်းပြန် ပေါင်ရှေ့ကွေး', 'reverse-nordic-curl', 'none', 'reps', None, None),
    ('reverse-plank', 'Reverse Plank', 'ပြောင်းပြန် ပလန့်', 'reverse-plank', 'none', 'time', None, None),
    ('reverse-plank-dips', 'Reverse Plank Dips', 'ပြောင်းပြန်ပလန့် လက်ကွေး', 'reverse-plank-dips', 'none', 'reps', None, None),
    ('reverse-tabletop-hip-pulses', 'Reverse Tabletop Hip Pulses', 'ပြောင်းပြန် စားပွဲပုံ ခွေတွန်း', 'reverse-tabletop-hip-pulses', 'none', 'reps', None, None),
    ('reverse-tabletop-hold', 'Reverse Tabletop Hold', 'ပြောင်းပြန် စားပွဲပုံ ကိုင်ထား', 'reverse-tabletop-hold', 'none', 'time', None, None),
    ('revolved-chair-pose', 'Revolved Chair Pose', 'ကုလားထိုင်ပုံ လှည့်ဟန်', 'revolved-chair-pose', 'none', 'time', None, None),
    ('revolved-crescent-lunge', 'Revolved Crescent Lunge', 'လရာခြေလှမ်းထိုင် လှည့်ဟန်', 'revolved-crescent-lunge', 'none', 'time', None, None),
    ('running', 'Running', 'ပြေးခြင်း', 'running', 'none', 'reps', None, None),
    ('savasana', 'Corpse Pose', 'အနားယူဟန်', 'savasana', 'none', 'time', None, None),
    ('scissor-kicks', 'Scissor Kicks', 'ကတ်ကြေးကန်ပုံ ခြေကန်', 'scissor-kicks', 'none', 'reps', None, None),
    ('seated-forward-fold', 'Seated Forward Fold', 'ထိုင်ပြီး ရှေ့ငုံ့ဆန့်', 'seated-forward-fold', 'none', 'time', None, None),
    ('seated-spinal-twist', 'Seated Spinal Twist', 'ထိုင်ပြီး ကျောရိုးလှည့်ဆန့်', 'seated-spinal-twist', 'none', 'time', None, None),
    ('seated-straddle-stretch', 'Seated Straddle Stretch', 'ထိုင်ပြီး ခြေဖြန့်ဆန့်', 'seated-straddle-stretch', 'none', 'time', None, None),
    ('side-lying-hip-abduction', 'Side-Lying Hip Abduction', 'ဘေးဘက်လဲ ခြေမြှောက်ဖြန့်', 'side-lying-hip-abduction', 'none', 'reps', None, None),
    ('side-lying-hip-abduction-hold', 'Side-Lying Hip Abduction Hold', 'ဘေးဘက်လဲ ခြေမြှောက်ဖြန့် ကိုင်ထား', 'side-lying-hip-abduction-hold', 'none', 'time', None, None),
    ('side-lying-hip-adduction', 'Side Lying Hip Adduction', 'ဘေးဘက်လဲ ခြေစုသွင်း', 'side-lying-hip-adduction', 'none', 'reps', None, None),
    ('side-lying-hip-adduction-hold', 'Side-Lying Hip Adduction Hold', 'ဘေးဘက်လဲ ခြေစုသွင်း ကိုင်ထား', 'side-lying-hip-adduction-hold', 'none', 'time', None, None),
    ('side-plank', 'Side Plank', 'ဘေးဘက် ပလန့်', 'side-plank', 'none', 'time', None, None),
    ('side-plank-leg-lift', 'Side Plank with Leg Lift', 'ဘေးဘက်ပလန့် ခြေမြှောက်', 'side-plank-leg-lift', 'none', 'reps', None, None),
    ('side-plank-leg-lift-hold', 'Side Plank Leg Lift Hold', 'ဘေးဘက်ပလန့် ခြေမြှောက် ကိုင်ထား', 'side-plank-leg-lift-hold', 'none', 'time', None, None),
    ('single-leg-calf-raise', 'Single Leg Calf Raise', 'ခြေတစ်ဖက် ဖနောင့်မ', 'single-leg-calf-raise', 'none', 'reps', None, None),
    ('single-leg-glute-bridge', 'Single Leg Glute Bridge', 'ခြေတစ်ဖက် တင်ပါး တံတားထိုး', 'single-leg-glute-bridge', 'none', 'reps', None, None),
    ('single-leg-glute-bridge-hold', 'Single-Leg Glute Bridge Hold', 'ခြေတစ်ဖက် တင်ပါးတံတားထိုး ကိုင်ထား', 'single-leg-glute-bridge-hold', 'none', 'time', None, None),
    ('single-leg-rdl-hold', 'Single Leg RDL Hold', 'ခြေတစ်ဖက် RDL ကိုင်ထား', 'single-leg-rdl-hold', 'none', 'time', None, None),
    ('six-inch-hold', 'Six Inch Hold', 'ခြေမြှောက် ၆ လက်မ ကိုင်ထား', 'six-inch-hold', 'none', 'time', None, None),
    ('sphinx-pose', 'Sphinx Pose', 'စဖင့်စ်ပုံ ဟန်', 'sphinx-pose', 'none', 'time', None, None),
    ('spiderman-push-up', 'Spiderman Push-Up', 'ပင့်ကူလူပုံ တွန်းထ', 'spiderman-push-up', 'none', 'reps', None, None),
    ('split-squat', 'Split Squat', 'ခြေခွဲ ထိုင်ထ', 'split-squat', 'none', 'reps', None, None),
    ('squat-hold', 'Squat Hold', 'ထိုင်ထ ကိုင်ထား', 'squat-hold', 'none', 'time', None, None),
    ('squat-pulse', 'Squat Pulse', 'ထိုင်ထ တုန်ခါ', 'squat-pulse', 'none', 'reps', None, None),
    ('standing-adductor-stretch', 'Standing Adductor Stretch', 'ရပ်လျက် ပေါင်အတွင်းဆန့်', 'standing-adductor-stretch', 'none', 'time', None, None),
    ('standing-calf-stretch', 'Standing Calf Stretch', 'ရပ်လျက် ခြေသလုံးဆန့်', 'standing-calf-stretch', 'none', 'time', None, None),
    ('standing-forward-fold', 'Standing Forward Fold', 'ရပ်လျက် ရှေ့ငုံ့ဆန့်', 'standing-forward-fold', 'none', 'time', None, None),
    ('standing-forward-fold-to-half-lift', 'Standing Forward Fold to Half Lift', 'ရပ်ငုံ့မှ တစ်ဝက်မြှောက်', 'standing-forward-fold-to-half-lift', 'none', 'time', None, None),
    ('standing-hip-abduction', 'Standing Hip Abduction', 'ရပ်လျက် ခြေဘေးမြှောက်', 'standing-hip-abduction', 'none', 'reps', None, None),
    ('standing-quad-stretch', 'Standing Quad Stretch', 'ရပ်လျက် ပေါင်ရှေ့ဆန့်', 'standing-quad-stretch', 'none', 'time', None, None),
    ('standing-side-bend', 'Standing Side Bend', 'ရပ်လျက် ဘေးကွေး', 'standing-side-bend', 'none', 'time', None, None),
    ('standing-side-bend-flow', 'Standing Side Bend Flow', 'ရပ်လျက် ဘေးကွေး အဆက်', 'standing-side-bend-flow', 'none', 'time', None, None),
    ('step-up-to-balance', 'Step-Up to Balance', 'ခုံတက် ဟန်ချက်ထိန်း', 'step-up-to-balance', 'none', 'reps', None, None),
    ('superman', 'Superman', 'ဆူပါမန် (ကျောကုန်းမြှောက်)', 'superman', 'none', 'reps', None, None),
    ('supine-spinal-twist', 'Supine Spinal Twist', 'လဲလျောင်း ကျောရိုးလှည့်ဆန့်', 'supine-spinal-twist', 'none', 'time', None, None),
    ('supine-windshield-wipers', 'Supine Windshield Wipers', 'လဲလျောင်း ဒူးဘေးလှည့်', 'supine-windshield-wipers', 'none', 'reps', None, None),
    ('supported-shoulderstand', 'Supported Shoulderstand', 'ပခုံးထောက် ပြောင်းပြန်ရပ်ဟန်', 'supported-shoulderstand', 'none', 'time', None, None),
    ('supported-single-leg-stand', 'Supported Single-Leg Stand', 'အထောက်ပါ ခြေတစ်ဖက်ရပ်', 'supported-single-leg-stand', 'none', 'time', None, None),
    ('tandem-stance', 'Tandem Stance', 'ခြေရှေ့နောက်ချ ရပ်ဟန်', 'tandem-stance', 'none', 'time', None, None),
    ('thoracic-bridge', 'Thoracic Bridge', 'ကျောရင်ပိုင်း တံတားထိုး', 'thoracic-bridge', 'none', 'time', None, None),
    ('thread-the-needle', 'Thread the Needle', 'အပ်ချိတ်ပုံ ဆန့်', 'thread-the-needle', 'none', 'time', None, None),
    ('thread-the-needle-flow', 'Thread the Needle Flow', 'အပ်ချိတ်ပုံ ဆန့် အဆက်', 'thread-the-needle-flow', 'none', 'time', None, None),
    ('three-legged-dog', 'Three-Legged Downward Dog', 'ခြေသုံးချောင်း ခွေးဝပ်ပုံ', 'three-legged-dog', 'none', 'time', None, None),
    ('torso-twists', 'Torso Twists', 'ကိုယ်ထည် လှည့်', 'torso-twists', 'none', 'time', None, None),
    ('tree-pose', 'Tree Pose', 'သစ်ပင်ပုံ ဟန်', 'tree-pose', 'none', 'time', None, None),
    ('triangle-pose', 'Triangle Pose', 'တြိဂံပုံ ဟန်', 'triangle-pose', 'none', 'time', None, None),
    ('triceps-dip-hold-bench', 'Triceps Dip Hold on Bench', 'ခုံပေါ် လက်မောင်းနောက်ကွေး ကိုင်ထား', 'triceps-dip-hold-bench', 'none', 'time', None, None),
    ('upward-dog', 'Upward-Facing Dog', 'ခွေးမော့ပုံ ဟန်', 'upward-dog', 'none', 'time', None, None),
    ('v-sit', 'V-Sit', 'V ပုံ ထိုင်ကိုင်ထား', 'v-sit', 'none', 'time', None, None),
    ('v-ups', 'V Ups', 'V ပုံ ဗိုက်ကွေး', 'v-ups', 'none', 'reps', None, None),
    ('walking', 'Walking', 'လမ်းလျှောက်ခြင်း', 'walking', 'none', 'reps', None, None),
    ('walking-lunge', 'Walking Lunge', 'လျှောက်ရင်း ခြေလှမ်းထိုင်', 'walking-lunge', 'none', 'reps', None, None),
    ('warrior-one', 'Warrior I', 'သူရဲကောင်း ၁ ဟန်', 'warrior-one', 'none', 'time', None, None),
    ('warrior-three', 'Warrior III', 'သူရဲကောင်း ၃ ဟန်', 'warrior-three', 'none', 'time', None, None),
    ('warrior-two', 'Warrior II', 'သူရဲကောင်း ၂ ဟန်', 'warrior-two', 'none', 'time', None, None),
    ('wide-grip-push-ups', 'Wide Grip Push Ups', 'လက်ကျယ် တွန်းထ', 'wide-grip-push-ups', 'none', 'reps', None, None),
    ('wide-legged-forward-fold', 'Wide-Legged Forward Fold', 'ခြေကျယ်ကျယ် ရှေ့ငုံ့ဆန့်', 'wide-legged-forward-fold', 'none', 'time', None, None),
    ('worlds-greatest-stretch', "World's Greatest Stretch", 'အကောင်းဆုံး ဆန့်ခန်း', 'worlds-greatest-stretch', 'none', 'time', None, None),
]

# Pictures for exercises with no exact dataset entry. Shown with a note so nobody copies the wrong setup.
#   ('repdb', <repdb id>, note) - a similar RepDB movement, same drawing style
#   ('own', <file stem in scripts/own-images>, note) - photos; *-start.webp / *-peak.webp
# The wood chop photos are from free-exercise-db (github.com/yuhonas/free-exercise-db, Unlicense / public domain).
OWN_IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'own-images')
PICTURE = {
    'wood-chop': ('own', 'cable-wood-chop', None),
    'reverse-wood-chop': ('own', 'cable-lift', None),
    'hay-bailer': ('own', 'cable-lift', 'Picture shows the cable version. Same movement, holding one dumbbell with both hands.'),
    'shoulder-press-bb': ('repdb', 'push-press', 'Press with your arms only. Keep your legs still.'),
    'arnold-press-machine': ('repdb', 'machine-shoulder-press', 'Picture shows a similar shoulder press machine.'),
    'incline-press-machine': ('repdb', 'incline-db-press', 'Picture shows the same angle with dumbbells. On the machine you push the handles.'),
    'high-knee-clap': ('repdb', 'high-knees', 'Clap your hands under each knee as it comes up.'),
    'squat-pick-up': ('repdb', 'bodyweight-squat', 'Go down until your hands touch the floor, then stand and reach up.'),
    'march': ('repdb', 'walking', 'Walk on the spot, lifting your knees.'),
    'step-jack': ('repdb', 'jumping-jacks', 'Step one foot out instead of jumping.'),
}

# Steps for exercises with no dataset entry (written for FirstRep)
OWN = {
    'wood-chop': ('Rotating pull from high to low across the body, done on a cable machine.', ['Set the cable pulley high. Stand side-on with feet wider than shoulders.', 'Hold the handle with both hands above your shoulder, arms long.', 'Turn your hips and stomach to pull the handle down and across to the opposite knee.', 'Pivot your back foot as you turn. Keep your arms fairly straight.', 'Return slowly to the start. Finish all reps, then switch sides.'], ['core', 'obliques'], 'core'),
    'reverse-wood-chop': ('The wood chop in reverse: pull from low to high across the body.', ['Set the cable pulley low. Stand side-on with feet wider than shoulders.', 'Hold the handle with both hands beside your outside knee.', 'Turn your hips and stomach to pull the handle up and across above the opposite shoulder.', 'Pivot your back foot as you turn.', 'Lower slowly. Finish all reps, then switch sides.'], ['core', 'obliques'], 'core'),
    'hay-bailer': ('Lifting and turning a dumbbell from one hip to the opposite shoulder, like tossing hay.', ['Stand with feet wider than shoulders, holding one dumbbell with both hands.', 'Squat slightly and bring the dumbbell beside your right knee.', 'Stand up and turn, lifting the dumbbell across your body to above your left shoulder.', 'Pivot your right foot as you turn.', 'Lower with control. Finish all reps, then switch sides.'], ['core', 'shoulders', 'gluteus_maximus'], 'core'),
    'shoulder-press-bb': ('Pressing a barbell from your shoulders to above your head.', ['Hold the bar at shoulder height, hands just wider than your shoulders.', 'Stand tall, feet hip-width, stomach tight.', 'Press the bar straight up, moving your head back slightly so the bar passes your face.', 'Finish with arms straight and the bar over the middle of your head.', 'Lower slowly back to your shoulders.'], ['deltoids', 'triceps'], 'shoulders'),
    'arnold-press-machine': ('A seated shoulder press on a machine with a turning grip.', ['Adjust the seat so the handles start at shoulder height.', 'Sit with your back flat against the pad.', 'Press the handles up until your arms are almost straight.', 'Do not lock your elbows hard at the top.', 'Lower slowly back to shoulder height.'], ['deltoids', 'triceps'], 'shoulders'),
    'incline-press-machine': ('A chest press on a machine angled upward, working the upper chest.', ['Adjust the seat so the handles are level with your upper chest.', 'Sit with your back flat against the pad, feet flat on the floor.', 'Push the handles forward and up until your arms are almost straight.', 'Keep your shoulders down, away from your ears.', 'Return slowly until you feel a light stretch in your chest.'], ['pectorals', 'deltoids', 'triceps'], 'chest'),
    'high-knee-clap': ('High knees with a hand clap under each lifted knee.', ['Stand tall with arms raised in front of you.', 'Lift your right knee to hip height and clap your hands under it.', 'Lower it and lift your left knee, clapping again.', 'Keep a steady rhythm and land softly.', 'Slow to a march if you get out of breath.'], ['hip_flexors', 'quadriceps'], 'cardio'),
    'squat-pick-up': ('Squat down to touch the floor, then stand and reach up.', ['Stand with feet shoulder-width apart.', 'Squat down and touch the floor in front of you, chest up.', 'Stand up quickly and reach both arms overhead.', 'Repeat at a steady pace for the time.', 'Squat only as low as feels comfortable.'], ['quadriceps', 'gluteus_maximus'], 'cardio'),
    'march': ('Marching on the spot: the gentlest way to raise your heart rate.', ['Stand tall with arms relaxed.', 'Lift one knee, then the other, as if walking on the spot.', 'Swing your arms naturally.', 'Lift your knees higher to make it harder.', 'Breathe steadily throughout.'], ['hip_flexors'], 'cardio'),
    'step-jack': ('A jumping jack without the jump: easy on knees and joints.', ['Stand tall, arms at your sides.', 'Step your right foot out to the side while raising both arms overhead.', 'Step back in and lower your arms.', 'Repeat to the left side.', 'Keep a steady rhythm.'], ['deltoids', 'calves'], 'cardio'),
}

BODY = {'upper_legs': 'legs', 'lower_legs': 'legs', 'hips': 'legs', 'glutes': 'legs', 'chest': 'chest', 'back': 'back', 'upper_back': 'back', 'lower_back': 'back', 'shoulders': 'shoulders', 'upper_arms': 'arms', 'lower_arms': 'arms', 'arms': 'arms', 'waist': 'core', 'core': 'core', 'abs': 'core', 'cardio': 'cardio', 'full_body': 'full'}

GUIDES_MY = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guides_my.json')
REVIEW_DOC = os.path.join(ROOT, 'docs', 'GUIDES_MY_REVIEW.md')

def my_text(v, app_id, field, review_lines):
    """A guides_my.json line is either a plain string or {"text", "review": true}.
    Collects every review line (with its exercise and field) for GUIDES_MY_REVIEW.md."""
    if isinstance(v, dict):
        if v.get('review'):
            review_lines.append((app_id, field, v['text']))
        return v['text']
    return v

def apply_guides_my(item, app_id, review_lines):
    g = GUIDES_MY_DATA.get(app_id)
    if not g:
        return
    if 'summary' in g:
        item['summaryMy'] = my_text(g['summary'], app_id, 'summary', review_lines)
    if 'steps' in g:
        item['stepsMy'] = [my_text(s, app_id, 'steps', review_lines) for s in g['steps']]
    if 'tips' in g:
        item['tipsMy'] = [my_text(s, app_id, 'tips', review_lines) for s in g['tips']]
    if 'breathing' in g:
        item['breathingMy'] = my_text(g['breathing'], app_id, 'breathing', review_lines)

def write_review_doc(review_lines):
    lines = ['# Burmese guide text — lines to review\n',
             'Generated by `scripts/build-exercises.py` from every `"review": true` line in '
             '`scripts/guides_my.json` (ROADMAP M2.10) plus every exercise name in `NAME_REVIEW_IDS` '
             '(ROADMAP M2.15 #1, the ~197 home/yoga import). Check each against the English original, '
             'fix the wording in `guides_my.json` or `E` in `build-exercises.py`, then regenerate.\n']
    if not review_lines:
        lines.append('\nNone — every line has been checked off in `guides_my.json`.\n')
    else:
        by_id = {}
        for app_id, field, text in review_lines:
            by_id.setdefault(app_id, []).append((field, text))
        for app_id in sorted(by_id):
            lines.append(f'\n## {app_id}\n')
            for field, text in by_id[app_id]:
                lines.append(f'- **{field}:** {text}\n')
    open(REVIEW_DOC, 'w').writelines(lines)
    print(len(review_lines), 'review lines ->', REVIEW_DOC)

# Done one side at a time — the 'hold' engine block splits these into Left/Right (ROADMAP M2.15 #3).
UNILATERAL_IDS = {
    '90-90-hold', 'cossack-squat', 'cow-face-pose', 'crescent-lunge', 'cross-body-shoulder-stretch', 'downward-dog-to-knee-drive',
    'downward-dog-to-low-lunge', 'eagle-pose', 'extended-side-angle', 'fire-hydrant', 'glute-kickback', 'glute-kickback-hold',
    'half-kneeling-hip-flexor-rock', 'head-to-knee-pose', 'isometric-neck-side', 'isometric-split-squat', 'knee-to-chest-stretch', 'kneeling-hip-flexor-stretch',
    'lateral-leg-swing', 'lean-back-90-90-hold', 'lizard-stretch', 'low-lunge', 'low-lunge-to-half-split', 'lunge',
    'lying-quad-stretch', 'neck-side-stretch', 'overhead-triceps-stretch', 'pigeon-stretch', 'pilates-kneeling-side-kick', 'pilates-side-bend',
    'plyo-lunge', 'pyramid-pose', 'revolved-crescent-lunge', 'seated-spinal-twist', 'side-lying-hip-abduction', 'side-lying-hip-abduction-hold',
    'side-plank-leg-lift', 'side-plank-leg-lift-hold', 'single-leg-calf-raise', 'single-leg-glute-bridge', 'single-leg-glute-bridge-hold', 'single-leg-rdl-hold',
    'split-squat', 'standing-adductor-stretch', 'standing-calf-stretch', 'standing-hip-abduction', 'standing-quad-stretch', 'standing-side-bend',
    'step-up-to-balance', 'supine-spinal-twist', 'supported-single-leg-stand', 'thread-the-needle', 'thread-the-needle-flow', 'three-legged-dog',
    'tree-pose', 'triangle-pose', 'walking-lunge', 'warrior-one', 'warrior-three', 'warrior-two',
    'worlds-greatest-stretch',
}

# Used by a yoga routine's 'hold' block (src/data/routines.ts, ROADMAP M2.15 #4) — RepDB's own
# 'category' field tags several iconic poses (warrior, tree, triangle...) as 'strength' rather than
# 'stretching' since it classifies by muscular mechanics, not style, so `collection` needs this
# explicit list on top of `category == 'stretching'` to put them under Learn's Yoga & stretch filter.
YOGA_ROUTINE_IDS = {
    'standing-quad-stretch', 'standing-forward-fold', 'low-lunge', 'pigeon-stretch', 'seated-forward-fold',
    'supine-spinal-twist', 'childs-pose', 'cat-cow', 'downward-dog', 'warrior-one', 'warrior-two',
    'triangle-pose', 'tree-pose', 'mountain-pose', 'worlds-greatest-stretch', '90-90-switch',
    'thread-the-needle', 'garland-pose', 'lizard-stretch', 'cobra-stretch', 'seated-straddle-stretch',
    'happy-baby', 'legs-up-the-wall', 'reclined-butterfly', 'knee-to-chest-stretch', 'savasana',
}

# Burmese names the writer wasn't fully sure of (uncommon yoga/pilates terms especially) — written to
# docs/GUIDES_MY_REVIEW.md alongside guide-text review lines (ROADMAP M2.15 #1, CONTENT.md §5).
NAME_REVIEW_IDS = {
    '90-90-hold', '90-90-switch', 'bear-crawl', 'bear-plank-hold', 'boat-pose', 'bodyweight-good-morning',
    'bow-pose', 'camel-pose', 'captains-chair-knee-raise', 'captains-chair-leg-raise', 'chair-pose', 'childs-pose',
    'chin-tuck-hold', 'clamshells', 'clamshells-hold', 'cobra-stretch', 'cocoons', 'cossack-squat',
    'cow-face-pose', 'crab-dips', 'crescent-lunge', 'dolphin-pose', 'donkey-calf-raise', 'downward-dog',
    'downward-dog-knee-tuck', 'downward-dog-pedal', 'downward-dog-to-knee-drive', 'downward-dog-to-low-lunge', 'downward-dog-to-plank', 'downward-dog-to-upward-dog',
    'eagle-pose', 'easy-pose', 'extended-side-angle', 'fire-hydrant', 'fish-pose', 'frog-stretch',
    'garland-pose', 'half-kneeling-hip-flexor-rock', 'happy-baby', 'head-to-knee-pose', 'heel-flicks', 'hero-pose',
    'hollow-body-hold', 'hyperextension-hold-bench', 'inchworm', 'isometric-neck-side', 'jackknife-sit-up', 'lean-back-90-90-hold',
    'lizard-stretch', 'locust-pose', 'low-lunge-to-half-split', 'mountain-pose', 'pigeon-stretch', 'pike-push-ups',
    'pilates-kneeling-side-kick', 'pilates-leg-pull-back', 'pilates-leg-pull-front', 'pilates-roll-down', 'pilates-saw', 'pilates-side-bend',
    'pilates-spine-stretch-forward', 'pilates-spine-twist', 'planche-lean-floor', 'plow-pose', 'puppy-pose', 'pyramid-pose',
    'reverse-nordic-curl', 'reverse-plank-dips', 'reverse-tabletop-hip-pulses', 'reverse-tabletop-hold', 'revolved-chair-pose', 'revolved-crescent-lunge',
    'savasana', 'single-leg-rdl-hold', 'six-inch-hold', 'sphinx-pose', 'spiderman-push-up', 'squat-pulse',
    'standing-forward-fold-to-half-lift', 'step-up-to-balance', 'supine-windshield-wipers', 'supported-shoulderstand', 'supported-single-leg-stand', 'tandem-stance',
    'thoracic-bridge', 'thread-the-needle', 'thread-the-needle-flow', 'three-legged-dog', 'tree-pose', 'triangle-pose',
    'triceps-dip-hold-bench', 'upward-dog', 'warrior-one', 'warrior-three', 'warrior-two', 'wide-legged-forward-fold',
    'worlds-greatest-stretch',
}

GUIDES_MY_DATA = {k: v for k, v in json.load(open(GUIDES_MY)).items() if k != '_comment'}

def main():
    data = json.load(open(os.path.join(SRC, 'exercises.json')))
    ex = {e['id']: e for e in (data['exercises'] if isinstance(data, dict) else data)}
    os.makedirs(OUT_IMG, exist_ok=True)
    out = []
    review_lines = []
    for app_id, en, my, rid, eq, kind, easier, harder in E:
        item = {'id': app_id, 'name': {'en': en, 'my': my}, 'equipment': eq, 'kind': kind,
                'easier': easier, 'harder': harder, 'images': [], 'source': None}
        if rid:
            r = ex[rid]
            imgs = r['images']['flat']
            for key in ('start', 'peak', 'main'):
                if key in imgs:
                    dest = f'{app_id}-{key}.webp'
                    shutil.copy(os.path.join(SRC, imgs[key]), os.path.join(OUT_IMG, dest))
                    item['images'].append({'pose': key, 'src': f'ex/{dest}'})
            item.update({
                'summary': r['description_en'], 'steps': r['instructions_en'], 'tips': r.get('tips_en', []),
                'muscles': r.get('primary_muscles', []), 'muscles2': r.get('secondary_muscles', []),
                'group': BODY.get(r['body_part'], 'full') if r['category'] != 'cardio' else 'cardio',
                'level': r.get('difficulty', 'beginner'), 'source': 'repdb',
                'collection': 'yoga' if (r['category'] == 'stretching' or app_id in YOGA_ROUTINE_IDS) else ('gym' if eq != 'none' else 'home')})
        else:
            s, steps, muscles, group = OWN[app_id]
            item.update({'summary': s, 'steps': steps, 'tips': [], 'muscles': muscles, 'muscles2': [],
                         'group': group, 'level': 'beginner', 'source': 'firstrep',
                         'collection': 'gym' if eq != 'none' else 'home'})
            if app_id in PICTURE:
                kind_, ref, note = PICTURE[app_id]
                if kind_ == 'repdb':
                    files = {k: os.path.join(SRC, v) for k, v in ex[ref]['images']['flat'].items()}
                else:
                    files = {k: os.path.join(OWN_IMG, f'{ref}-{k}.webp') for k in ('start', 'peak')}
                for key in ('start', 'peak', 'main'):
                    if key in files and os.path.exists(files[key]):
                        dest = f'{app_id}-{key}.webp'
                        shutil.copy(files[key], os.path.join(OUT_IMG, dest))
                        item['images'].append({'pose': key, 'src': f'ex/{dest}'})
                assert item['images'], app_id
                if note:
                    item['imageNote'] = note
        apply_guides_my(item, app_id, review_lines)
        if app_id in UNILATERAL_IDS:
            item['unilateral'] = True
        if app_id in NAME_REVIEW_IDS:
            review_lines.append((app_id, 'name', item['name']['my']))
        out.append(item)
    ids = {i['id'] for i in out}
    for i in out:
        for k in ('easier', 'harder'):
            assert i[k] is None or i[k] in ids, (i['id'], k, i[k])
    missing_my = [app_id for app_id in GUIDES_MY_DATA if app_id not in ids]
    assert not missing_my, ('guides_my.json has ids not in E', missing_my)
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    json.dump(out, open(OUT_JSON, 'w'), ensure_ascii=False, indent=1)
    print(len(out), 'exercises,', len(os.listdir(OUT_IMG)), 'images')
    write_review_doc(review_lines)

main()
