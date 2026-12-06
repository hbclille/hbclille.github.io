/* HBCL · Gamification : trophées de chaque match, palmarès de la saison, cartes à collectionner.
   Tout est calculé à partir des actions saisies : rien de plus n'est enregistré dans la base. */
"use strict";

const AWARDS = {
  mvp:    {icon:"⭐", label:"MVP du match", short:"MVP"},
  top:    {icon:"🎯", label:"Meilleur buteur", short:"Meilleur buteur"},
  topF:   {icon:"💫", label:"Meilleure buteuse", short:"Meilleure buteuse"},
  gk:     {icon:"🧤", label:"Meilleur gardien", short:"Meilleur gardien"},
  donkey: {icon:"🫏", label:"Bonnet d'âne", short:"Bonnet d'âne", sub:"Tu feras mieux la prochaine fois !"},
  pub:    {icon:"👏", label:"MVP du public", short:"MVP du public"},
};
const AWARD_ORDER = ["mvp", "top", "topF", "gk", "donkey"];
const pctTxt = (a, b) => b ? Math.round(100 * a / b) + " %" : "–";

/* note d'un joueur sur un match (sert à élire le MVP) :
   les points marqués, un bonus d'efficacité au tir, les arrêts (bonus si gros pourcentage), moins les sanctions */
function playerRating(P, G){
  let r = 0;
  if (P){
    r += P.pts;
    if (P.tirs >= 3) r += (P.buts / P.tirs - 0.5) * 3;
    r -= 0.5 * (P.deux || 0) + 2 * (P.rouge || 0);
  }
  if (G && G.cadres){
    r += 0.6 * G.arrets;
    if (G.cadres >= 5) r += (G.arrets / G.cadres - 0.3) * 5;
  }
  return Math.round(r * 10) / 10;
}

/* trophées d'un match : {mvp, top, topF, gk, donkey}, chacun {pid, why} (absent si personne ne le mérite) */
function matchAwards(m, evs){
  if (!evs || !evs.length) return {};
  const st = matchStats(m, evs), out = {};
  const ids = new Set([...Object.keys(st.P), ...Object.keys(st.G)].filter(id => id !== "_" && S.players[id]));
  const rows = [...ids].map(id => ({id, P:st.P[id], G:st.G[id], r:playerRating(st.P[id], st.G[id])}));
  const best = rows.filter(x => x.r > 0).sort((a, b) => b.r - a.r)[0];
  if (best){
    const bits = [];
    if (best.P && best.P.buts) bits.push(`${best.P.buts} but${best.P.buts > 1 ? "s" : ""}${best.P.tirs ? " sur " + best.P.tirs + " tirs" : ""}`);
    if (best.G && best.G.arrets) bits.push(`${best.G.arrets} arrêt${best.G.arrets > 1 ? "s" : ""} (${pctTxt(best.G.arrets, best.G.cadres)})`);
    out.mvp = {pid:best.id, why:bits.join(" · ") || "le plus décisif", score:best.r};
  }
  const scorers = rows.filter(x => x.P && x.P.buts).sort((a, b) => byPts(a.P, b.P) || b.P.buts / b.P.tirs - a.P.buts / a.P.tirs);
  if (scorers[0]){ const x = scorers[0]; out.top = {pid:x.id, why:`${butsPts(x.P)} · ${pctTxt(x.P.buts, x.P.tirs)} de réussite`}; }
  const girls = scorers.filter(x => pl(x.id).sex === "F");
  if (girls[0]){ const x = girls[0]; out.topF = {pid:x.id, why:`${butsPts(x.P)} · ${pctTxt(x.P.buts, x.P.tirs)} de réussite`}; }
  const keepers = rows.filter(x => x.G && x.G.cadres >= 3).sort((a, b) => b.G.arrets - a.G.arrets || b.G.arrets / b.G.cadres - a.G.arrets / a.G.cadres);
  if (keepers[0] && keepers[0].G.arrets){ const x = keepers[0]; out.gk = {pid:x.id, why:`${x.G.arrets} arrêts sur ${x.G.cadres} tirs cadrés (${pctTxt(x.G.arrets, x.G.cadres)})`}; }
  // bonnet d'âne : plus faible réussite au tir, à partir de 4 tirs et sous 40 %
  const cold = rows.filter(x => x.P && x.P.tirs >= 4 && x.P.buts / x.P.tirs < 0.4 && x.id !== (out.mvp || {}).pid)
    .sort((a, b) => a.P.buts / a.P.tirs - b.P.buts / b.P.tirs || b.P.tirs - a.P.tirs);
  if (cold[0]){ const x = cold[0]; out.donkey = {pid:x.id, why:`${x.P.buts} but${x.P.buts > 1 ? "s" : ""} sur ${x.P.tirs} tirs`}; }
  return out;
}

