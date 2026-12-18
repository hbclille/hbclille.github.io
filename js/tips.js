/* HBCL · Lot « aide » : bulles explicatives à la première visite de chaque page (visite guidée en quelques étapes).
   Une étape pointe un élément de la page (sélecteur CSS) ; si l'élément n'est pas affiché (lot pas encore sorti, pas connecté…),
   l'étape est simplement sautée. Chaque page n'est expliquée qu'une fois (mémorisé sur l'appareil) ;
   le bouton « ? » en bas à gauche rejoue l'aide de la page. Changer TIPS_VER d'une page la remontre à tout le monde
   (pratique pour présenter un nouveau lot le jour de sa sortie). */
"use strict";

const TIPS_VER = {accueil:1, direct:1, saison:1, effectif:1, joueur:1, galerie:1, stats:1, compo:1};
const TIPS = {
  accueil: () => [
    {t:"👋 Bienvenue sur HBCL Stats !", x:"Ici, tu suis les deux équipes du club, Vaselille et Lill'icoptère : calendrier, matchs en direct, stats de chaque joueur. Petit tour en 30 secondes ?"},
    {s:"#nav", t:"Le menu", x:`<b>Direct</b> : le match en cours (score, vidéo, chat). <b>Calendrier</b> : les matchs à venir. <b>Saison</b> : classements et stats. <b>Effectif</b> : les fiches des joueurs.${feat("photos") ? " <b>Photos</b> : la galerie du club." : ""}`},
    {s:".nexthero", t:"Le prochain match", x:"Avec son compte à rebours. Ajoute-le à l'agenda de ton téléphone en un clic, ou partage l'annonce sur WhatsApp et Insta."},
    {s:".calstrip", t:"Le mois en un coup d'œil", x:"Touche un jour pour ouvrir le match ou l'événement du club (soirées, tournois…)."},
    {s:".recapcta", t:"Les rétros du mois", x:"Chaque mois, le résumé en stories : résultats, stars, faits marquants. Pastille en couleur = pas encore vue."},
    {s:"#navLogin", t:"Ton compte", x:"Crée-le en 1 minute : tu relies ta fiche joueur, tu ajoutes ta photo, et tu débloques le reste du site (pronos, galerie, votes…)."},
    {s:"#ideafab", t:"Une idée ? Un bug ?", x:"Écris-nous ici, on lit tout. Et le bouton « ? » à gauche rejoue cette aide quand tu veux."},
  ],
  direct: () => [
    {s:".board", t:"Le match en direct", x:"Score et chrono mis à jour à chaque action, saisis depuis le bord du terrain. Pas besoin de rafraîchir."},
    {s:".tvblock", t:"La vidéo et le chat", x:"Quand le live Twitch tourne, la vidéo s'affiche ici avec le chat pour discuter pendant le match."},
    {s:".prono", t:"Ton pronostic", x:"Avant le coup d'envoi, devine le score : 5 points pour le score exact, et un classement des pronostiqueurs."},
  ],
  saison: () => [
    {s:"#season-team", t:"Choisis ton équipe", x:"Tout le club, Vaselille ou Lill'icoptère, et la saison qui t'intéresse."},
    {s:".recapcta", t:"Les rétros du mois", x:"Le résumé de chaque mois en stories, à partager."},
    {s:".pr-board", t:"Les pronostiqueurs", x:"Le classement de ceux qui devinent le mieux les scores. À toi de jouer avant le prochain match !"},
  ],
  effectif: () => [
    {s:".pgrid, #app table", t:"Toute l'équipe", x:"Touche un joueur pour ouvrir sa fiche : ses stats, son palmarès et ses cartes à collectionner."},
  ],
  joueur: () => [
    {s:".pcardx", t:"La fiche du joueur", x:"Poste, numéro, photo… Si c'est ta fiche, tu peux la compléter toi-même depuis « Mon compte »."},
    {s:"[data-act=share-player]", t:"Partage tes stats", x:"Une image prête pour ta story Insta ou WhatsApp, avec tes chiffres de la saison."},
    {s:".cardrow", t:"Les cartes à collectionner", x:"Les cartes « ? » sont secrètes : personne ne sait comment les obtenir… Une fois découverte, une carte passe de bronze à argent puis or."},
    {s:".ph-strip", t:"Ses photos", x:"Les photos de la galerie où il est tagué."},
  ],
  galerie: () => [
    {s:".ph-add", t:"Publie tes photos", x:"Un match, une soirée, un entraînement ou rien de spécial : choisis, tague les copains, c'est en ligne."},
    {s:"#app .tabs", t:"Fil, classements, archives", x:"Le fil des photos, la course à la photo du mois et aux paparazzis, et les archives du club."},
    {s:".ph-react", t:"Réagis !", x:"🔥 👏 😂 🤾 : les photos qui récoltent le plus de réactions finissent dans les stories du club."},
  ],
  stats: () => [
    {s:".awards", t:"Les trophées du match", x:"MVP, meilleur buteur, meilleure buteuse, meilleur gardien… et le bonnet d'âne, avec tendresse."},
    {s:"[data-act=share-result]", t:"Partage le résultat", x:"Une story prête à poster, avec le score, les buteurs et une photo du match si la galerie en a."},
    {s:".vote", t:"Le MVP du public", x:"Pendant 48 h après le match, vote pour le joueur qui t'a le plus impressionné."},
  ],
  compo: () => [
    {s:"#app", t:"La compo du match", x:"Qui est convoqué, à quel poste, et l'heure du rendez-vous à la salle."},
  ],
};

