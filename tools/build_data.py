"""Build the app's data files from the HMFit source files.
Usage: python3 -I build_data.py <hmfit_dir> <www_dir>
  <hmfit_dir> holds exercises/exercise-library-v2.json and food-values/hmfit_foods_v1.json
Writes www/data/exercises.json, ex-desc-{eg,ar,en}.json, foods.json"""
import json, re, sys, os
SRC, WWW = sys.argv[1], sys.argv[2]
OUT = os.path.join(WWW, 'data'); os.makedirs(OUT, exist_ok=True)
L = json.load(open(os.path.join(SRC, 'exercises/exercise-library-v2.json'), encoding='utf-8'))

EQ = [('smith','smith'),('kettlebell','kb'),('band','band'),('barbell','bar'),('ez-bar','bar'),('ez bar','bar'),('trap bar','bar'),('t-bar','bar'),('landmine','bar'),
      ('dumbbell','db'),('cable','cable'),('rope','cable'),('machine','machine'),('leg press','machine'),('hack squat','machine'),('pec deck','machine'),('lat pulldown','cable'),('pulldown','cable'),
      ('treadmill','machine'),('bike','machine'),('elliptical','machine'),('rower','machine'),('stair','machine'),('assisted','machine'),('curl machine','machine'),('extension','machine')]
PAT = [('crunch','core'),('plank','core'),('leg raise','core'),('knee raise','core'),('fly','fly'),('pec deck','fly'),('crossover','fly'),('press','press'),('push-up','press'),('push up','press'),('dip','press'),('bench','press'),
       ('pulldown','pull'),('pull-up','pull'),('pull up','pull'),('chin-up','pull'),('chin up','pull'),('row','row'),('pullover','pull'),('face pull','row'),('shrug','shrug'),
       ('curl','curl'),('pushdown','ext'),('extension','ext'),('skull','ext'),('kickback','ext'),('lateral raise','raise'),('front raise','raise'),('rear delt','raise'),('raise','raise'),
       ('squat','squat'),('leg press','squat'),('lunge','lunge'),('split','lunge'),('step-up','lunge'),('deadlift','hinge'),('rdl','hinge'),('good morning','hinge'),('hip thrust','thrust'),('bridge','thrust'),
       ('calf','calf'),('adduct','add'),('abduct','abd'),('crunch','core'),('plank','core'),('leg raise','core'),('twist','core'),('rollout','core')]
def eq_of(en):
    s = en.lower()
    for k, v in EQ:
        if k in s: return v
    return 'bw'
def pat_of(en):
    s = en.lower()
    for k, v in PAT:
        if k in s: return v
    return 'other'
MUS = {'chest':(['chest'],['delts','triceps']), 'back':(['lats'],['biceps','traps']), 'shoulders':(['delts'],['triceps','traps']), 'traps':(['traps'],['delts']),
       'biceps':(['biceps'],[]), 'triceps':(['triceps'],['chest']), 'quads':(['quads'],['glutes']), 'hamstrings':(['hams'],['glutes','lowback']),
       'glutes':(['glutes'],['hams','quads']), 'calves':(['calves'],[]), 'adductors':(['quads'],['glutes']), 'abs':(['abs'],[]), 'cardio':([],['quads','calves'])}
items = []
for g in L['groups']:
    for i in g['items']:
        en = i['name_en']; p, s = MUS[g['key']]
        eqv = eq_of(en)
        if eqv == 'bw':
            eqd = eq_of(i['desc']['en']['equip'].split('.')[0])
            if eqd != 'bw' and 'bodyweight' not in en.lower() and 'body weight' not in i['desc']['en']['equip'].lower()[:40]: eqv = eqd
        pat = pat_of(en)
        if g['key'] == 'back' and pat == 'hinge': s = s + ['lowback']
        if g['key'] == 'shoulders' and pat == 'raise' and 'rear' in en.lower(): s = ['traps']
        items.append({'id': i['id'], 'g': g['key'], 'n': {'eg': i['name'], 'ar': i['name_ar'], 'en': en}, 'eq': eqv, 'pat': pat,
                      'mp': p, 'ms': s, 'cmp': pat in ('press','row','pull','squat','hinge','lunge','thrust')})
# alternatives: same group, same pattern first, then same equipment, then rest of group
for it in items:
    same = [x for x in items if x['g'] == it['g'] and x['id'] != it['id']]
    same.sort(key=lambda x: (x['pat'] != it['pat'], x['eq'] != it['eq'], x['id']))
    it['alt'] = [x['id'] for x in same[:6]]
groups = [{'key': g['key'], 'n': {'eg': g['eg'], 'ar': g['ar'], 'en': g['en']}} for g in L['groups']]
json.dump({'v': L['version'], 'groups': groups, 'items': items, 'merged': L['merged']}, open(os.path.join(OUT, 'exercises.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for lg in ('eg', 'ar', 'en'):
    d = {i['id']: i['desc'][lg] for g in L['groups'] for i in g['items']}
    json.dump(d, open(os.path.join(OUT, f'ex-desc-{lg}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
F = json.load(open(os.path.join(SRC, 'food-values/hmfit_foods_v1.json'), encoding='utf-8'))
foods = []
for f in F:
    st = str(f['state']).split('/')
    foods.append({'id': f['id'], 'g': f['group'], 'ed': f['editions'].split(';'), 'so': f['swap_only_eg'] == 'yes',
                  'n': {'eg': f['name_eg'], 'gulf': f['name_gulf'], 'en': f['name_en']}, 'st': {'en': st[0], 'ar': st[-1]},
                  'k': float(f['kcal_100g']), 'p': float(f['protein_100g']), 'c': float(f['carbs_100g']), 'f': float(f['fat_100g']),
                  'm': {'ar': f['measure_ar'], 'en': f['measure_en'], 'g': float(f['measure_g'] or 0)}, 'src': f['source']})
# NOTE: the missing en/eg/gulf food names were filled in data/foods.json by hand (2.1.0); running this again drops them.
json.dump(foods, open(os.path.join(OUT, 'foods.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('exercises', len(items), 'foods', len(foods))
from collections import Counter
print(Counter(i['eq'] for i in items)); print(Counter(i['pat'] for i in items))