/* toutes les actions regroupées par match (à partir de S.allEvents) */
function eventsByMatch(){
  const by = {}; for (const e of (S.allEvents || [])) (by[e.matchId] ||= []).push(e);
  for (const k in by) by[k].sort(evSort);
  return by;
}
/* matchs joués et saisis, du plus ancien au plus récent, avec leurs trophées (calcul mis en cache tant que rien ne change) */
let awCache = {key:"", list:[]};
function awardedMatches(filter = () => true){
  const key = (S.allEvents || []).length + "|" + Object.values(S.matches).map(m => m.id + (m.status || "") + (m.date || "")).join() + "|" + Object.keys(S.players).length;
  if (awCache.key !== key){
    const by = eventsByMatch();
    awCache = {key, list:matchesArr().filter(m => isPlayed(m) && (by[m.id] || []).length).reverse().map(m => ({m, evs:by[m.id], aw:matchAwards(m, by[m.id]), st:matchStats(m, by[m.id])}))};
  }
  return awCache.list.filter(x => filter(x.m));
}
/* palmarès d'un joueur : {saison: {mvp:[match…], top:[…], …}} et le total toutes saisons */
function playerTrophies(pid){
  const bySeason = {}, all = Object.fromEntries(AWARD_ORDER.map(k => [k, []]));
  for (const {m, aw} of awardedMatches()) for (const k of AWARD_ORDER) if (aw[k] && aw[k].pid === pid){
    const s = bySeason[seasonOf(m)] ||= Object.fromEntries(AWARD_ORDER.map(x => [x, []]));
    s[k].push(m); all[k].push(m);
  }
  return {bySeason, all};
}

/* ---- cartes à collectionner : bronze au 1er trophée, argent au 3e, or au 5e ---- */
/* who : cartes possibles selon le profil (gardien ou joueur de champ, joueuse) */
const CARD_SETS = [
  {key:"mvp", name:"Étoile du match", tiers:[1, 3, 5], icon:"⭐", who:() => true},
  {key:"top", name:"Canonnier", tiers:[1, 3, 5], icon:"🎯", who:(p, gk) => !gk},
  {key:"topF", name:"Reine du filet", tiers:[1, 3, 5], icon:"💫", who:(p, gk) => !gk && p.sex === "F"},
  {key:"gk", name:"Le Mur", tiers:[1, 3, 5], icon:"🧤", who:(p, gk) => gk},
  {key:"donkey", name:"Bonnet d'âne", tiers:[1, 3, 5], icon:"🫏", fun:true, who:(p, gk) => !gk},
  /* bonus de la galerie photo (lot photos) : hors calcul du cadre shiny, visibles dès la 1re photo */
  {key:"phTag", name:"Star des tribunes", tiers:[5, 15, 30], icon:"📸", bonus:true, lot:"photos", who:() => false},
  {key:"phShot", name:"Paparazzi", tiers:[5, 20, 50], icon:"📷", bonus:true, lot:"photos", who:() => false},
  {key:"phCover", name:"En couverture", tiers:[1, 3, 5], icon:"🏆", bonus:true, lot:"photos", who:() => false},
  /* bonus fréquentation (lot activite) : 👑 Supporter du mois = le membre le plus présent sur le site ce mois-là */
  {key:"actMvp", name:"Supporter du mois", tiers:[1, 3, 5], icon:"👑", bonus:true, lot:"activite", who:() => false},
];
/* cartes de carrière (lot records) : une carte par palier des barres « Carrière au club », de bronze à or.
   On voit celles qu'on a gagnées, plus la prochaine de sa catégorie en carte secrète. */