const TIP = {view:null, steps:[], i:0, timer:null, shown:new Set()};
const tipsSeen = () => { try { return JSON.parse(localStorage.getItem("hbcl-tips") || "{}"); } catch(e){ return {}; } };
function tipsMark(view){ try { const s = tipsSeen(); s[view] = TIPS_VER[view] || 1; localStorage.setItem("hbcl-tips", JSON.stringify(s)); } catch(e){} }
/* l'appareil peut-il retenir que l'aide a été vue ? (pas toujours dans le site du club intégré, ou en navigation privée) */
const tipsCanStore = (() => { let ok = null; return () => { if (ok === null){ try { localStorage.setItem("hbcl-tips-t", "1"); ok = localStorage.getItem("hbcl-tips-t") === "1"; localStorage.removeItem("hbcl-tips-t"); } catch(e){ ok = false; } } return ok; }; })();
const visibleEl = sel => [...document.querySelectorAll(sel)].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) || null;

/* appelé après chaque affichage : lance l'aide de la page si elle n'a jamais été vue */
function tipsHook(){
  if (!feat("aide")) return;
  tipsFab();
  const v = S.route.view; if (!TIPS[v] || TIP.view || TIP.shown.has(v)) return;
  if (!tipsCanStore()) return;   // sans mémoire, l'aide reviendrait à chaque rechargement : seulement via le bouton « ? »
  if ((tipsSeen()[v] || 0) >= (TIPS_VER[v] || 1)) return;
  if (S.ui.story || S.ui.lb || S.ui.sheet || document.querySelector(".ideamodal, .cardscrim")) return;
  clearTimeout(TIP.timer);
  TIP.timer = setTimeout(() => { if (S.route.view === v && !TIP.view) tipsStart(v, false); }, 1200);   // laisser la page se remplir
}
function tipsStart(v, replay){
  const steps = TIPS[v]().filter(st => !st.s || visibleEl(st.s));
  if (!steps.length || (!replay && steps.length === 1 && !steps[0].s && v !== "accueil")) return;
  TIP.view = v; TIP.steps = steps; TIP.i = 0; TIP.shown.add(v);
  if (!replay) tipsMark(v);   // vue dès qu'elle s'affiche : un rechargement ou un changement de page ne la relance plus
  tipsDraw();
}
function tipsHost(){ let h = document.getElementById("tips"); if (!h){ h = document.createElement("div"); h.id = "tips"; document.body.appendChild(h); } return h; }
function tipsDraw(){
  const h = tipsHost();
  if (!TIP.view){ h.innerHTML = ""; return; }
  const st = TIP.steps[TIP.i], n = TIP.steps.length, last = TIP.i === n - 1;
  const el = st.s ? visibleEl(st.s) : null;
  if (el){ const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 40) el.scrollIntoView({block:"center"}); }
  h.innerHTML = `<div class="tip-scrim${el ? "" : " full"}" data-act="tip-skip"></div>${el ? `<div class="tip-hole"></div>` : ""}
    <div class="tip-bub${el ? "" : " center"}" role="dialog" aria-live="polite"><b class="tip-t">${st.t}</b><p>${st.x}</p>
      <div class="tip-foot"><span class="tip-dots">${TIP.steps.map((_, k) => `<i class="${k === TIP.i ? "on" : ""}"></i>`).join("")}</span>
        ${last ? "" : `<button class="btn small" data-act="tip-skip">Passer</button>`}
        ${TIP.i ? `<button class="btn small" data-act="tip-prev">←</button>` : ""}
        <button class="btn small primary" data-act="tip-next">${last ? "C'est compris !" : "Suivant →"}</button></div></div>`;
  tipsPlace();
}
/* place le trou lumineux autour de l'élément et la bulle juste dessous (ou dessus s'il n'y a pas la place) */
function tipsPlace(){
  if (!TIP.view) return;
  const st = TIP.steps[TIP.i], el = st && st.s ? visibleEl(st.s) : null, h = tipsHost();
  const hole = h.querySelector(".tip-hole"), bub = h.querySelector(".tip-bub"); if (!bub) return;
  if (!el || !hole) return;
  const r = el.getBoundingClientRect(), pad = 6;
  Object.assign(hole.style, {left:r.left - pad + "px", top:r.top - pad + "px", width:r.width + pad * 2 + "px", height:Math.min(r.height, innerHeight * .6) + pad * 2 + "px"});
  const bw = Math.min(340, innerWidth - 24), bh = bub.offsetHeight;
  let top = r.top + Math.min(r.height, innerHeight * .6) + pad + 12; if (top + bh > innerHeight - 10) top = Math.max(10, r.top - pad - 12 - bh);
  const left = Math.max(12, Math.min(innerWidth - bw - 12, r.left + r.width / 2 - bw / 2));
  Object.assign(bub.style, {width:bw + "px", left:left + "px", top:top + "px"});
}
function tipsEnd(){ if (TIP.view) tipsMark(TIP.view); TIP.view = null; tipsDraw(); }
function tipsFab(){
  if (document.getElementById("tipfab")) return;
  const b = document.createElement("button"); b.id = "tipfab"; b.className = "tipfab"; b.type = "button"; b.dataset.act = "tip-replay"; b.setAttribute("aria-label", "Aide de la page"); b.textContent = "?";
  document.body.appendChild(b);
}
addEventListener("resize", tipsPlace); addEventListener("scroll", tipsPlace, {passive:true});
setInterval(tipsPlace, 600);   // la page se redessine en direct : la bulle suit son élément
addEventListener("hashchange", () => { if (TIP.view){ TIP.view = null; tipsDraw(); } });
addEventListener("keydown", e => { if (TIP.view && e.key === "Escape") tipsEnd(); });
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-act^=tip-]"); if (!t) return;
  const a = t.dataset.act;
  if (a === "tip-next"){ if (TIP.i >= TIP.steps.length - 1) tipsEnd(); else { TIP.i++; tipsDraw(); } }
  else if (a === "tip-prev"){ TIP.i = Math.max(0, TIP.i - 1); tipsDraw(); }
  else if (a === "tip-skip") tipsEnd();
  else if (a === "tip-replay"){ const v = S.route.view; if (TIPS[v]) tipsStart(v, true); else toast("Pas d'aide sur cette page"); }
});
