/* HBCL · Rendu général, cartes de match, calendrier (accueil) */
"use strict";
function banner(){
  const b = $("#banner");
  if (S.mode === "local"){ b.hidden = false; b.innerHTML = "<b>Mode démo :</b> la base de données n'est pas encore branchée. Les modifications restent sur cet appareil."; }
  else if (AUTH.role === "pending"){ b.hidden = false; b.innerHTML = "<b>Presque fini :</b> clique sur le lien reçu par e-mail pour valider ton compte, puis <a href=\"#connexion\">reviens ici</a>."; }
  else if (!PUB){ b.hidden = false; b.innerHTML = `<b>Mode saisie</b> · ${esc(AUTH.user && AUTH.user.email || "")}${isAdmin() ? " · administrateur" : ""}`; }
  else if (S.stale){ b.hidden = false; b.innerHTML = "<b>Connexion lente :</b> les données affichées peuvent ne pas être à jour."; }
  else b.hidden = true;
}
function updateBadges(){
  const nReq = isAdmin() ? (AUTH.requests || []).length + (AUTH.ideas || []).filter(i => !i.status || i.status === "new").length : 0;
  const acc = document.querySelector('[data-nav="acces"]'); if (acc) acc.innerHTML = "Admin" + (nReq ? ` <i class="badge">${nReq}</i>` : "");
  const nl = document.getElementById("navLogin"); if (nl){ let bd = nl.querySelector(".badge"); if (nReq){ if (!bd){ bd = document.createElement("i"); bd.className = "badge pb"; nl.appendChild(bd); } bd.textContent = nReq; } else if (bd) bd.remove(); }
}
/* redessine à chaque mise à jour en direct, sans perdre ce qui est en train d'être tapé */
function safeRender(){
  const ae = document.activeElement, typing = ae && ae.id && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.type !== "checkbox" && ae.type !== "file";
  if (S.ui.draft) document.querySelectorAll("#mform [data-k]").forEach(el => { S.ui.draft[el.dataset.k] = el.type === "checkbox" ? el.checked : el.type === "number" ? +el.value : el.value; });
  const keep = typing ? {id:ae.id, v:ae.value, a:ae.selectionStart, b:ae.selectionEnd} : null, y = window.scrollY;
  // ne jamais effacer un formulaire à moitié rempli (sauf la feuille de match)
  if (typing && !ae.closest("#mform")) return;
  render(); window.scrollTo(0, y);
  if (keep){ const el = document.getElementById(keep.id); if (el){ el.value = keep.v; el.focus(); try { el.setSelectionRange(keep.a, keep.b); } catch(e){} } }
}
/* téléphone : chaque tableau devient une pile de cartes (libellé : valeur), sans défilement horizontal */
function labelTables(){
  document.querySelectorAll("#app table:not(.standings)").forEach(tb => {
    const heads = [...tb.querySelectorAll("thead th")].map(th => th.textContent.trim());
    if (!heads.length) return;
    tb.classList.add("tcards");
    tb.querySelectorAll("tbody tr").forEach(tr => [...tr.children].forEach((td, k) => { if (heads[k] && !td.hasAttribute("data-l")) td.setAttribute("data-l", heads[k]); }));
  });
}
/* Les lecteurs vidéo et le chat (iframes) ne doivent pas se recharger à chaque but saisi :
   le bloc entre <!--keep:clé--> et <!--/keep--> est gardé tel quel si sa clé n'a pas changé ; seul le reste de la page est redessiné. */
