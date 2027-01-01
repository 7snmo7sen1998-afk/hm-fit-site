// Meal weeks added in 1.4.0: India, Turkey, and the vegetarian weeks (India, Europe and international, Arab countries and Turkey).
// One line = one day: breakfast | lunch | snack | dinner (in Ramadan: suhoor | iftar | snack | late meal), each food with its grams.
// "quraish/cottage/lor" = the first of them that the region has. The amounts are a start: planDay moves them to the user's numbers.
const week = t => t.trim().split('\n').flatMap(day => day.split('|').map(meal => meal.split(',').map(x => { const [id, g] = x.trim().split(' '); return [id, Number(g)]; })));
const pick = (tpl, has) => tpl.map(ms => ms.map(([id, g]) => [id.split('/').find(has) || id.split('/')[0], g]));
const BAL = {
  in: week(`
egg 100, roti 80, cucumber 100, chaas 240 | chicken_curry 250, rice_basmati 160, chicken_breast 60, mixed_salad 100 | greek_yogurt 170, banana 120, almonds 14 | tandoori_chicken 130, roti 80, cabbage 100
oats 50, milk_low 250, apple 150, almonds 14 | rohu 180, rice_white 160, bhindi_masala 150 | roasted_chana 30, papaya 145 | chicken_breast 130, roti 80, dal_tadka 200, bottle_gourd 150
idli 120, sambar 200, egg 100 | goat 140, roti 80, spinach 150, raita 150 | greek_yogurt 170, guava 150 | shrimp 170, rice_basmati 160, bell_pepper 120, mustard_oil 7
poha 200, greek_yogurt 170, egg 50 | chicken_biryani 300, chicken_breast 80, raita 150 | orange 130, cashews 14 | pomfret 150, roti 80, cauliflower 150
dosa 80, sambar 200, egg_white 99 | keema 200, roti 80, mixed_salad 150 | greek_yogurt 170, makhana 25 | chicken_thigh 130, moong_dal 200, rice_white 120, okra 150
bread_ww 60, egg 100, tomato 100, milk_low 245 | tandoori_chicken 150, naan 90, raita 150, cucumber 100 | greek_yogurt 170, mango 165 | fish_curry 250, rice_white 150, green_beans 150
upma 200, egg 100, yogurt 170 | chicken_thigh 140, rajma 200, rice_basmati 150, cucumber 100 | chikoo 100, peanuts 20 | paneer_lf 120, roti 80, aloo_gobi 150, mixed_salad 100`),
  tr: week(`
egg 100, beyaz_peynir 30, simit 55, tomato 100, cucumber 100 | chicken_breast 150, bulgur_pilaf 180, coban 150 | greek_yogurt 170, dried_apricot 24 | ezogelin 250, tuna_water 112, bread_ww 60, lettuce 100
menemen 225, pide_bread 50, lor 50 | kofte 120, tr_pilaf 160, mixed_salad 150 | ayran 240, apple 150, hazelnuts 14 | seabass 180, potato 180, arugula 60
oats 50, milk_low 250, pekmez 10, walnuts 14 | kuru_fasulye 250, chicken_breast 100, tr_pilaf 100, cacik 150 | lor 100, pear 150 | doner_chicken 130, lavash 60, mixed_salad 150
egg 100, kasar 28, bread_ww 60, cucumber 100, olives 20 | seabream 180, bulgur_pilaf 160, arugula 60 | greek_yogurt 170, figs 100 | beef_lean 130, taze_fasulye 150, bread_ww 60
pastirma 30, egg 100, pide_bread 50, tomato 100 | chicken_thigh 150, tr_pilaf 160, spinach 150 | kefir 240, plum 140 | ezogelin 250, turkey_breast 120, bread_ww 60, coban 100
lor 150, bread_ww 60, pekmez 10, walnuts 14, tomato 100 | iskender 300, mixed_salad 100 | greek_yogurt 170, strawberries 150 | hamsi 150, leek 125, bread_ww 60
gozleme 150, ayran 240, cucumber 100 | shrimp 180, bulgur_pilaf 180, zucchini 150 | greek_yogurt 170, cherries 140 | chicken_breast 130, nohut 200, coban 150`)
};
const LOW = {
  in: week(`
egg 150, paneer 50, roti 60, tomato 100 | chicken_curry 250, roti 60, chicken_breast 60, cucumber 100 | greek_yogurt 170, papaya 145, almonds 28 | tandoori_chicken 150, mixed_salad 150, raita 150
paneer_lf 120, roti 60, bell_pepper 120 | rohu 200, rice_white 120, spinach 150, mustard_oil 10 | guava 150, peanuts 28 | chicken_thigh 150, cauliflower 150, moong_dal 150
egg 100, egg_white 66, sambar 200, coconut 20 | keema 250, roti 60, cabbage 100 | greek_yogurt 170, strawberries 150, cashews 20 | shrimp 180, bhindi_masala 150, rice_basmati 110
oats 40, greek_yogurt 170, almonds 20, apple 120 | goat 160, roti 60, baingan_bharta 200 | paneer 50, cucumber 150 | salmon 140, green_beans 150, rice_basmati 110
egg 150, bread_ww 60, spinach 100 | butter_chicken 220, chicken_breast 70, rice_basmati 110, mixed_salad 150 | chaas 240, roasted_chana 30 | pomfret 160, zucchini 150, roti 60
paneer_lf 120, dosa 80, tomato 100 | chicken_breast 170, dal_tadka 200, bitter_gourd 125, mustard_oil 10 | greek_yogurt 170, orange 130, walnuts 20 | egg_curry 215, roti 60, mixed_salad 100
egg 100, paneer 50, roti 60, cucumber 100 | tandoori_chicken 170, raita 150, rajma 150 | yogurt 170, pear 140, almonds 20 | palak_paneer 200, shrimp 120, roti 60`),
  tr: week(`
egg 150, beyaz_peynir 45, olives 20, tomato 100, bread_ww 60 | chicken_thigh 180, bulgur_pilaf 130, coban 150 | greek_yogurt 170, hazelnuts 28, plum 100 | tuna_water 112, mixed_salad 150, olive_oil 14, bread_ww 45
menemen 225, lor 100, bread_ww 45 | kofte 150, potato 150, arugula 60 | greek_yogurt 170, strawberries 150, walnuts 14 | seabass 180, spinach 150, olive_oil 10, lavash 30
lor 150, walnuts 20, tomato 100, bread_ww 60 | doner_beef 140, cacik 200, lavash 60, mixed_salad 150 | kefir 240, hazelnuts 20 | shrimp 180, zucchini 150, bulgur_pilaf 100, olive_oil 10
egg 100, kasar 28, cucumber 100, bread_ww 60, olives 20 | seabream 200, leek 125, tr_pilaf 110, olive_oil 7 | greek_yogurt 170, apple 120, almonds 20 | beef_lean 150, taze_fasulye 200, bread_ww 30
pastirma 45, egg 100, pide_bread 50, tomato 100 | chicken_breast 170, kuru_fasulye 180, coban 150, olive_oil 7 | ayran 240, hazelnuts 28 | salmon 150, arugula 60, potato 120
halloumi 56, egg 100, bread_ww 60, cucumber 100 | adana 130, bulgur_pilaf 120, mixed_salad 150 | greek_yogurt 170, cherries 140, walnuts 14 | hamsi 150, red_cabbage 150, bread_ww 45
oats 40, greek_yogurt 170, hazelnuts 20, apple 120 | karniyarik 250, chicken_breast 100, tr_pilaf 80 | lor 100, cucumber 100 | turkey_breast 140, broccoli 150, beyaz_peynir 30, bread_ww 45`)
};
const RAM = {
  in: week(`
egg 100, roti 80, yogurt 170, cucumber 100 | dates 30, dal_tadka 200, tandoori_chicken 150, rice_basmati 150, mixed_salad 150 | greek_yogurt 170, banana 100 | paneer_lf 80, bread_ww 30, tomato 100
oats 60, milk_low 250, dates 20, almonds 14 | dates 30, chicken_biryani 300, chicken_breast 60, raita 150 | guava 150, peanuts 20 | egg 100, roti 40, cucumber 100
paneer_lf 120, roti 80, tomato 100, chaas 240 | dates 30, moong_dal 200, rohu 180, rice_white 150, mixed_salad 150 | greek_yogurt 170, papaya 145 | tuna_water 112, bread_ww 45, lettuce 100
idli 120, sambar 200, egg 100 | dates 30, goat 150, roti 80, okra 150, raita 150 | greek_yogurt 170, apple 150 | roasted_chana 30, cucumber 100
egg 100, egg_white 66, bread_ww 60, spinach 80 | dates 24, chicken_curry 250, chicken_breast 60, rice_basmati 150, mixed_salad 150 | milk_low 245, mango 165 | paneer_lf 80, cucumber 100
oats 60, greek_yogurt 170, banana 120 | dates 24, chole 180, shrimp 180, naan 90, mixed_salad 150 | orange 130, almonds 20 | egg 100, bread_ww 45, tomato 100
upma 200, egg 100, yogurt 170 | dates 24, dal_tadka 200, chicken_thigh 150, roti 80, green_beans 150 | greek_yogurt 170, strawberries 150 | tuna_water 112, cucumber 100, bread_ww 45`),
  tr: week(`
egg 100, beyaz_peynir 30, bread_ww 60, ayran 240, cucumber 100 | dates 30, ezogelin 250, chicken_breast 150, bulgur_pilaf 160, coban 150 | greek_yogurt 170, banana 100 | lor 100, bread_ww 30, tomato 100
oats 60, milk_low 250, dried_apricot 24, hazelnuts 14 | dates 30, tarhana 250, kofte 130, tr_pilaf 150, mixed_salad 150 | greek_yogurt 170, apple 150 | tuna_water 112, bread_ww 45, lettuce 100
menemen 225, pide_bread 75, lor 100 | dates 30, lentil_soup 250, seabass 180, potato 180, arugula 60 | kefir 240, plum 140 | turkey_slices 84, bread_ww 45, cucumber 100
lor 150, bread_ww 75, tomato 100, walnuts 14 | dates 30, ezogelin 250, doner_chicken 140, pide_bread 50, cacik 150 | greek_yogurt 170, pear 150 | egg 100, cucumber 100, bread_ww 30
egg 100, kasar 28, bread_ww 75, cucumber 100 | dates 24, kuru_fasulye 220, chicken_breast 120, tr_pilaf 120, coban 100 | yogurt 170, strawberries 150 | tuna_water 112, bread_ww 30, tomato 100
oats 60, greek_yogurt 170, banana 120 | dates 24, lentil_soup 250, beef_lean 150, bulgur_pilaf 160, mixed_salad 150 | figs 100, hazelnuts 20 | lor 100, cucumber 100, bread_ww 30
egg 100, pastirma 30, pide_bread 50, yogurt 170, tomato 100 | dates 24, tarhana 250, seabream 170, tr_pilaf 150, spinach 150 | greek_yogurt 170, cherries 140 | turkey_slices 84, bread_ww 45, lettuce 100`)
};
// Vegetarian: no meat, poultry or fish. Eggs are in the week and leave it for the people who do not eat them.
const VEG = {
  in: week(`
poha 200, greek_yogurt 200 | soya_chunks 150, roti 80, dal_tadka 200, cucumber 100 | whey 30, banana 120 | paneer_lf 150, roti 80, spinach 150
egg 100, bread_ww 60, milk_skim 245 | rajma 200, rice_basmati 130, greek_yogurt 200, mixed_salad 100 | roasted_chana 30, apple 150, whey 30 | tofu 200, bell_pepper 120, roti 80
idli 120, sambar 200, greek_yogurt 200 | palak_paneer 200, soya_chunks 130, roti 80 | whey 30, papaya 145 | moong_dal 200, rice_white 120, paneer_lf 120, okra 150
oats 50, milk_skim 245, whey 30 | chole 200, paneer_lf 120, roti 80, cucumber 100 | greek_yogurt 170, guava 150 | soya_chunks 150, veg_pulao 200, raita 150
dosa 80, sambar 200, greek_yogurt 200 | paneer_lf 150, roti 80, bhindi_masala 150 | whey 30, mango 165 | tofu 180, dal_tadka 200, rice_basmati 120, cabbage 100
upma 200, greek_yogurt 200, almonds 14 | soya_chunks 160, rice_basmati 150, aloo_gobi 150 | milk_skim 245, roasted_chana 30, whey 15 | matar_paneer 180, paneer_lf 90, roti 80
egg 100, roti 80, yogurt 170 | khichdi 250, paneer_lf 150, mixed_salad 100 | whey 30, orange 130 | soya_chunks 150, moong_dal 150, roti 80, bottle_gourd 150`),
  intl: week(`
skyr 200, oats 50, blueberries 100, almonds 14 | tofu 200, quinoa 180, broccoli 150 | quark_low 200, apple 150 | lentil_stew 300, bread_ww 60, egg 50, mixed_salad 100
egg 100, rye_bread 90, cottage 150, tomato 100 | black_beans 180, rice_brown 150, bell_pepper 120, greek_yogurt 150 | whey 30, banana 120 | tofu 180, potato 200, green_beans 150
quark_low 250, muesli 50, strawberries 150 | chickpeas 180, couscous 120, feta 42, mixed_salad 150 | skyr 200, pear 150 | tofu 200, rice_basmati 130, zucchini 150
oats 50, milk_skim 245, whey 30, banana 100 | ratatouille 250, tofu 180, baguette 60 | cottage 200, pineapple 165 | egg 100, egg_white 99, potato 200, spinach 100
egg 100, bread_ww 60, skyr 150, cucumber 100 | pasta 180, lentils 150, mozzarella 42, arugula 60 | quark_low 200, raspberries 100 | tofu 200, sweet_potato 180, asparagus 150
quark_low 200, rye_whole 100, honey 10, walnuts 14 | pea_soup 300, bread_ww 60, cottage 150 | whey 30, orange 130 | tofu 200, rice_brown 150, cauliflower 125
skyr 200, granola 40, kiwi 90 | white_beans 200, potato 150, egg 100, mixed_salad 150 | protein_milk 330, apple 150 | tofu 180, bulgur 150, brussels 150`),
  mid: week(`
ful/white_beans 170, egg 100, bread_baladi/bread_pita_white/bread_ww 60, cucumber 100 | lentils 200, rice_white 130, greek_yogurt 200, mixed_salad 150, olive_oil 7 | whey 30, banana 120 | quraish/cottage/lor 200, bread_ww 60, tomato 100
oats 50, milk_skim/milk_low 245, whey 30, almonds 14 | white_beans 200, rice_white 130, quraish/cottage/lor 150, arugula 60 | greek_yogurt 200, apple 150 | egg 100, egg_white 99, potato 200, lettuce 100
quraish/cottage/lor 200, bread_baladi/bread_pita_white/bread_ww 60, tomato 100, olive_oil 7 | chickpeas 200, bulgur 130, greek_yogurt 170, zucchini 150 | whey 30, orange 130 | lentil_soup 300, egg 100, bread_ww 60
egg 100, egg_white 99, bread_ww 60, cucumber 100 | pasta 180, lentils 150, mozzarella 28, mixed_salad 150 | greek_yogurt 200, strawberries 150 | ful/kuru_fasulye 200, whey 30, tahini 10, bread_ww 30
greek_yogurt 200, oats 50, dates 24, walnuts 14 | lentils 200, rice_white 130, spinach 150, egg 100 | whey 30, guava/plum 150 | quraish/cottage/lor 200, potato 180, green_beans 150
ful/white_beans 170, egg 50, tahini 10, bread_baladi/bread_pita_white/bread_ww 60 | white_beans 180, bulgur 130, quraish/cottage/lor 150, mixed_salad 150 | greek_yogurt 200, mango 165 | whey 30, lentil_soup 250, bread_ww 60, tomato 100
egg 100, quraish/cottage/lor 150, bread_ww 60, tomato 100 | chickpeas 200, rice_white 120, greek_yogurt 200, eggplant 100 | whey 30, dates 24, milk_skim/milk_low 245 | lentils 180, mozzarella 28, pasta 120, broccoli 150`)
};
const VEG_LOW = {
  in: week(`
paneer_lf 150, roti 60, tomato 100, almonds 14 | soya_chunks 180, palak_paneer 200, roti 40 | greek_yogurt 200, papaya 145, almonds 20 | tofu 200, cabbage 100, moong_dal 120
egg 100, paneer 50, bread_ww 45, spinach 100 | rajma 180, paneer_lf 150, cucumber 100 | whey 30, guava 150, peanuts 28 | soya_chunks 160, baingan_bharta 200, roti 60
greek_yogurt 200, apple 120, walnuts 28 | tofu 220, rice_basmati 100, bell_pepper 120 | roasted_chana 30, whey 30 | matar_paneer 200, paneer_lf 100, roti 40
egg 100, egg_white 66, dosa 80, coconut 20 | soya_chunks 180, raita 150, aloo_gobi 150, mustard_oil 7 | greek_yogurt 170, strawberries 150, cashews 20 | paneer_lf 150, bhindi_masala 150, roti 60
paneer_lf 150, roti 60, cucumber 100, peanuts 14 | tofu 200, dal_tadka 200, cauliflower 150 | whey 30, pear 140, almonds 20 | soya_chunks 160, paneer_masala 120, roti 40
oats 40, whey 30, almonds 20, milk_skim 245 | paneer_lf 160, chole 180, mixed_salad 150 | greek_yogurt 200, orange 130, walnuts 14 | tofu 200, zucchini 150, rice_basmati 90
egg 100, paneer 50, roti 40, tomato 100 | soya_chunks 180, sambar 200, green_beans 150, coconut 20 | greek_yogurt 200, peanuts 20 | paneer_lf 150, bottle_gourd 150, roti 60, mustard_oil 7`),
  intl: week(`
egg 100, cottage 150, rye_whole 50, tomato 100, avocado 70 | tofu 220, quinoa 120, broccoli 150, olive_oil 7 | skyr 200, raspberries 140, walnuts 20 | lentils 120, feta 56, mixed_salad 150
skyr 250, blueberries 100, flaxseed 10, almonds 20 | egg 100, egg_white 99, potato 150, spinach 100, olive_oil 7 | whey 30, apple 150 | tofu 200, avocado 70, green_beans 150
quark_low 250, strawberries 150, walnuts 20 | tofu 200, black_beans 120, bell_pepper 150 | cottage 150, cucumber 100, pumpkin_seeds 14 | mozzarella 84, arugula 60, chickpeas 100, rye_bread 45
egg 100, gouda 28, rye_bread 45, cucumber 100 | tofu 220, zucchini 150, rice_brown 100, olive_oil 7 | skyr 200, kiwi 90, hazelnuts 20 | cottage 200, greek_salad 250, bread_ww 30
oats 40, skyr 200, almond_butter 16, raspberries 100 | ratatouille 250, tofu 200, goat_cheese 30 | whey 30, pear 140, almonds 14 | egg 100, egg_white 66, leek 125, potato 150
cottage 200, peach 150, walnuts 20 | tofu 220, sweet_potato 150, kale 130, olive_oil 7 | quark_low 200, plum 100, sunflower_seeds 14 | white_beans 150, feta 42, mixed_salad 150
egg 100, emmental 28, rye_whole 50, mushrooms 100 | lentils 150, tofu 180, cauliflower 125, olive_oil 10 | skyr 200, blueberries 100, almonds 20 | quark_low 200, avocado 70, bread_ww 45, tomato 100`),
  mid: week(`
egg 100, quraish/cottage/lor 150, bread_ww 45, olives 20, tomato 100 | lentils 180, greek_yogurt 200, mixed_salad 150, olive_oil 10 | whey 30, strawberries 150, almonds 20 | quraish/cottage/lor 200, cucumber 100, bread_ww 45, walnuts 14
greek_yogurt 250, walnuts 20, apple 120 | white_beans 180, egg 100, arugula 60, olive_oil 10 | whey 30, almonds 28 | quraish/cottage/lor 200, zucchini 150, potato 150, olive_oil 7
quraish/cottage/lor 200, bread_baladi/bread_pita_white/bread_ww 50, tomato 100, olive_oil 10 | chickpeas 170, greek_yogurt 200, spinach 150 | whey 30, orange 130, cashews 20 | egg 100, egg_white 99, mixed_salad 150, bread_ww 45, olive_oil 7
oats 40, whey 30, almonds 20, milk_skim/milk_low 245 | lentils 180, mozzarella 56, eggplant 100, olive_oil 7 | greek_yogurt 200, guava/plum 150 | quraish/cottage/lor 200, lettuce 100, tahini 20, bread_ww 30
egg 100, cheddar/kasar 28, bread_ww 45, cucumber 100 | ful/kuru_fasulye 200, greek_yogurt 200, mixed_salad 150, olive_oil 10 | whey 30, peanuts 28 | quraish/cottage/lor 200, broccoli 150, potato 130
quraish/cottage/lor 200, walnuts 20, tomato 100, bread_ww 45 | white_beans 180, mozzarella 42, bell_pepper 120 | greek_yogurt 200, strawberries 150, almonds 20 | whey 30, lentil_soup 250, egg 100, olive_oil 7
egg 100, greek_yogurt 170, avocado 70, bread_ww 45 | chickpeas 170, quraish/cottage/lor 200, cucumber 100, tahini 15 | whey 30, apple 120, pistachios 20 | lentils 150, mozzarella 42, cauliflower 125, olive_oil 7`)
};
// the vegetarian week in Ramadan: dates open iftar, half of the dinner goes to it and the rest is the late meal
const ramadanOf = w => w.map((ms, i) => i % 4 === 1 ? [['dates', 24], ...ms] : i % 4 === 3 ? ms.slice(0, 2) : ms);
export const WEEKS = { bal: BAL, low: LOW, ram: RAM };
const made = new Map();
export function vegWeek(region, kind, has) {
  const key = region + kind; if (!made.has(key)) { const src = kind === 'low' ? VEG_LOW : VEG, w = pick(src[region] || src.mid, has); made.set(key, kind === 'ram' ? ramadanOf(w) : w); } return made.get(key);
}
// the second snack of these regions comes first
export const SNACKS = {
  in: [[['chaas', 240], ['roasted_chana', 30]], [['makhana', 25], ['almonds', 14]], [['greek_yogurt', 170], ['papaya', 145]], [['guava', 150], ['cashews', 14]]],
  tr: [[['ayran', 240], ['hazelnuts', 14]], [['dried_figs', 40], ['walnuts', 14]], [['greek_yogurt', 170], ['plum', 140]], [['lor', 100], ['cucumber', 100]]]
};
