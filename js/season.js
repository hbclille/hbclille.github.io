/* HBCL · Classement, vidéos, débrief, page Saison */
"use strict";
/* ---- classement du championnat (data/classement.json, mis à jour tous les 2 jours depuis protournoi.fr) ---- */
async function loadStandings(){
  try { S.standings = await (await fetch("data/classement.json?t=" + Date.now(), {cache:"no-store"})).json(); safeRender(); } catch(e){ S.standings = null; }
}
const ourRow = teamId => { const c = S.standings; if (!c) return null; const name = Object.keys(c.ours || {}).find(k => c.ours[k] === teamId); return c.rows.find(r => r.team === name) || null; };
const oppRow = name => { const c = S.standings, n = String(name || "").toLowerCase().trim(); if (!c || !n) return null;
  return c.rows.find(r => !(c.ours || {})[r.team] && (r.team.toLowerCase() === n || r.team.toLowerCase().startsWith(n) || n.startsWith(r.team.toLowerCase().split(" ")[0]))) || null; };
const rankLine = m => { const a = ourRow(m.team), b = oppRow(m.opponent); if (!a && !b) return "";
  return `<div class="muted" style="font-size:13px">🏆 Classement : ${a ? `${esc(mTeamName(m))} <b>${rankTxt(a)}</b>` : ""}${a && b ? " · " : ""}${b ? `${esc(m.opponent)} <b>${rankTxt(b)}</b>` : ""}</div>`; };