const CAREER_CARDS = [
  ["buts", 10, "Premier frisson", "bronze", "{p} a planté ses 10 premiers buts au club. Le filet commence à le reconnaître."],
  ["buts", 25, "Gâchette", "bronze", "25 buts : {p} ne tremble plus, c'est le filet qui tremble."],
  ["buts", 50, "Demi-centurion", "argent", "50 buts au compteur. {p} a son rond de serviette dans la surface."],
  ["buts", 100, "Centurion", "argent", "100 buts ! On pense à graver le nom de {p} sur un poteau."],
  ["buts", 150, "Machine à buts", "or", "150 buts. {p} tire, ça rentre, on ne pose plus de questions."],
  ["buts", 200, "Double centurion", "or", "200 buts : {p} a officiellement plus de buts que de chaussettes."],
  ["buts", 300, "Légende du filet", "or", "300 buts. Les gardiens de la région ont une photo de {p} dans leur vestiaire."],
  ["arrets", 25, "Gants neufs", "bronze", "25 arrêts : {p} a cassé ses gants, et quelques attaquants avec."],
  ["arrets", 50, "Rempart", "bronze", "50 arrêts. Derrière {p}, la défense dort tranquille."],
  ["arrets", 100, "Muraille", "argent", "100 arrêts ! Les tireurs adverses prennent rendez-vous chez le psy."],
  ["arrets", 200, "Forteresse", "argent", "200 arrêts : on parle de classer la cage de {p} monument historique."],
  ["arrets", 300, "La Pieuvre", "or", "300 arrêts. {p} a au moins huit bras, c'est prouvé."],
  ["arrets", 500, "Gardien du temple", "or", "500 arrêts. {p} n'est plus un gardien, c'est une religion."],
  ["matchs", 10, "Habitué", "bronze", "10 matchs avec le club : {p} connaît déjà le chemin du vestiaire les yeux fermés."],
  ["matchs", 25, "Pilier", "bronze", "25 matchs : sans {p}, la feuille de match a l'air vide."],
  ["matchs", 50, "Vétéran", "argent", "50 matchs. {p} a vu passer des générations de ballons."],
  ["matchs", 100, "Monument", "or", "100 matchs ! Le club envisage de donner le nom de {p} à la buvette."],
  ["matchs", 150, "Légende du club", "or", "150 matchs. {p} était là avant le parquet, selon certaines sources."],
];
for (const [stat, n, name, look, txt] of CAREER_CARDS)
  CARD_SETS.push({key:`car-${stat}-${n}`, name, tiers:[n], icon:MILESTONES[stat].icon, look, txt, career:stat, bonus:true, lot:"records", who:() => false});
