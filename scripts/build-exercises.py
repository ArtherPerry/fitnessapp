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
             '`scripts/guides_my.json` (ROADMAP M2.10). Check each against the English original, '
             'fix the wording in `guides_my.json`, then regenerate.\n']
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
                'muscles': r['primary_muscles'], 'muscles2': r.get('secondary_muscles', []),
                'group': BODY.get(r['body_part'], 'full') if r['category'] != 'cardio' else 'cardio',
                'level': r.get('difficulty', 'beginner'), 'source': 'repdb'})
        else:
            s, steps, muscles, group = OWN[app_id]
            item.update({'summary': s, 'steps': steps, 'tips': [], 'muscles': muscles, 'muscles2': [],
                         'group': group, 'level': 'beginner', 'source': 'firstrep'})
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