function paintApp(app, html){
  const mk = html.match(/<!--keep:([^>]*?)-->([\s\S]*?)<!--\/keep-->/), old = app.querySelector(":scope > [data-keep]");
  if (mk && old && old.dataset.keep === mk[1]){
    [...app.childNodes].forEach(n => { if (n !== old) n.remove(); });
    old.insertAdjacentHTML("beforebegin", html.slice(0, mk.index));
    old.insertAdjacentHTML("afterend", html.slice(mk.index + mk[0].length));
    return;
  }
  app.innerHTML = html;
}
function render(){
  syncTwin(); migrateBirths(); maybeAutoRecap(); actHook();
  banner();
  updateMark();
  try { document.documentElement.style.setProperty("--hdr", document.querySelector(".top").offsetHeight + "px"); } catch(e){}
  updDot(); initTwitch();
  if (typeof galDot === "function"){ galDot(); checkNewPhotos(); }
  updateBadges();
  // la page Direct suit automatiquement le match dès qu'il commence
  if (S.route.view === "direct" && S.route.directAuto){ const lm = liveMatches()[0]; if ((lm ? lm.id : null) !== (S.route.id || null)){ onRoute(); return; } }
  const ng = document.getElementById("navGal"); if (ng) ng.hidden = !feat("photos");
  document.querySelectorAll("[data-nav]").forEach(a => {
    const v = S.route.view, k = a.dataset.nav;
    const on = k === v || (k === "accueil" && ["live","stats","edit","nouveau","compo"].includes(v)) || (k === "saison" && v === "debrief") || (k === "direct" && v === "kit") || (k === "saison" && v === "joueur");
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  const app = $("#app"); const v = S.route.view;
  if (!S.loaded.players || !S.loaded.matches){ return; }
  let html = "";
  if (v === "accueil") html = viewHome();
  else if (v === "nouveau" || v === "edit") html = viewForm();
  else if (v === "effectif") html = viewRoster();
  else if (v === "live") html = viewLive();
  else if (v === "stats") html = viewStats();
  else if (v === "saison") html = viewSeason();
  else if (v === "joueur") html = viewPlayer();
  else if (v === "connexion") html = viewLogin();
  else if (v === "direct") html = viewDirect();
  else if (v === "compo") html = viewCompo();
  else if (v === "debrief") html = viewDebrief();
  else if (v === "kit") html = viewKit();
  else if (v === "legal") html = viewLegal();
  else if (v === "acces") html = viewAccess();
  else if (v === "galerie") html = feat("photos") ? viewGallery() : viewHome();
  paintApp(app, backBar() + html);
  renderLayer();
  labelTables(); calPlace();
  drawCharts();
  tick();
  tipsHook();
  if (typeof photosHiRes === "function"){ photosHiRes(); loadThumbs(); watchMore(); }
}

const mapsUrl = a => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(a);
const addrLine = m => m.address ? `<a class="addr" href="${mapsUrl(m.address)}" target="_blank" rel="noopener">📍 ${esc(m.address)} <span>Itinéraire</span></a>` : "";
const isPlayed = m => m.status === "done" || (!notStarted(m) && (!m.date || m.date < todayIso()));
/* derby : Vaselille contre Lill'icoptère (le nom de l'adversaire désigne l'autre équipe du club) */
function isDerby(m){
  if (!m || !m.team) return false; if (m.derby) return true; const o = normTxt(m.opponent); if (!o) return false;
  const other = TEAMS.find(t => t.id !== m.team); if (!other) return false;
  const names = [other.name, other.slot, teamName(other.id, seasonOf(m)), other.id, other.id === "lillicoptere" ? "helicoptere" : "vaselille", other.id === "lillicoptere" ? "hbcl2" : "hbcl1"].map(normTxt).filter(x => x.length > 3);
  return names.some(n => o.includes(n) || n.includes(o) && o.length > 5);
}
function twinLinks(m, upcoming, played){
  const tw = twinOf(m); if (!tw || S.ui.seasonTeam !== "all" || !derbyMain(m)) return "";
  const mine = isAdmin() || !AUTH.captain || AUTH.captain === tw.team;
  const n = esc(mTeamName(tw)), nc = convIds(tw).length;
  const b = PUB ? (upcoming ? `<a class="btn small" href="#compo-${tw.id}">Compo ${n}</a>` : played ? `<a class="btn small" href="#stats-${tw.id}">Stats côté ${n}</a>` : "")
    : upcoming ? `${mine ? `<a class="btn small" href="#edit-${tw.id}">Convocation ${n}</a>` : ""}<a class="btn small" href="#compo-${tw.id}">Compo ${n}</a>` : `<a class="btn small" href="#stats-${tw.id}">Stats côté ${n}</a>`;
  return b ? `<div class="row derbytwin"><span class="muted" style="font-size:12px">🔥 Côté ${n}${upcoming && !PUB ? ` · ${nc ? `✓ ${nc} convoqué${nc > 1 ? "s" : ""}` : "convocation à faire"}` : ""}</span>${b}</div>` : "";
}
const derbyTag = m => isDerby(m) ? '<span class="chip derby">🔥 Derby</span>' : "";
function matchCard(m){
  const sc = m.score, played = isPlayed(m), upcoming = !played && notStarted(m), nConv = convIds(m).length;
  const res = sc && m.status === "done" ? (sc.us > sc.them ? '<span class="chip w">Victoire</span>' : sc.us < sc.them ? '<span class="chip l">Défaite</span>' : '<span class="chip">Nul</span>')
    : upcoming ? (m.date === todayIso() ? '<span class="chip" style="background:var(--brand);color:var(--on-brand)">Aujourd\'hui</span>' : '<span class="chip">À venir</span>')
    : m.status !== "done" ? '<span class="chip" style="background:#E5322D;color:#fff">En cours</span>' : "";
  const conv = upcoming ? `<div class="conv ${nConv ? "" : "todo"}">${nConv ? `✓ ${nConv} convoqué${nConv > 1 ? "s" : ""}` : "Convocation à faire"}</div>` : "";
  const del = `<button class="btn small ${S.ui.confirm === "del-" + m.id ? "danger" : ""} sp" data-act="del-card" data-id="${m.id}">${S.ui.confirm === "del-" + m.id ? "Confirmer la suppression" : "Supprimer"}</button>`;
  const btns = PUB
    ? (upcoming ? `<a class="btn small primary" href="#compo-${m.id}">Voir la compo</a>` : !played ? `<a class="btn small primary" href="#direct-${m.id}">Suivre en direct</a>` : `<a class="btn small primary" href="#stats-${m.id}">Voir les stats du match</a>${(m.videos || []).length ? `<a class="btn small" href="#stats-${m.id}">▶ Replay</a>` : ""}${m.debrief ? `<a class="btn small" href="#debrief-${m.id}">📝 Lire le débrief</a>` : ""}`)
    : upcoming ? `<a class="btn small primary" href="#edit-${m.id}">Convocation</a><a class="btn small" href="#compo-${m.id}">Compo</a>${m.date === todayIso() ? `<a class="btn small" href="#live-${m.id}">Saisir</a>` : ""}${isAdmin() || !AUTH.captain || AUTH.captain === m.team ? del : ""}`
    : `<a class="btn small primary" href="#live-${m.id}">Saisir</a><a class="btn small" href="#stats-${m.id}">Stats du match</a>${played ? `<a class="btn small" href="#debrief-${m.id}">${m.debrief ? "📝 Débrief" : "+ Débrief"}</a>` : ""}${(m.videos || []).length ? `<a class="btn small" href="#stats-${m.id}">▶ Replay</a>` : ""}${isAdmin() ? del : ""}`;
  return `<article class="mcard${upcoming ? " next" : ""}${isDerby(m) ? " derby" : ""}">
    <div class="row"><span class="tlogo">${LOGO[m.team ? logoKey(m.team, seasonOf(m)) : "club"]}</span><span class="chip team">${esc(mTeamName(m))}</span>${derbyTag(m)}${res}${upcoming ? pronoChip(m) : ""}<span class="sp muted" style="font-size:13px">${esc(upcoming ? fmtLongDate(m.date, m.time) : fmtDate(m.date))}${m.place ? " · " + esc(m.place) : ""}</span></div>${upcoming ? rdvLine(m) : ""}
    <div class="mscore"><div class="t">${esc(mTeamName(m))}</div><div class="s num">${upcoming ? '<span style="font-size:22px">vs</span>' : sc ? sc.us + " – " + sc.them : "– –"}</div><div class="t">${esc(m.opponent || "Adversaire")}</div></div>
    ${upcoming || !played ? addrLine(m) + refsLine(m) : ""}${conv}<div class="row">${btns}${upcoming ? icsBtn(m) : ""}</div>${twinLinks(m, upcoming, played)}
  </article>`;
}
function viewHome(){
  const team = S.ui.seasonTeam;
  const todo = Object.values(S.matches).filter(m => !isPlayed(m) && (team === "all" || m.team === team))
    .sort((a, b) => ((a.date || "9999") + (a.time || "")).localeCompare((b.date || "9999") + (b.time || "")));
  const todo1 = team === "all" ? oneDerby(todo) : todo;
  const live = todo1.filter(m => !notStarted(m)), next = todo1.filter(m => notStarted(m));
  const months = {}; for (const m of next){ const k = m.date ? m.date.slice(0, 7) : "zz"; (months[k] ||= []).push(m); }
  const evs = clubEvents().filter(e => e.date >= todayIso()); for (const e of evs) (months[e.date.slice(0, 7)] ||= []).push({...e, _ev:true});
  const sortKey = x => (x.date || "9999") + (x.time || "");
  const cnt = arr => { const nm = arr.filter(x => !x._ev).length, ne = arr.filter(x => x._ev).length; return [nm ? `${nm} match${nm > 1 ? "s" : ""}` : "", ne ? `${ne} événement${ne > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · "); };
  const mLabel = k => { if (k === "zz") return "Date à préciser"; const d = new Date(k + "-15T12:00:00").toLocaleDateString("fr-FR", {month:"long", year:"numeric"}); return d.charAt(0).toUpperCase() + d.slice(1); };
  const st = 'style="border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:8px"';
  return `<div class="row" style="align-items:flex-end"><div><div class="eyebrow">Handball Club de Lille</div><h1>Calendrier</h1></div>
    ${PUB ? "" : `<div class="row sp">${isAdmin() ? `<button class="btn" data-act="ev-new">+ Événement du club</button>` : ""}<a class="btn primary" href="#nouveau">+ Programmer un match</a></div>`}</div>
    ${nextMatchHero()}
    ${recapRing()}
    ${S.ui.evEdit ? evForm() : ""}
    <div class="row filters"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Équipe <select id="season-team" ${st}><option value="all" ${team === "all" ? "selected" : ""}>Tout le club</option>${TEAMS.map(t => `<option value="${t.id}" ${team === t.id ? "selected" : ""}>${esc(teamOpt(t.id, curSeason()))}</option>`).join("")}</select></label>
      <a class="sp muted" href="#saison" style="font-size:14px">Matchs joués et stats → Saison</a></div>
    ${calStrip(team)}
    ${live.length ? `<h3 class="sgroup">En cours</h3><div class="mlist">${live.map(matchCard).join("")}</div>` : ""}
    ${next.length || evs.length ? Object.keys(months).sort().map(k => `<h3 class="sgroup">${mLabel(k)} · ${cnt(months[k])}</h3><div class="mlist">${months[k].sort((a, b) => sortKey(a).localeCompare(sortKey(b))).map(x => x._ev ? evBanner(x) : matchCard(x)).join("")}</div>`).join("")
      : `<div class="empty" style="margin-top:16px"><b>Aucun match programmé</b><span>${PUB ? "Les prochains matchs apparaîtront ici dès qu'ils seront programmés." : "Programme les prochains matchs dès que tu connais les dates : les capitaines feront la convocation quand l'équipe sera connue."}</span>${PUB ? "" : `<a class="btn primary" href="#nouveau">Programmer un match</a>`}</div>`}
    ${PUB ? "" : `<div class="section"><h3>Comment ça marche</h3>
      <div class="kpis">
        <div class="kpi"><div class="l">1 · Programmer</div><div class="d">Ajoute le match dès que la date est connue : adversaire, date, heure, lieu. La convocation peut attendre.</div></div>
        <div class="kpi"><div class="l">2 · Convoquer</div><div class="d">Les capitaines cochent les joueurs présents (« Convocation ») puis placent chacun sur le terrain (« Compo »).</div></div>
        <div class="kpi"><div class="l">3 · Jour J</div><div class="d">« Saisir » pour le direct. Une fois terminé, le match passe dans Saison avec toutes ses stats.</div></div>
      </div></div>`}`;
}
/* ---- vue agenda de la saison : un mini-calendrier par mois, en bande qui défile (1 mois et demi sur téléphone, 4 sur ordinateur) ---- */