const rankTxt = r => r ? `${r.rank === 1 ? "1er" : r.rank + "e"} · ${r.pts} pt${r.pts > 1 ? "s" : ""}` : "";
/* logos des clubs adverses : img/clubs/<nom>.png (ex. roubaix.png), listés ici. Le robot YouTube s'en sert aussi pour les miniatures. */
const CLUB_LOGOS = ["roubaix", "mons", "lomme", "villeneuve", "wattrelos", "hem", "madeleine", "decathlon"];
const clubKey = name => String(name || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function clubLogo(name){
  const k = clubKey(name); if (!k) return "";
  const hit = CLUB_LOGOS.find(c => ("-" + k + "-").includes("-" + c + "-"));   // le nom du logo apparaît comme un mot du nom de l'équipe
  return hit ? `img/clubs/${hit}.png` : "";
}
const clubImg = (name, cls = "clublogo") => { const u = clubLogo(name); return u ? `<img class="${cls}" src="${u}" alt="" loading="lazy">` : ""; };
function standingsBlock(team){
  const c = S.standings; if (!c || !(c.rows || []).length) return "";
  const our = c.ours || {}, sn = curSeason();
  const nm = r => our[r.team] ? `<img class="clublogo" src="img/hbcl-96.png" alt=""><b>${esc(teamName(our[r.team], sn))}</b> <span class="muted" style="font-size:12px">${esc(r.team)}</span>` : `${clubImg(r.team) || `<span class="clublogo none"></span>`}${esc(r.team)}`;
  const upd = c.updatedAt ? new Date(c.updatedAt).toLocaleDateString("fr-FR", {day:"numeric", month:"long"}) : "";
  return `<div class="section"><div class="row"><h3 style="margin:0">Classement · ${esc(c.poule || "")} <span class="muted" style="font-weight:500">${esc(c.competition || "")}</span></h3>
    <a class="btn small sp" href="${esc(c.source)}" target="_blank" rel="noopener">Site officiel ↗</a></div>
    <div class="tablewrap" style="margin-top:8px"><table class="standings">
      <thead><tr><th>#</th><th style="text-align:left">Équipe</th><th>Pts</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Diff.</th></tr></thead>
      <tbody>${c.rows.map(r => `<tr class="${our[r.team] ? "us" + (team === our[r.team] ? " sel" : "") : ""}"><td class="num">${r.rank}</td><td style="text-align:left">${nm(r)}</td><td class="num"><b>${r.pts}</b></td><td class="num">${r.j}</td><td class="num">${r.v}</td><td class="num">${r.n}</td><td class="num">${r.d}</td><td class="num">${r.diff > 0 ? "+" : ""}${r.diff}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="muted" style="font-size:12px;margin:6px 0 0">Mis à jour le ${esc(upd)} · source protournoi.fr · Diff. = différence de buts</p></div>`;
}
/* ---- replays & capsules vidéo (Twitch, YouTube…) ---- */
function videoEmbed(url){
  let m = url.match(/twitch\.tv\/videos\/(\d+)/); if (m) return `https://player.twitch.tv/?video=${m[1]}&${twitchParents()}&autoplay=false`;
  m = url.match(/clips\.twitch\.tv\/([\w-]+)/) || url.match(/twitch\.tv\/\w+\/clip\/([\w-]+)/); if (m) return `https://clips.twitch.tv/embed?clip=${m[1]}&${twitchParents()}&autoplay=false`;
  m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/); if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}`;
  return null;
}
const VKIND = {full:"Match complet", capsule:"Résumé / capsule", clip:"Action"};
function videosBlock(m){
  const vids = m.videos || [], ed = canDebrief(m) && S.mode !== "pub";
  if (!vids.length && !ed) return "";   // (le bouton robot YouTube n'apparaît que pour ceux qui peuvent ajouter des vidéos)
  return `<div class="section" id="videos"><h3>▶ Replay et vidéos</h3>${ytRobotBox(m)}
    ${vids.length ? `<div class="vids">${vids.map((v, i) => { const e = videoEmbed(v.url);
      return `<div class="vid">${e ? (mediaOk() ? `<div class="vframe"><iframe src="${esc(e)}" allowfullscreen loading="lazy" title="${esc(v.title || VKIND[v.kind] || "Vidéo")}"></iframe></div>` : `<div class="vframe gate">${mediaGate(esc(v.title || VKIND[v.kind] || "Vidéo"), v.url)}</div>`) : ""}
        <div class="row" style="margin-top:6px"><b>${esc(v.title || VKIND[v.kind] || "Vidéo")}</b><span class="chip">${esc(VKIND[v.kind] || "Vidéo")}</span><a class="btn small sp" href="${esc(v.url)}" target="_blank" rel="noopener">Ouvrir ↗</a>${ed ? `<button class="btn small" data-act="vid-del" data-i="${i}">Retirer</button>` : ""}</div></div>`; }).join("")}</div>` : `<p class="muted">Pas encore de vidéo pour ce match.</p>`}
    ${ed ? `<form class="form" id="vidform" style="margin-top:12px;max-width:720px">
      <div class="row"><label class="f" style="flex:2">Lien de la vidéo<input id="vid-url" placeholder="https://www.twitch.tv/videos/… ou https://youtu.be/…" required></label>
      <label class="f" style="flex:1">Type<select id="vid-kind">${Object.entries(VKIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label></div>
      <label class="f">Titre (facultatif)<input id="vid-title" placeholder="ex. Les 5 minutes de folie de la 2e mi-temps"></label>
      <div class="row"><button class="btn primary" type="submit">Ajouter la vidéo</button><span class="muted" style="font-size:12px">Twitch efface les replays au bout de 7 jours : mets plutôt le lien YouTube une fois la vidéo exportée (voir le Kit live).</span></div>
    </form>` : ""}</div>`;
}
/* ---- débrief du match (texte libre, écrit par le liveur, un capitaine ou un admin) ---- */
const canDebrief = m => !PUB && (isAdmin() || AUTH.role === "editor" || S.mode === "local");
function debriefHtml(t){
  const h = esc(t || "").split(/\n{2,}/).map(par => `<p>${par.replace(/\n/g, "<br>").replace(/^(#+\s*)(.*)$/, "<b>$2</b>")}</p>`).join("");
  return typeof mentionLinks === "function" ? mentionLinks(h) : h;
}
function viewDebrief(){
  const m = S.matches[S.route.id];
  if (!m) return `<div class="empty"><b>Match introuvable</b><a class="btn" href="#saison">Retour</a></div>`;
  const sc = m.score || {}, ed = S.ui.editDebrief === m.id && canDebrief(m);
  return `<div class="eyebrow">Débrief · ${esc(fmtDate(m.date))}${m.place ? " · " + esc(m.place) : ""}</div>
  <h1>${esc(mTeamName(m))} ${sc.us ?? "–"} – ${sc.them ?? "–"} ${esc(m.opponent || "")}</h1>
  <div class="row" style="margin-top:6px"><a class="btn small" href="#stats-${m.id}">Stats du match</a>${canDebrief(m) && !ed ? `<button class="btn small primary" data-act="debrief-edit">${m.debrief ? "Modifier le débrief" : "Écrire le débrief"}</button>` : ""}</div>
  ${ed ? `<form class="form" id="debriefform" style="margin-top:14px">
      ${feat("tags") ? authorSelect(m) : `<label class="f">Rédigé par<input id="db-by" value="${esc(m.debriefBy || (S.players[AUTH.pid] || {}).name || "")}" placeholder="ex. Saucisse"></label>`}
      <label class="f">Débrief<textarea id="db-text" rows="18" style="min-height:320px;font:inherit;line-height:1.5;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--surface)" placeholder="Colle ou écris le débrief ici. Laisse une ligne vide entre deux paragraphes.${feat("tags") ? " Tape @ pour taguer un joueur." : ""}">${esc(m.debrief || "")}</textarea></label>
      ${feat("tags") ? `<div id="tag-sug" class="tag-sug"></div><div class="row" style="margin:-4px 0 10px"><button type="button" class="btn small" data-act="tag-auto">✨ Taguer automatiquement les joueurs du match</button><span class="muted" style="font-size:13px">ou tape @ suivi du prénom</span></div>` : ""}
      <div class="row"><button class="btn primary" type="submit">Enregistrer</button><button type="button" class="btn" data-act="debrief-cancel">Annuler</button>${m.debrief ? `<button type="button" class="btn sp ${S.ui.confirm === "dbdel" ? "danger" : ""}" data-act="debrief-del">${S.ui.confirm === "dbdel" ? "Confirmer la suppression" : "Supprimer le débrief"}</button>` : ""}</div>
    </form>`
  : m.debrief ? `<article class="debrief">${debriefHtml(m.debrief)}
      <footer class="muted">${m.debriefBy || m.debriefPid ? "Débrief de " + (typeof debriefAuthor === "function" && feat("tags") ? debriefAuthor(m) : esc(m.debriefBy)) : ""}${m.debriefAt ? " · " + new Date(m.debriefAt).toLocaleDateString("fr-FR") : ""}</footer></article>`
  : `<div class="empty" style="margin-top:16px"><b>Pas encore de débrief pour ce match</b>${canDebrief(m) ? `<span>Colle ici le compte rendu de la personne chargée du débrief.</span>` : `<span>Il sera publié ici après le match.</span>`}</div>`}`;
}
async function saveCompo(m, c){
  const lineup = [...new Set(Object.values(c).flat())];   // convoqué = placé sur le terrain
  try { await Store.put("matches", m.id, {...strip(m), compo:c, lineup, gks:lineup.filter(x => pl(x).gk || (c.GB || []).includes(x))}); } catch(e){}
}

/* ---- page Saison ---- */
function viewSeason(){
  CHARTS.length = 0;
  if (!S.allEvents) return `<div class="eyebrow">Cumul</div><h1>Saison</h1><div class="empty" style="margin-top:16px">Calcul des statistiques de la saison…</div>`;
  const team = S.ui.seasonTeam;
  const ms = matchesArr().filter(m => inFilter(m) && isPlayed(m)).reverse();
  const byM = {}; for (const e of S.allEvents) (byM[e.matchId] ||= []).push(e);
  const agg = {}, gk = {}; const per = [];
  for (const m of ms){
    const evs = (byM[m.id] || []).sort(evSort); const st = matchStats(m, evs);
    per.push({m, st});
    if (!evs.length) continue;
    const present = new Set([...(m.lineup || []), ...Object.keys(st.P)]);
    for (const id of present){
      const a = agg[id] ||= {mj:0, tirs:0, buts:0, pts:0, arret:0, cote:0, st:0, sb:0, deux:0, jaune:0, rouge:0};
      const s = st.P[id]; a.mj++;
      if (s) for (const k in a) if (k !== "mj") a[k] += s[k] || 0;
    }
    for (const [id, g] of Object.entries(st.G).filter(([k]) => k !== "_")){ const a = gk[id] ||= {mj:0, cadres:0, arrets:0, buts:0}; a.mj++; a.cadres += g.cadres; a.arrets += g.arrets; a.buts += g.buts; }
  }
  // « Tout le club » : un derby oppose le club à lui-même → hors bilan, victoires/défaites et moyennes ; affiché à part
  const clubWide = team === "all";
  const played = per.filter(x => (x.st.T.shots || x.st.T.faced) && !(clubWide && x.m.derby));
  const derbies = clubWide ? per.filter(x => x.m.derby && (x.st.T.shots || x.st.T.faced) && (!twinOf(x.m) || x.m.team === TEAMS[0].id)) : [];
  const W = played.filter(x => x.st.T.us > x.st.T.them).length, L = played.filter(x => x.st.T.us < x.st.T.them).length, D = played.length - W - L;
  const tot = played.reduce((a, x) => { a.us += x.st.T.us; a.them += x.st.T.them; a.g += x.st.T.goals; a.s += x.st.T.shots; a.sv += x.st.T.saves; a.f += x.st.T.faced; return a; }, {us:0, them:0, g:0, s:0, sv:0, f:0});
  if (played.length){
    const lab = played.map((x, i) => (x.m.opponent || "M" + (i + 1)).slice(0, 10));
    CHARTS.push({id:"s-pct", type:"line", labels:lab, catX:true, yMax:100, unit:" %", series:[
      {name:"Réussite au tir", color:"var(--us)", values:played.map(x => pct(x.st.T.goals, x.st.T.shots))},
      {name:"Arrêts gardiens", color:"var(--them)", values:played.map(x => pct(x.st.T.saves, x.st.T.faced))}]});
    CHARTS.push({id:"s-score", type:"bars", labels:lab, series:[
      {name:"Points marqués", color:"var(--us)", values:played.map(x => x.st.T.us)},
      {name:"Points encaissés", color:"var(--them)", values:played.map(x => x.st.T.them)}]});
  }
  const {k, d} = S.ui.sort;
  const rows = Object.entries(agg).map(([id, a]) => ({id, p:pl(id), a, pc:a.tirs ? a.buts / a.tirs : -1, bpm:a.mj ? a.buts / a.mj : 0}))
    .filter(r => !(r.p.gk && !r.a.tirs))
    .sort((x, y) => { const vx = k === "name" ? x.p.name : k === "pc" ? x.pc : k === "bpm" ? x.bpm : x.a[k]; const vy = k === "name" ? y.p.name : k === "pc" ? y.pc : k === "bpm" ? y.bpm : y.a[k]; return (typeof vx === "string" ? vx.localeCompare(vy, "fr") : vx - vy) * d; });
  const th = (key, label) => `<th class="sortable" data-act="sort" data-k="${key}" aria-sort="${k === key ? (d > 0 ? "ascending" : "descending") : "none"}">${label}${k === key ? (d > 0 ? " ↑" : " ↓") : ""}</th>`;
  return `<div class="row" style="align-items:flex-end"><div><div class="eyebrow">Cumul${team !== "all" ? " · " + esc(teamName(team, selSeason())) : ""}</div><h1>${selSeason() === "all" ? "Toutes les saisons" : "Saison " + selSeason().replace("-", "–")}</h1></div>
    <button class="btn small sp" data-act="season-refresh">Actualiser</button></div>
    ${filterBar()}
    ${standingsBlock(team)}
    ${recapButton()}
    ${raceBlock()}
    ${pronoBoard()}
    ${recordsBlock()}
    ${(() => { const pm0 = matchesArr().filter(m => inFilter(m) && isPlayed(m)), pm = S.ui.seasonTeam === "all" ? oneDerby(pm0) : pm0; return pm.length ? `<div class="section"><h3>Matchs joués · ${pm.length}</h3><div class="mlist">${pm.map(matchCard).join("")}</div></div>` : ""; })()}
  ${!played.length && derbies.length ? `<div class="section"><div class="kpis">${derbies.map(x => `<div class="kpi derbykpi"><div class="l">🔥 Derby · ${esc(fmtDate(x.m.date))}</div><div class="v num">${x.st.T.us} – ${x.st.T.them}</div><div class="d">${esc(mTeamName(x.m))} – ${esc(x.m.opponent || "")} · hors bilan du club</div></div>`).join("")}</div></div>` : ""}
  ${!played.length ? (derbies.length ? "" : `<div class="empty" style="margin-top:16px"><b>Pas encore de match saisi pour cette sélection</b><span>Le cumul de la saison se remplit à chaque match saisi.</span></div>`) : `
  <div class="section"><div class="kpis">
    <div class="kpi"><div class="l">Bilan</div><div class="v num">${W}V · ${D}N · ${L}D</div><div class="d">${played.length} matchs saisis${derbies.length ? ` · derby${derbies.length > 1 ? "s" : ""} à part` : ""}</div></div>
    ${derbies.map(x => `<div class="kpi derbykpi"><div class="l">🔥 Derby · ${esc(fmtDate(x.m.date))}</div><div class="v num">${x.st.T.us} – ${x.st.T.them}</div><div class="d">${esc(mTeamName(x.m))} – ${esc(x.m.opponent || "")} · hors bilan du club</div></div>`).join("")}
    <div class="kpi"><div class="l">Points par match</div><div class="v num">${(tot.us / played.length).toFixed(1)}</div><div class="d">${(tot.them / played.length).toFixed(1)} encaissés en moyenne</div></div>
    <div class="kpi"><div class="l">Réussite au tir</div><div class="v num">${fmtPct(pct(tot.g, tot.s))}</div><div class="d">${tot.g} buts sur ${tot.s} tirs</div></div>
    <div class="kpi"><div class="l">Arrêts gardiens</div><div class="v num">${fmtPct(pct(tot.sv, tot.f))}</div><div class="d">${tot.sv} arrêts sur ${tot.f} tirs cadrés</div></div>
  </div></div>
  <div class="section"><div class="cgrid">
    ${chartBox("s-score", "Score match par match", "Du plus ancien au plus récent")}
    ${chartBox("s-pct", "Réussite et arrêts match par match", "Pourcentage sur l'ensemble du match")}
  </div></div>
  <div class="section"><h2>Classement des joueurs</h2>
    <div class="tablewrap"><table><thead><tr>${th("name","Joueur")}${th("mj","MJ")}${th("buts","Buts")}${th("tirs","Tirs")}${th("pc","%")}${th("bpm","Buts/m")}${th("pts","Pts")}${th("sb","7 m")}${th("deux","2'")}${th("rouge","R")}</tr></thead><tbody>
    ${rows.map(r => `<tr><td class="name"><a class="plink" href="#joueur-${r.id}">${esc(r.p.name)}</a>${r.p.sex === "F" ? ' <span class="chip f">F</span>' : ""}</td><td>${r.a.mj}</td><td>${r.a.buts}</td><td>${r.a.tirs}</td><td>${fmtPct(pct(r.a.buts, r.a.tirs))}</td><td>${r.bpm.toFixed(1)}</td><td>${r.a.pts}</td><td>${r.a.st ? r.a.sb + "/" + r.a.st : "–"}</td><td>${r.a.deux || ""}</td><td>${r.a.rouge || ""}</td></tr>`).join("")}
    </tbody></table></div></div>
  <div class="section"><h2>Gardiens</h2>
    <div class="tablewrap"><table><thead><tr><th>Gardien·ne</th><th>Matchs</th><th>Arrêts</th><th>Tirs cadrés</th><th>%</th><th>Buts encaissés</th></tr></thead><tbody>
    ${Object.entries(gk).sort((a, b) => b[1].arrets - a[1].arrets).map(([id, g]) => `<tr><td class="name">${id === "_" ? "Non précisé" : `<a class="plink" href="#joueur-${id}">${esc(pl(id).name)}</a>`}</td><td>${g.mj}</td><td>${g.arrets}</td><td>${g.cadres}</td><td>${fmtPct(pct(g.arrets, g.cadres))}</td><td>${g.buts}</td></tr>`).join("")}
    </tbody></table></div></div>
  <div class="section"><h2>Matchs</h2>
    <div class="tablewrap"><table><thead><tr><th>Match</th><th>Date</th><th>Score</th><th>Réussite</th><th>Arrêts</th></tr></thead><tbody>
    ${played.slice().reverse().map(x => `<tr><td class="name"><a href="#stats-${x.m.id}" style="color:inherit">${esc(mTeamName(x.m))} – ${esc(x.m.opponent || "")}</a></td><td>${esc(fmtDate(x.m.date))}</td><td>${x.st.T.us} – ${x.st.T.them}</td><td>${fmtPct(pct(x.st.T.goals, x.st.T.shots))}</td><td>${fmtPct(pct(x.st.T.saves, x.st.T.faced))}</td></tr>`).join("")}
    </tbody></table></div></div>`}`;
}