/* gardien : coché comme tel, poste « Gardien », ou trophée de meilleur gardien déjà gagné */
const isKeeper = (p, all) => !!p.gk || p.poste === "Gardien" || (all && all.gk.length > 0);
const TIER = ["bronze", "argent", "or"];
/* une petite phrase par niveau (bronze, argent, or) ; {p} = prénom, {n} = nombre de trophées */
const CARD_TXT = {
  mvp:{
    bronze:["Premier MVP pour {p}. Le début d'une longue histoire ?", "{p} a goûté à l'étoile. Attention, ça rend accro."],
    argent:["{n} fois MVP : {p} commence à avoir sa place réservée sur le podium.", "Le banc adverse a demandé une copie du plan de jeu de {p}."],
    or:["{n} fois MVP. Rumeur : {p} dort avec le ballon sous l'oreiller.", "Quand {p} entre sur le terrain, le chrono demande un autographe."],
  },
  top:{
    bronze:["Premier titre de meilleur buteur. {p} a pris goût au filet.", "{p} a trouvé la lucarne. Et l'adresse du vestiaire adverse."],
    argent:["{n} fois en tête des buteurs : le GPS du filet, c'est {p}.", "Les gardiens adverses font des cauchemars. Motif : {p}."],
    or:["{p} tire, le filet tremble. C'est la loi, et ça fait {n} fois.", "Un tir de {p}, c'est comme un colis : ça finit toujours au fond."],
  },
  topF:{
    bronze:["Première couronne pour {p}. Ça compte double, et ça se voit.", "{p} ouvre son palmarès : précision chirurgicale, sourire en option."],
    argent:["{n} fois devant tout le monde. Tranquille, {p}.", "Chaque but de {p} compte double. Le tableau d'affichage dit merci."],
    or:["{n} couronnes : {p} règne sur le filet, et personne ne discute.", "Le filet a demandé une protection rapprochée. Coupable : {p}."],
  },
  gk:{
    bronze:["{p} a fermé la boutique une première fois. Ça ne fait que commencer.", "Premier titre de meilleur gardien : {p} a sorti les gants du dimanche."],
    argent:["Les ballons rebondissent sur {p} comme sur un mur de briques.", "On dit que {p} voit le tir avant que le tireur y pense."],
    or:["{n} fois, {p} a fermé la boutique. Horaires d'ouverture : jamais.", "{p} : un mètre de large, trois mètres d'envergure."],
  },
  phTag:{
    bronze:["{p} commence à attirer les objectifs. {n} photos, et ce n'est qu'un début.", "Les photographes ont repéré {p}. Pas de panique, c'est le meilleur profil."],
    argent:["{n} photos : {p} a son fan-club derrière les objectifs.", "{p} ne sort plus sans ses lunettes de soleil. Les flashs, tu comprends."],
    or:["{n} photos. {p} est officiellement la célébrité du club, autographes à la buvette.", "Les paparazzis campent devant le vestiaire. Motif : {p}."],
  },
  phShot:{
    bronze:["{p} a sorti l'appareil : {n} photos publiées, la galerie dit merci.", "Premiers clichés pour {p}. L'œil est là, le cadrage arrive."],
    argent:["{n} photos publiées : {p} est la mémoire du club.", "Rien n'échappe à l'objectif de {p}. Même pas les ratés à l'échauffement."],
    or:["{n} photos : {p} mérite une carte de presse et un gilet à poches.", "{p} a publié plus de photos que l'équipe n'a marqué de buts. Respect."],
  },
  actMvp:{
    bronze:["{p} a usé le site plus que ses baskets ce mois-ci : Supporter du mois !", "Premier titre de Supporter du mois pour {p}. Le F5 n'a plus de secret pour lui."],
    argent:["{n} fois Supporter du mois : {p} connaît le site par cœur, virgules comprises.", "On soupçonne {p} d'avoir mis le site en page d'accueil. {n} couronnes."],
    or:["{n} couronnes de Supporter du mois. {p} habite pratiquement dans l'onglet Direct.", "Si le site avait une clé, {p} l'aurait. {n} fois Supporter du mois."],
  },
  phCover:{
    bronze:["{p} fait la une : présent·e sur la photo du mois !", "Première couverture pour {p}. Le magazine du club est en rupture de stock."],
    argent:["{n} couvertures pour {p}. Le photogénique du club, c'est acté.", "{p} et l'objectif, c'est une histoire d'amour : {n} unes."],
    or:["{n} fois en couverture. {p} a son propre kiosque.", "La photo du mois ? Il suffit de suivre {p}. {n} unes au compteur."],
  },
  donkey:{
    bronze:["Premier bonnet d'âne pour {p}. Ça arrive aux meilleurs. Si si.", "{p} a fait trembler la tribune plus que le filet. Une fois, ça passe."],
    argent:["{n} bonnets d'âne : {p} vise la lune. Parfois le filet. Souvent la lune.", "{p} collectionne les bonnets. Prochaine étape : la collection complète ?"],
    or:["{n} bonnets d'âne. Légende vivante du « presque ». Le prochain, c'est le bon, promis {p} !", "Le poteau a demandé à {p} un autographe. Le filet attend toujours. Mais quel panache !"],
  },
};
const hashStr = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function playerCards(pid, preview){
  const p = pl(pid), {all} = playerTrophies(pid), gk = isKeeper(p, all);
  // aperçu (admin) : toutes les cartes, débloquées au plus haut niveau, pour voir à quoi elles ressemblent
  const car = feat("records") && typeof careerTotals === "function" ? careerTotals(pid) : {buts:0, arrets:0, matchs:0};
  const cnt = c => c.career ? car[c.career] : !c.bonus ? all[c.key].length : c.lot === "activite" ? (typeof actWinsOf === "function" ? actWinsOf(pid) : 0) : (typeof photoCount === "function" ? photoCount(pid, c.key) : 0);
  // carrière : ses buts (ou ses arrêts s'il est gardien) et ses matchs ; on montre les cartes gagnées + la prochaine
  const carStats = ["matchs", gk ? "arrets" : "buts"];
  const nextCar = stat => CARD_SETS.find(c => c.career === stat && car[stat] < c.tiers[0]);
  const showCar = c => car[c.career] >= c.tiers[0] || (carStats.includes(c.career) && nextCar(c.career) === c);
  // aperçu admin : seulement les cartes que CE joueur peut avoir (pas de « Reine du filet » pour un garçon, pas de « Mur » pour un joueur de champ)
  const fits = c => c.career ? carStats.includes(c.career) || car[c.career] >= c.tiers[0] : c.bonus || c.who(p, gk) || cnt(c);
  return CARD_SETS.filter(c => (!c.bonus || feat(c.lot)) && (preview ? fits(c) : c.career ? showCar(c) : c.bonus || c.who(p, gk) || cnt(c))).map(c => {
    const n = preview ? c.tiers[c.tiers.length - 1] : cnt(c), tier = c.tiers.filter(t => n >= t).length - 1;
    const next = c.tiers.find(t => n < t) || null;
    const tiers3 = c.tiers.length === 1 ? [c.look || "or"] : TIER;
    return {...c, n, unlocked:tier >= 0, tier:tier >= 0 ? tiers3[tier] : null, next};
  });
}

