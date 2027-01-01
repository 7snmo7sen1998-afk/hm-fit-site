// s: 1 = a small, simple one (a line or a number in a corner); the rest are medium or large. The user can resize any of them.
// Photo stickers (1.1.0). Each sticker is a small piece of HTML drawn over the photo on a 270 x 480 stage and saved at
// 1080 x 1920 (4x). Guys: 27 styles, girls: 32 styles; the first 5 of each are shown first, the rest under "See more".
// d = { title, min, vol, prs, weeks, name, date, lifts:[[name, text, pr]], muscles:[...], trend:[vol...], up, done, goal, kcal }
const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// a long day name gets smaller letters and wraps to two lines, so it stays inside the frame
const long = t => { const k = String(t || '').length; return k > 13 ? ` style="font-size:${k > 26 ? 17 : k > 19 ? 20 : 24}px;line-height:1.15"` : ''; };
const n0 = v => Number(v || 0).toLocaleString('en-US');
const tons = v => (Number(v || 0) / 1000).toFixed(1);
const kgs = v => { const x = Math.round(Number(v || 0)); return x >= 10000 ? (x / 1000).toFixed(1) + 'K' : x.toLocaleString('en-US'); }; // 1.1.0: kg everywhere, not tonnes
const HEART = '<svg viewBox="0 0 100 92" class="hs"><path d="M50 90C22 70 4 52 4 32 4 16 16 4 30 4c9 0 16 5 20 13 4-8 11-13 20-13 14 0 26 12 26 28 0 20-18 38-46 58z"/></svg>';
const BOW = '<svg viewBox="0 0 120 80" class="bow"><defs><linearGradient id="bw" x1="0" x2="1"><stop offset="0" stop-color="#FF4F9A"/><stop offset="1" stop-color="#FF8FB8"/></linearGradient></defs><path fill="url(#bw)" d="M60 40C44 22 14 6 8 18c-6 12 0 34 10 40 10 6 30-6 42-18zM60 40c16-18 46-34 52-22 6 12 0 34-10 40-10 6-30-6-42-18z"/><path fill="#E23B83" d="M60 40l-14 34 10-4 4 8 4-8 10 4z"/><rect x="50" y="30" width="20" height="20" rx="8" fill="#FF6FA8"/></svg>';
const WING = '<svg viewBox="0 0 200 140" class="wing"><defs><linearGradient id="wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF8FB8"/><stop offset=".5" stop-color="#C9A2FF"/><stop offset="1" stop-color="#FFB38A"/></linearGradient></defs><g fill="url(#wg)" stroke="#fff" stroke-width="3"><path d="M100 70C80 20 20 0 10 30 2 56 40 76 96 74z"/><path d="M100 70C120 20 180 0 190 30c8 26-30 46-86 44z"/><path d="M98 76C70 80 36 100 44 124c8 20 44 6 56-40z"/><path d="M102 76c28 4 62 24 54 48-8 20-44 6-56-40z"/></g><rect x="96" y="44" width="8" height="70" rx="4" fill="#5B2A45"/></svg>';
const flower = (done, goal) => { const k = Math.max(1, Math.min(7, goal || 5)); return `<svg viewBox="0 0 100 100">${Array.from({ length: k }, (_, i) => `<ellipse cx="50" cy="22" rx="${k > 5 ? 11 : 13}" ry="20" transform="rotate(${i * 360 / k} 50 50)" fill="${i < done ? '#FF4F9A' : '#FFD3E4'}"/>`).join('')}<circle cx="50" cy="50" r="17" fill="#FFE08A"/><text x="50" y="47" text-anchor="middle" font-size="8" font-family="Baloo Bhaijaan 2" fill="#7a3b10">WEEK</text><text x="50" y="59" text-anchor="middle" font-size="14" font-weight="800" font-family="Baloo Bhaijaan 2" fill="#7a3b10">${done}/${k}</text></svg>`; };
const spark = (a = []) => { const v = a.length > 1 ? a : [1, 1]; const mx = Math.max(...v), mn = Math.min(...v), w = 200, h = 60; const pts = v.map((y, i) => `${(i / (v.length - 1) * w).toFixed(1)},${(h - 6 - (mx === mn ? .5 : (y - mn) / (mx - mn)) * (h - 12)).toFixed(1)}`); return `<svg viewBox="0 0 ${w} ${h}" class="spk"><polyline points="${pts.join(' ')}" fill="none" stroke="#C8F542" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[pts.length - 1].split(',')[0]}" cy="${pts[pts.length - 1].split(',')[1]}" r="6" fill="#C8F542"/></svg>`; };
const lifts = d => (d.lifts || []).slice(0, 3);
// 1.3.0 helpers: Arabic counts, a title that fits the ticket, and bars from the last sessions' real volumes (none without them)
const minAr = m => `${m} ${m >= 3 && m <= 10 ? 'دقايق' : 'دقيقة'}`, prAr = k => (k === 1 ? 'رقم جديد' : k === 2 ? 'رقمين جداد' : k <= 10 ? k + ' أرقام جديدة' : k + ' رقم جديد');
const fitPx = t => { const k = String(t || '').split(/\s+/).reduce((m, w) => Math.max(m, w.length), 1); return Math.max(15, Math.min(38, Math.floor(290 / k), String(t || '').length > 16 ? 24 : 38)); };
const volBars = (a = []) => { const v = a.filter(x => x > 0).slice(-7); if (v.length < 3) return ''; const mx = Math.max(...v); return `<div class="bars">${v.map(x => `<i style="height:${Math.max(12, Math.round(x / mx * 100))}%"></i>`).join('')}</div>`; };
// the user's own order (1.3.0): favourites, then recently used, then the first five, then the rest
export const orderStickers = (list, fav = [], rec = []) => { const by = id => list.find(s => s.id === id), ids = [...new Set([...fav, ...rec, ...list.map(s => s.id)])]; return ids.map(by).filter(Boolean); };
const BAR = '<svg viewBox="0 0 60 20"><path d="M4 6v8M9 3v14M51 3v14M56 6v8M9 10h42" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
const map = d => (d.map ? `<div class="mp">${d.map}</div>` : '');
export const bySize = (l, z) => (z === 's' ? l.filter(x => x.s) : z === 'l' ? l.filter(x => !x.s) : l);
export const STICKERS = [
  // ---------- guys ----------
  { id: 'g_glass', girl: 0, name: 'Glass card', html: d => `<div class="st s-glass"><div class="t">${e(d.title)}</div><div class="row3"><span><b>${d.min}</b>min</span><span><b>${n0(d.vol)}</b>kg</span><span><b>${d.prs}</b>PRs</span></div>${d.weeks ? `<div class="fl">🔥 ${d.weeks} weeks streak</div>` : ''}</div>` },
  { id: 'g_big', girl: 0, name: 'Big numbers', html: d => `<div class="st s-big"><div><b>${d.min}</b><i>MIN</i></div><div><b>${kgs(d.vol)}</b><i>KG LIFTED</i></div><div><b>${d.prs}</b><i>NEW PRs</i></div></div>` },
  { id: 'g_player', girl: 0, name: 'Player card', html: d => `<div class="st s-fut"><div class="top"><b>${Math.min(99, 60 + d.prs * 6 + Math.round(d.vol / 1000) * 2 + Math.min(10, d.weeks || 0))}</b><span>PWR</span><i>${e(String(d.title).split(' ')[0])}</i></div><div class="nm">${e(String(d.name || 'HMFIT').toUpperCase().slice(0, 12))}</div><div class="gr"><span><b>${d.min}</b>MIN</span><span><b>${kgs(d.vol)}</b>KG</span><span><b>${d.prs}</b>PRs</span><span><b>${d.weeks || 0}W</b>STREAK</span></div></div>` },
  { id: 'g_band', girl: 0, name: 'Beast mode', html: d => `<div class="st s-band"><div class="bd"><b>BEAST MODE</b><span>${e(d.title)} · ${d.min} MIN · ${n0(d.vol)} KG · ${d.prs} PRs</span></div></div>` },
  { id: 'g_score', girl: 0, name: 'Scoreboard', html: d => `<div class="st s-score"><div class="hd">HMFIT ARENA · ${e(d.title)}</div><div class="cells"><span><i>TIME</i><b>${d.min}:00</b></span><span><i>VOLUME</i><b>${n0(d.vol)}</b></span><span><i>PR</i><b>${d.prs}</b></span></div></div>` },
  { id: 'g_rcpt', girl: 0, name: 'Receipt', html: d => `<div class="st s-rcpt"><div class="h">HMFIT · WORKOUT RECEIPT</div>${lifts(d).map(l => `<div class="l"><span>${e(l[0])}</span><span>${e(l[1])}${l[2] ? ' ★' : ''}</span></div>`).join('')}<div class="d"></div><div class="l b"><span>TOTAL</span><span>${n0(d.vol)} kg · ${d.min} min</span></div><div class="bc"></div></div>` },
  { id: 'g_badge', girl: 0, name: 'Week badge', html: d => `<div class="st s-badge"><div class="c"><span>WEEK</span><b>${d.weeks || 1}</b><span>🔥 STREAK</span></div><div class="cap">${e(d.title)} done · ${d.min} min</div></div>` },
  { id: 'g_line', s: 1, girl: 0, name: 'Minimal', html: d => `<div class="st s-line"><b>${e(d.title)}</b><i></i><span>${d.min} MIN &nbsp;·&nbsp; ${n0(d.vol)} KG &nbsp;·&nbsp; ${d.prs} PR</span></div>` },
  { id: 'g_trend', girl: 0, name: 'Progress line', html: d => `<div class="st s-trend"><div class="r"><b>${e(d.title)}</b>${d.up != null ? `<span class="${d.up >= 0 ? 'up' : 'dn'}">${d.up >= 0 ? '▲' : '▼'} ${Math.abs(d.up)}%</span>` : ''}</div>${spark(d.trend)}<div class="s">VOLUME · LAST ${Math.max(2, (d.trend || []).length)} SESSIONS</div></div>` },
  { id: 'g_musc', girl: 0, name: 'Muscles hit', html: d => `<div class="st s-musc"><div class="h">MUSCLES HIT</div>${(d.muscles || []).slice(0, 4).map((m, i) => `<div class="m"><span>${e(m)}</span><i style="width:${100 - i * 18}%"></i></div>`).join('')}<div class="f">${d.min} min · ${n0(d.vol)} kg</div></div>` },
  // new in 1.3.0
  { id: 'g_plate', girl: 0, name: 'Plate PR', html: d => { const l = lifts(d)[0], m = l && /^([\d.,]+)\s*(\S+)/.exec(l[1]); return `<div class="st n-plate"><div class="pl"><b>${m ? e(m[1]) : d.min}</b><span>${m ? e(m[2].toUpperCase().slice(0, 6)) : 'MIN'}</span></div><div class="cap">${m ? e(l[0]).toUpperCase() + (l[2] ? ' PR ★ NEW' : ' · TOP SET') : e(d.title)}</div></div>`; } },
  { id: 'g_wahsh', girl: 0, name: 'عاش يا وحش', html: d => `<div class="st n-ar"><b>عاش يا وحش</b><span><bdi>${e(d.title)}</bdi> · ${minAr(d.min)}${d.prs ? ' · ' + prAr(d.prs) : ''}</span></div>` },
  { id: 'g_ticket', girl: 0, name: 'Workout ticket', html: d => `<div class="st n-tk"><div class="a"><i>HMFIT · ADMIT ONE</i><b style="font-size:${fitPx(d.title)}px">${e(d.title)}</b><i>NO SKIPPING ALLOWED</i></div><div class="b"><b>${d.min}</b><span>MIN</span></div></div>` },
  { id: 'g_kcal', girl: 0, name: 'Calories burned', html: d => `<div class="st n-kc"><div class="t">${d.kcal ? `<b>${d.kcal}</b><span>KCAL<br>BURNED</span>` : `<b>${d.min}</b><span>MIN<br>TRAINED</span>`}</div>${volBars(d.trend)}<div class="s">${e(d.title)} · ${d.min} MIN</div></div>` },
  // small and simple
  { id: 'g_s_min', s: 1, girl: 0, name: 'Corner minutes', html: d => `<div class="st q-min"><b>${d.min}</b><span>min</span></div>` },
  { id: 'g_s_line', s: 1, girl: 0, name: 'Side line', html: d => `<div class="st q-side"><b>${e(d.title)}</b><span>${d.min} min / ${n0(d.vol)} kg</span></div>` },
  { id: 'g_s_date', s: 1, girl: 0, name: 'Film date', html: d => `<div class="st q-film">${e(d.date)} <i>${d.min}'</i></div>` },
  { id: 'g_s_kg', s: 1, girl: 0, name: 'Kilos', html: d => `<div class="st q-kg"><b>${n0(d.vol)}</b><span>kg today</span></div>` },
  { id: 'g_s_done', s: 1, girl: 0, name: 'Done', html: d => `<div class="st q-done"><i>✓</i>${e(d.title)}</div>` },
  { id: 'g_s_bar', s: 1, girl: 0, name: 'Barbell', html: d => `<div class="st q-bar">${BAR}<span>${d.min} min</span></div>` },
  { id: 'g_s_ar', s: 1, girl: 0, name: 'تمّت', html: d => `<div class="st q-ar"><b>تمّت</b><span>${minAr(d.min)}</span></div>` },
  { id: 'g_s_pr', s: 1, girl: 0, name: 'Best set', html: d => { const l = lifts(d)[0]; return `<div class="st q-pr"><span>${l ? e(l[0]) : e(d.title)}</span><b>${l ? e(l[1]) : d.min + ' min'}</b></div>`; } },
  // medium and large
  { id: 'g_huge', behind: 1, girl: 0, name: 'Huge number', html: d => `<div class="st m-huge"><b>${d.min}</b><span>MINUTES OF ${e(d.title)}</span></div>` },
  { id: 'g_map', girl: 0, name: 'Muscle map', html: d => `<div class="st m-map">${map(d)}<div class="tx"><b>${e(d.title)}</b><span>${(d.muscles || []).slice(0, 4).map(e).join(' · ') || d.min + ' min'}</span></div></div>` },
  { id: 'g_rec', girl: 0, name: 'New record', html: d => { const l = lifts(d).find(x => x[2]) || lifts(d)[0]; return `<div class="st m-rec"><i>${l && l[2] ? 'NEW RECORD' : 'TOP SET'}</i><b>${l ? e(l[1]) : d.min + ' MIN'}</b><span>${l ? e(l[0]) : e(d.title)}</span></div>`; } },
  { id: 'g_cover', girl: 0, name: 'Magazine', html: d => `<div class="st m-cov"><div class="h">STRONG</div><div class="a"><b>${d.min} MIN</b><span>${e(d.title)}</span></div><div class="z"><b>${n0(d.vol)} KG</b><span>${d.prs ? d.prs + ' new records' : 'no days wasted'}</span></div><div class="f">${e(d.date)} · WEEK ${d.weeks || 1}</div></div>` },
  { id: 'g_strip', girl: 0, name: 'Film strip', html: d => `<div class="st m-strip"><u></u><div><span>${e(d.title)}</span><span>${d.min} MIN</span><span>${kgs(d.vol)} KG</span></div><u></u></div>` },
  // ---------- girls ----------
  { id: 'w_heart', girl: 1, name: 'Heart', html: d => `<div class="st w-heart">${HEART}<div class="in"><b>${e(d.title)}</b><span>${d.min} min · ${n0(d.vol)} kg</span>${d.prs ? `<span>✦ ${d.prs} new PRs ✦</span>` : ''}</div></div>` },
  { id: 'w_glow', girl: 1, name: 'Glow Up', html: d => `<div class="st w-glow">${BOW}<div class="gl">Glow Up ✦</div><div class="pill">${d.min} min · ${kgs(d.vol)} kg · ${d.prs} PRs</div></div>` },
  { id: 'w_mag', girl: 1, name: 'Magazine', html: d => `<div class="st w-mag"><div class="mh">HMFit <i>girl</i></div><div class="iss">ISSUE ${String(d.weeks || 1).padStart(2, '0')} · ${e(d.date)}</div><div class="cl c1"><b>${d.min} min</b>glow session</div>${lifts(d)[0] ? `<div class="cl c2"><b>${d.prs ? d.prs + ' new PRs' : e(lifts(d)[0][1])}</b>${e(lifts(d)[0][0])}</div>` : ''}<div class="cl c3">♥ Week ${d.weeks || 1} streak</div></div>` },
  { id: 'w_holo', girl: 1, name: 'Holo card', html: d => `<div class="st w-holo"><i class="sh"></i><b>Strong is the new pretty</b><span>${e(d.title)} · ${d.min} min · ${d.prs} PRs</span></div>` },
  { id: 'w_wing', girl: 1, name: 'Butterfly', html: d => `<div class="st w-wing">${WING}<div class="tx"><b>${e(d.title)}</b><span>${d.min} min · ${kgs(d.vol)} kg</span></div></div>` },
  { id: 'w_pola', girl: 1, pola: 1, name: 'Polaroid', html: d => `<div class="st w-pola"><div class="pw">{{PHOTO}}</div><div class="tx">${e(d.title)} ♥ ${d.min} min</div>${lifts(d)[0] ? `<div class="tx2">${e(lifts(d)[0][0])} ${e(lifts(d)[0][1])}${lifts(d)[0][2] ? ' ✦ new PR' : ''}</div>` : ''}</div>` },
  { id: 'w_chips', girl: 1, name: 'Chips', html: d => `<div class="st w-chips"><span class="k1">♥ ${d.min} min</span><span class="k2">✦ ${kgs(d.vol)} kg lifted</span><span class="k3">${e(d.title)}</span>${d.prs ? `<span class="k4">${d.prs} PRs ★</span>` : ''}</div>` },
  { id: 'w_gold', girl: 1, name: 'Gold frame', html: d => `<div class="st w-gold"><i class="c a">✦</i><i class="c b">✦</i><i class="c d">✦</i><i class="c e">✦</i><div class="cap"><b${long(d.title)}>${e(d.title)}</b><span>${d.min} min · ${n0(d.vol)} kg</span></div></div>` },
  { id: 'w_flower', s: 1, girl: 1, name: 'Week flower', html: d => `<div class="st w-flower">${flower(d.done || 1, d.goal || 3)}<span>${d.done || 1} / ${d.goal || 3} ♥</span></div>` },
  { id: 'w_bub', girl: 1, name: 'I did it', html: d => `<div class="st w-bub"><div class="b">I did it! ♥<small>${d.min} min · ${d.prs} PRs</small></div><i class="h1">♥</i><i class="h2">♥</i><div class="stamp">${e(d.date)}</div></div>` },
  { id: 'w_spark', girl: 1, name: 'Sparkle badge', html: d => `<div class="st w-spark"><div class="c"><span>WEEK</span><b>${d.weeks || 1}</b><span>♥ STREAK ♥</span></div><i class="s1">✦</i><i class="s2">✦</i><i class="s3">♥</i><div class="cap">Well done, queen</div></div>` },
  { id: 'w_rib', girl: 1, name: 'Ribbon', html: d => `<div class="st w-rib"><div class="rb"><b>${e(d.title)} ✦</b></div><div class="sub">${d.min} min · ${n0(d.vol)} kg · ${d.prs} PRs</div></div>` },
  { id: 'w_selfcare', girl: 1, name: 'Self-care receipt', html: d => `<div class="st w-rc"><div class="h">♥ SELF-CARE RECEIPT ♥</div><div class="l"><span>${e(d.title)}</span><span>${d.min} min</span></div><div class="l"><span>Weights lifted</span><span>${n0(d.vol)} kg</span></div><div class="l"><span>New PRs</span><span>${d.prs}</span></div><div class="l"><span>Excuses</span><span>0</span></div><div class="d"></div><div class="l b"><span>TOTAL</span><span>Priceless ✦</span></div></div>` },
  { id: 'w_mirror', girl: 1, name: 'Mirror lights', html: d => `<div class="st w-mir">${Array.from({ length: 14 }, (_, i) => { const a = Math.PI + i * Math.PI / 13; return `<i style="left:${(121 + 112 * Math.cos(a) - 5).toFixed(1)}px;top:${(118 + 112 * Math.sin(a) - 5).toFixed(1)}px"></i>`; }).join('')}<div class="cap"><b${long(d.title)}>${e(d.title)}</b><span>${d.min} min ✦ ${d.prs} PRs</span></div></div>` },
  { id: 'w_script', s: 1, girl: 1, name: 'She lifts', html: d => `<div class="st w-scr"><b>she lifts.</b><span>${e(d.title)} · ${d.min} min · ${n0(d.vol)} kg</span></div>` },
  // new in 1.3.0
  { id: 'w_batala', girl: 1, name: 'بطلة النهارده', html: d => `<div class="st n-arg"><b>بطلة النهارده</b><span>♥ <bdi>${e(d.title)}</bdi> · ${minAr(d.min)} ♥</span></div>` },
  { id: 'w_bow', girl: 1, name: 'Bow', html: d => `<div class="st n-bow"><svg viewBox="0 0 160 90"><g stroke="#fff" stroke-width="3"><path d="M80 45C60 10 14 4 10 30c-3 22 30 30 66 18z" fill="#FF6FA8"/><path d="M80 45c20-35 66-41 70-15 3 22-30 30-66 18z" fill="#FF6FA8"/><path d="M74 50 56 86l16-6 6 10 6-38z" fill="#E8457F"/><path d="M86 50l18 36-16-6-6 10-6-38z" fill="#E8457F"/><rect x="68" y="34" width="24" height="22" rx="9" fill="#FFB6D2"/></g></svg><b${long(d.title)}>${e(d.title)}</b><span>${d.min} min · ${n0(d.vol)} kg${d.prs ? ' · ' + d.prs + ' PRs' : ''}</span></div>` },
  { id: 'w_club', girl: 1, name: 'Strong girl club', html: () => `<div class="st n-stamp"><svg viewBox="0 0 140 140"><defs><path id="sc" d="M70 70m-50 0a50 50 0 1 1 100 0a50 50 0 1 1-100 0"/></defs><circle cx="70" cy="70" r="66" fill="#FFE3EE" stroke="#E5457D" stroke-width="4"/><circle cx="70" cy="70" r="40" fill="none" stroke="#E5457D" stroke-width="2" stroke-dasharray="4 4"/><text font-size="13" font-weight="800" fill="#B8245A" letter-spacing="3" font-family="Barlow Condensed"><textPath href="#sc">STRONG GIRL CLUB ♥ STRONG GIRL CLUB ♥</textPath></text><text x="70" y="66" text-anchor="middle" font-size="12" font-weight="700" fill="#B8245A" font-family="Baloo Bhaijaan 2">MEMBER</text><text x="70" y="86" text-anchor="middle" font-size="22" font-weight="800" fill="#E5457D" font-family="Baloo Bhaijaan 2">${new Date().getFullYear()}</text></svg></div>` },
  { id: 'w_cherry', s: 1, girl: 1, name: 'Sweet & Strong', html: d => `<div class="st n-chr"><svg viewBox="0 0 80 80"><path d="M40 8c-6 10-14 22-22 36M40 8c4 12 10 24 20 38" stroke="#3F7A3A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M40 8c8-6 18-4 22 2-8 4-16 2-22-2z" fill="#58A350"/><circle cx="18" cy="54" r="16" fill="#E8274F"/><circle cx="60" cy="56" r="16" fill="#E8274F"/><circle cx="13" cy="48" r="4" fill="#fff" opacity=".7"/><circle cx="55" cy="50" r="4" fill="#fff" opacity=".7"/></svg><div><b>Sweet &amp; Strong</b><span>${d.min} min${d.prs ? ` ✦ ${d.prs} PRs` : ''}</span></div></div>` },
  { id: 'w_candy', s: 1, girl: 1, name: 'Calories candy', html: d => `<div class="st n-cdy"><b>${d.kcal || d.min}</b><span>${d.kcal ? 'kcal burned' : 'min of glow'} ✦</span><i></i></div>` },
  // small and simple
  { id: 'w_s_heart', s: 1, girl: 1, name: 'Tiny heart', html: d => `<div class="st v-h"><i>♥</i>${d.min} min</div>` },
  { id: 'w_s_done', s: 1, girl: 1, name: 'done.', html: d => `<div class="st v-done"><b>done.</b><span>${e(d.title.toLowerCase())}</span></div>` },
  { id: 'w_s_date', s: 1, girl: 1, name: 'Pink date', html: d => `<div class="st v-date">${e(d.date)} ♡</div>` },
  { id: 'w_s_ring', s: 1, girl: 1, name: 'Ring', html: d => `<div class="st v-ring"><b>${d.min}</b><span>min</span></div>` },
  { id: 'w_s_ar', s: 1, girl: 1, name: 'خلصت تمريني', html: d => `<div class="st v-ar">خلصت تمريني ♡<span>${minAr(d.min)}</span></div>` },
  { id: 'w_s_star', s: 1, girl: 1, name: 'Star line', html: d => `<div class="st v-star"><i>✦</i><span>${e(d.title)}</span><i>✦</i></div>` },
  { id: 'w_s_kg', s: 1, girl: 1, name: 'Kilos', html: d => `<div class="st v-kg"><b>${n0(d.vol)}</b> kg, lifted by me</div>` },
  { id: 'w_s_wk', s: 1, girl: 1, name: 'Week dots', html: d => `<div class="st v-dots">${Array.from({ length: Math.max(1, Math.min(7, d.goal || 3)) }, (_, i) => `<i class="${i < (d.done || 0) ? 'on' : ''}"></i>`).join('')}<span>this week</span></div>` },
  // medium and large
  { id: 'w_huge', behind: 1, girl: 1, name: 'Huge number', html: d => `<div class="st m-hugew"><b>${d.min}</b><span>minutes for me ♡</span></div>` },
  { id: 'w_map', girl: 1, name: 'Muscle map', html: d => `<div class="st m-map w">${map(d)}<div class="tx"><b>${e(d.title)}</b><span>${(d.muscles || []).slice(0, 4).map(e).join(' · ') || d.min + ' min'}</span></div></div>` },
  { id: 'w_strip', girl: 1, name: 'Film strip', html: d => `<div class="st m-strip w"><u></u><div><span>${e(d.title)}</span><span>${d.min} MIN</span><span>♥</span></div><u></u></div>` },
  { id: 'w_note', girl: 1, name: 'Sticky note', html: d => `<div class="st m-note"><b>To do</b><span><i>✓</i>${e(d.title)}</span><span><i>✓</i>${d.min} min</span><span><i>✓</i>be proud ♡</span></div>` }
];
// ---------- "snap anytime" (from the home card, 1.1.0 add-on): no workout numbers, only the day, the date and the streak ----------
// a = { day: 'LEG DAY', split: 'Legs', n: days with HMFit, date: '24 DEC', weeks, time: '18:40', name }
export const ANY = [
  { id: 'a_day', girl: 0, name: 'Day name', html: a => `<div class="st a-day"><b>${e(a.day)}</b><span>${e(a.date)} · HMFIT</span></div>` },
  { id: 'a_go', girl: 0, name: "Let's go", html: a => `<div class="st a-go"><i>LET'S</i><b>GO</b><span>${e(a.day)}</span></div>` },
  { id: 'a_logo', s: 1, girl: 0, nologo: 1, name: 'Streak', html: a => `<div class="st a-logo"><img src="./img/hmfit-mark.svg" alt=""><span class="dt">${e(a.date)}</span><span class="fl">🔥 WEEK ${a.weeks || 1}</span></div>` },
  { id: 'a_dayn', girl: 0, name: 'Day N', html: a => `<div class="st a-dayn"><span>DAY</span><b>${a.n || 1}</b><i>BUILDING THE BEST VERSION</i></div>` },
  { id: 'a_gym', girl: 0, name: 'Gym time', html: a => `<div class="st a-gym"><span class="c">${e(a.time)}</span><b>GYM TIME</b><span class="s">${e(a.day)}</span></div>` },
  { id: 'a_tick', girl: 0, name: 'Ticket', html: a => `<div class="st a-tick"><div class="l"><span>ADMIT ONE</span><b>${e(a.day)}</b><span>${e(a.date)}</span></div><div class="r"><b>${a.weeks || 1}</b><span>WK</span></div></div>` },
  { id: 'a_s_time', s: 1, girl: 0, name: 'Corner time', html: a => `<div class="st q-min"><b>${e(a.time)}</b></div>` },
  { id: 'a_s_date', s: 1, girl: 0, name: 'Film date', html: a => `<div class="st q-film">${e(a.date)} <i>${e(a.time)}</i></div>` },
  { id: 'a_s_line', s: 1, girl: 0, name: 'Side line', html: a => `<div class="st q-side"><b>${e(a.day)}</b><span>${e(a.date)}</span></div>` },
  { id: 'a_s_bar', s: 1, girl: 0, name: 'Barbell', html: a => `<div class="st q-bar">${BAR}<span>week ${a.weeks || 1}</span></div>` },
  { id: 'a_s_ar', s: 1, girl: 0, name: 'في الجيم', html: a => `<div class="st q-ar"><b>في الجيم</b><span><bdi>${e(a.time)}</bdi></span></div>` },
  { id: 'a_huge', behind: 1, girl: 0, name: 'Huge day', html: a => `<div class="st m-huge"><b>${a.n || 1}</b><span>DAYS WITH HMFIT</span></div>` },
  { id: 'b_day', girl: 1, name: 'Day name', html: a => `<div class="st b-day">${BOW}<b>${e(a.day.toLowerCase())} ♡</b><span>${e(a.date)}</span></div>` },
  { id: 'b_glow', girl: 1, name: 'Main character', html: a => `<div class="st b-glow"><b>main character energy</b><span>✦ ${e(a.date)} ✦</span></div>` },
  { id: 'b_logo', s: 1, girl: 1, nologo: 1, name: 'Streak hearts', html: a => `<div class="st b-logo"><img src="./img/hmfit-mark.svg" alt=""><span>${'♥'.repeat(Math.min(5, a.weeks || 1))} week ${a.weeks || 1}</span></div>` },
  { id: 'b_dayn', girl: 1, pola: 1, name: 'Day N polaroid', html: a => `<div class="st w-pola"><div class="pw">{{PHOTO}}</div><div class="tx">Day ${a.n || 1} ♡</div><div class="tx2">${e(a.date)} · HMFit girl</div></div>` },
  { id: 'b_era', s: 1, girl: 1, name: 'Gym girl era', html: a => `<div class="st b-era"><span class="k">in my</span><b>gym girl era</b><i>✦</i></div>` },
  { id: 'b_chips', girl: 1, name: 'Glow chips', html: a => `<div class="st w-chips"><span class="k1">♥ ${e(a.day.toLowerCase())}</span><span class="k2">✦ glow session</span><span class="k3">${e(a.date)}</span><span class="k4">week ${a.weeks || 1} ★</span></div>` },
  { id: 'b_s_heart', s: 1, girl: 1, name: 'Tiny heart', html: a => `<div class="st v-h"><i>♥</i>${e(a.time)}</div>` },
  { id: 'b_s_date', s: 1, girl: 1, name: 'Pink date', html: a => `<div class="st v-date">${e(a.date)} ♡</div>` },
  { id: 'b_s_gym', s: 1, girl: 1, name: 'gym time.', html: a => `<div class="st v-done"><b>gym time.</b><span>${e(a.day.toLowerCase())}</span></div>` },
  { id: 'b_s_star', s: 1, girl: 1, name: 'Star line', html: a => `<div class="st v-star"><i>✦</i><span>${e(a.day)}</span><i>✦</i></div>` },
  { id: 'b_s_ar', s: 1, girl: 1, name: 'وقت الجيم', html: () => `<div class="st v-ar">وقت الجيم ♡</div>` },
  { id: 'b_huge', behind: 1, girl: 1, name: 'Huge day', html: a => `<div class="st m-hugew"><b>${a.n || 1}</b><span>days of choosing me ♡</span></div>` }
];
export const TOP_ANY = { 0: ['a_day', 'a_s_time', 'a_go', 'a_logo', 'a_s_date'], 1: ['b_day', 'b_s_heart', 'b_glow', 'b_logo', 'b_s_date'] };
export const anyFor = girl => { const all = ANY.filter(s => s.girl === (girl ? 1 : 0)); const top = TOP_ANY[girl ? 1 : 0]; return top.map(id => all.find(s => s.id === id)).concat(all.filter(s => !top.includes(s.id))); };
// shown first; the rest go under "See more"
export const TOP = { 0: ['g_glass', 'g_s_min', 'g_player', 'g_s_line', 'g_big'], 1: ['w_glow', 'w_s_heart', 'w_heart', 'w_s_done', 'w_mag'] };
export const stickersFor = girl => { const all = STICKERS.filter(s => s.girl === (girl ? 1 : 0)); const top = TOP[girl ? 1 : 0]; return top.map(id => all.find(s => s.id === id)).concat(all.filter(s => !top.includes(s.id))); };
// progress-photo overlays (no filters on these, so the comparison stays honest)
export const progressOverlay = (d, girl) => girl ? `<div class="st p-dayw"><b>♥ Day ${d.day} ♥</b><span>${e(d.kg)} kg</span>${d.delta ? `<span class="dn">${d.delta < 0 ? '▼' : '▲'} ${Math.abs(d.delta).toFixed(1)} kg ✦</span>` : ''}</div>`
  : `<div class="st p-day"><b>DAY ${d.day}</b><span>${e(d.kg)} kg</span>${d.delta ? `<span class="dn">${d.delta < 0 ? '▼' : '▲'} ${Math.abs(d.delta).toFixed(1)} kg from day 1</span>` : ''}</div>`;