/* ---- affichages ---- */
function awardsBlock(m, evs, title = "Les trophées du match"){
  if (!feat("gamification")) return "";
  const aw = {...matchAwards(m, evs)}, keys = AWARD_ORDER.filter(k => aw[k]);
  if (feat("pronos") && !voteOpen(m)){ const r = voteResult(m); if (r[0]){ const tot = r.reduce((a, [, n]) => a + n, 0); aw.pub = {pid:r[0][0], why:`${Math.round(100 * r[0][1] / tot)} % des ${tot} votes`}; keys.splice(1, 0, "pub"); } }
  if (!keys.length) return "";
  return `<div class="section"><h3>${title}</h3><div class="awards">${keys.map(k => { const a = AWARDS[k], x = aw[k], p = pl(x.pid);
    return `<a class="award aw-${k}" href="#joueur-${x.pid}"><span class="aw-ic">${a.icon}</span><span class="aw-t">${a.label}</span>
      <b>${esc(p.name)}</b><small>${esc(x.why)}</small>${a.sub ? `<em>${a.sub}</em>` : ""}</a>`; }).join("")}</div></div>`;
}
function trophyShelf(pid){
  if (!feat("gamification")) return "";
  const {bySeason} = playerTrophies(pid), sel = selSeason();
  const seasons = Object.keys(bySeason).filter(s => sel === "all" || s === sel).sort().reverse();
  if (!seasons.length) return `<div class="section"><h3>Palmarès</h3><p class="muted" style="margin:0">Pas encore de trophée${sel === "all" ? "" : " cette saison"}. MVP, meilleur buteur, meilleur gardien… tout se joue au prochain match !</p></div>`;
  return `<div class="section"><h3>Palmarès</h3>${seasons.map(s => `<div class="shelf"><span class="eyebrow">Saison ${s.replace("-", "–")}</span><div class="shelf-row">
    ${AWARD_ORDER.filter(k => bySeason[s][k].length).map(k => `<span class="trophy aw-${k}" title="${esc(bySeason[s][k].map(m => (m.opponent || "") + " · " + fmtDate(m.date)).join("\n"))}">
      <span class="aw-ic">${AWARDS[k].icon}</span><b>${bySeason[s][k].length}</b><small>${AWARDS[k].short}</small></span>`).join("")}</div></div>`).join("")}</div>`;
}
const cardTxt = (pid, c) => { const l = c.txt ? [c.txt] : (CARD_TXT[c.key] || {})[c.tier] || []; if (!l.length) return "";
  return l[hashStr(pid + c.key + c.tier) % l.length].replaceAll("{p}", String(pl(pid).name || "").split(" ")[0]).replaceAll("{n}", c.n); };