// photo filters: only on workout/share photos. f = canvas/CSS filter, o = colour wash on top ([css colour, blend mode]), soft = skin smoothing allowed
export const FILTERS = [
  { id: 'none', n: ['من غير', 'بدون', 'Original'], f: 'none' },
  { id: 'glow', girl: 1, n: ['Glow دافي', 'توهج دافئ', 'Warm glow'], f: 'brightness(1.06) saturate(1.12) contrast(.96) sepia(.12)', o: ['rgba(255,170,120,.14)', 'soft-light'] },
  { id: 'rosy', girl: 1, n: ['وردي ناعم', 'وردي ناعم', 'Soft pink'], f: 'brightness(1.05) saturate(1.05) contrast(.94)', o: ['rgba(255,120,170,.18)', 'soft-light'] },
  { id: 'clean', girl: 1, n: ['صافي ساطع', 'صافٍ ساطع', 'Bright clean'], f: 'brightness(1.12) contrast(1.04) saturate(1.08)' },
  { id: 'chic', girl: 1, n: ['أبيض وأسود شيك', 'أبيض وأسود أنيق', 'Chic B&W'], f: 'grayscale(1) contrast(1.08) brightness(1.06)' },
  { id: 'sunset', girl: 1, n: ['غروب', 'غروب', 'Sunset'], f: 'saturate(1.2) contrast(1.02)', o: ['linear-gradient(180deg,rgba(255,140,90,.22),rgba(180,90,200,.2))', 'soft-light'] },
  { id: 'punch', girl: 0, n: ['Contrast قوي', 'تباين قوي', 'Punch'], f: 'contrast(1.28) saturate(1.12) brightness(1.02)' },
  { id: 'bw', girl: 0, n: ['أبيض وأسود', 'أبيض وأسود', 'B&W'], f: 'grayscale(1) contrast(1.3) brightness(1.02)' },
  { id: 'drama', girl: 0, n: ['درامي', 'درامي', 'Dramatic'], f: 'contrast(1.35) saturate(.75) brightness(.96)', o: ['radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(0,0,0,.55) 100%)', 'normal'] }
];
export const filtersFor = girl => FILTERS.filter(f => f.id === 'none' || f.girl === (girl ? 1 : 0));