/* chiffres du joueur, toutes saisons (affichés au dos… enfin, en bas de la carte agrandie) */
function cardStats(pid){
  let mj = 0, buts = 0, arrets = 0;
  for (const {m, evs} of awardedMatches()){ const st = matchStats(m, evs), P = st.P[pid], G = st.G[pid]; if (!P && !G) continue; mj++; buts += P ? P.buts : 0; arrets += G ? G.arrets : 0; }
  return {mj, buts, arrets};
}
const STARS = {bronze:"★", argent:"★★", or:"★★★"};
/* carte pas encore débloquée : secrète (ni nom, ni icône, ni objectif), comme une quête cachée dans un jeu vidéo */
function secretFace(pid, no, total){
  const p = pl(pid);
  return `<div class="hcard locked secret"><div class="hc-in">
      <div class="hc-top"><span class="hc-name">${esc(p.name)}</span><span class="hc-stars">?</span></div>
      <div class="hc-photo"><span class="hc-q">?</span></div>
      <div class="hc-ribbon"><b>???</b><small>carte secrète</small></div>
      <div class="hc-foot"><span>???</span><span>HBCL · ${no}/${total}</span></div></div></div>`;
}
/* cartes débloquées pas encore ouvertes par leur propriétaire : pastille « NOUVEAU » */
const SEEN_KEY = pid => "hbcl-cards-seen-" + pid;
const seenCards = pid => { try { return JSON.parse(localStorage.getItem(SEEN_KEY(pid)) || "[]"); } catch(e){ return []; } };
const isNewCard = (pid, c) => AUTH.pid === pid && c.unlocked && !seenCards(pid).includes(c.key + ":" + c.tier);
function markCardSeen(pid, key){
  const c = playerCards(pid).find(x => x.key === key); if (!c || !c.unlocked) return;
  try { const l = seenCards(pid); if (!l.includes(key + ":" + c.tier)){ l.push(key + ":" + c.tier); localStorage.setItem(SEEN_KEY(pid), JSON.stringify(l)); } } catch(e){}
}
function cardFace(pid, c, big){
  const p = pl(pid), tid = teamIdByName(p.team), team = tid ? teamName(tid, curSeason()) : p.team || "HBCL";
  const SETS = CARD_SETS.filter(x => !x.bonus || feat(x.lot)), no = String(SETS.findIndex(x => x.key === c.key) + 1).padStart(2, "0");
  if (!c.unlocked) return secretFace(pid, no, SETS.length);
  const nx = c.tiers.find(t => c.n < t), nxTier = nx ? TIER[c.tiers.indexOf(nx)] : null;
  const st = big && c.unlocked ? cardStats(pid) : null;
  return `<div class="hcard ${c.unlocked ? "t-" + c.tier : "locked"} ${c.fun ? "fun" : ""} ${big ? "big" : ""} k-${c.key}">
    <div class="hc-in">
      <div class="hc-top"><span class="hc-name">${esc(p.name)}</span><span class="hc-stars">${c.unlocked ? STARS[c.tier] : "☆"}</span></div>
      <div class="hc-photo">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<span>${esc(initials(p.name))}</span>`}<span class="hc-badge">${c.icon}</span><i class="hc-holo"></i></div>
      <div class="hc-ribbon"><b>${esc(c.name)}</b>${c.unlocked && c.tiers.length > 1 ? `<small>${c.tier}</small>` : ""}</div>
      ${big && c.unlocked ? `<p class="hc-txt">« ${esc(cardTxt(pid, c))} »</p>
        <div class="hc-stats"><span><b>${c.n}</b>${c.icon}</span><span><b>${st.mj}</b>matchs</span>${st.arrets > st.buts ? `<span><b>${st.arrets}</b>arrêts</span>` : `<span><b>${st.buts}</b>buts</span>`}</div>
        <p class="hc-next">${c.career ? (() => { const nc = CARD_SETS.find(x => x.career === c.career && x.tiers[0] > c.tiers[0]); return nc ? `Prochaine carte : <b>${esc(nc.name)}</b> · ${c.n}/${nc.tiers[0]} ${c.icon}` : "🏆 Dernière carte de la série"; })()
          : nxTier ? `Prochain niveau : <b>${nxTier}</b> · ${c.n}/${nx} ${c.icon}` : "🏆 Niveau maximum atteint"}</p>` : ""}
      <div class="hc-foot"><span>${esc(team)}</span><span>HBCL · ${no}/${SETS.length}</span></div>
    </div>
    <i class="hc-shine"></i>${!big && isNewCard(pid, c) ? '<em class="hc-new">NOUVEAU</em>' : ""}
  </div>`;
}
/* cadre de la photo, partout sur le site : le niveau le plus bas atteint sur toutes les cartes possibles (hors bonnet d'âne)
   tous en bronze → cadre bronze ; tous en argent → cadre argent ; tous en or → « shiny » (collection complète).
   À part, pour rire : bonnet d'âne au niveau or → « shiny d'âne ». */
const FRAME_LABEL = {bronze:"Cadre bronze", argent:"Cadre argent", shiny:"Joueur shiny", donkey:"Shiny d'âne", star:"Star du mois"};
function photoFrame(pid){
  const pv = S.ui.framePreview; if (pv && pv.pid === pid && S.route.view === "joueur" && S.route.id === pid) return pv.lvl;   // aperçu admin : seulement sur la fiche, le temps de l'aperçu
  if (!S.allEvents) return null;
  const cards = playerCards(pid), main = cards.filter(c => !c.fun && !c.bonus);
  const rank = c => c.tier ? TIER.indexOf(c.tier) : -1, low = main.length ? Math.min(...main.map(rank)) : -1;
  if (low === 2) return "shiny";
  if (typeof starOfMonth === "function" && starOfMonth() === pid) return "star";   // star de la galerie du mois dernier
  const d = cards.find(c => c.key === "donkey"); if (d && d.tier === "or") return "donkey";
  return low === 1 ? "argent" : low === 0 ? "bronze" : null;
}
const FRAME_CLS = {bronze:" frame-bronze", argent:" frame-argent", shiny:" shiny", donkey:" shiny-donkey", star:" frame-star"};
const shinyCls = pid => feat("gamification") ? FRAME_CLS[photoFrame(pid)] || "" : "";
const FRAME_BANNER = {
  bronze:"🥉 <b>Cadre bronze</b> : toutes les cartes au moins en bronze. Prochaine étape : tout en argent !",
  argent:"🥈 <b>Cadre argent</b> : toutes les cartes au moins en argent. Encore un effort pour le shiny !",
  shiny:"✨ <b>Joueur shiny</b> : toutes les cartes en or, collection complète ! La photo brille désormais partout sur le site.",
  star:"🌟 <b>Star de la galerie</b> : le joueur le plus photographié du mois dernier. Cadre « flash » jusqu'à la fin du mois, profites-en !",
  donkey:"🫏 <b>Shiny d'âne</b> : 5 bonnets d'âne, la photo porte fièrement les oreilles. On ne se prend pas au sérieux !",
};
function cardsBlock(pid){
  if (!feat("gamification")) return "";
  const cards = playerCards(pid), got = cards.filter(c => c.unlocked).length, pv = S.ui.cardPreview === pid;
  const mine = pv ? playerCards(pid, true).map(x => x.key) : [];
  const prev = pv ? CARD_SETS.filter(c => mine.includes(c.key)).flatMap(c => c.tiers.map(n => {
    const x = playerCards(pid, true).find(y => y.key === c.key); const tier = c.tiers.filter(t => n >= t).length - 1;
    return {...x, n, tier:c.tiers.length > 1 ? TIER[tier] : c.look || "or"}; })) : [];
  const fr = photoFrame(pid), fpv = S.ui.framePreview && S.ui.framePreview.pid === pid ? S.ui.framePreview.lvl : null;
  return `<div class="section">${fr ? `<div class="shinybanner f-${fr}">${FRAME_BANNER[fr]}</div>` : ""}<h3>Cartes <span class="muted" style="font-size:13px;font-weight:500">${got}/${cards.length} découverte${got > 1 ? "s" : ""}</span>
    ${isAdmin() ? `<button class="btn small" data-act="card-preview" data-id="${pid}" style="float:right">${pv ? "Fermer l'aperçu" : "👀 Aperçu de toutes les cartes"}</button>` : ""}</h3>
    <div class="cardrow">${cards.map(c => `<button class="cardbtn" data-act="${c.unlocked ? "card-open" : "card-locked"}" data-id="${pid}" data-k="${c.key}" aria-label="${c.unlocked ? "Carte " + esc(c.name) : "Carte secrète"}">${cardFace(pid, c, false)}</button>`).join("")}</div>
    <p class="muted" style="font-size:12px;margin:8px 0 0">Les cartes « ? » sont secrètes : personne ne sait comment les obtenir… à toi de les découvrir. Une fois débloquée, une carte passe de bronze à argent puis or. Les cartes de carrière ⚽ 🧤 👕 tombent à chaque palier franchi. Touche une carte pour l'agrandir.</p>
    ${pv ? `<div class="cardpreview"><span class="eyebrow">Aperçu admin : toutes les cartes et tous les niveaux (rien n'est attribué pour de vrai)</span>
      <div class="row" style="margin:6px 0;gap:6px"><span class="muted" style="font-size:12px">Cadre de la photo :</span>${["bronze", "argent", "shiny", "donkey", ...(feat("photos") ? ["star"] : [])].map(l => `<button class="btn small ${fpv === l ? "primary" : ""}" data-act="frame-preview" data-id="${pid}" data-lvl="${l}">${FRAME_LABEL[l]}</button>`).join("")}</div>
      <div class="cardrow">${prev.map(c => `<button class="cardbtn" data-act="card-open" data-id="${pid}" data-k="${c.key}" data-n="${c.n}">${cardFace(pid, c, false)}</button>`).join("")}</div></div>` : ""}</div>`;
}
function cardHost(){ let h = document.getElementById("cardlayer"); if (!h){ h = document.createElement("div"); h.id = "cardlayer"; document.body.appendChild(h); } return h; }
function cardModal(pid, key, n){
  let c = playerCards(pid, n != null).find(x => x.key === key); if (!c) return "";
  if (n != null){ const tier = c.tiers.filter(t => n >= t).length - 1; c = {...c, n, tier:c.tiers.length > 1 ? TIER[tier] : c.look || "or"}; }
  return `<div class="scrim cardscrim" data-act="card-close"><div class="cardstage" data-stop>${cardFace(pid, c, true)}
    <button class="btn small" data-act="card-close" style="margin-top:14px">Fermer</button></div></div>`;
}
