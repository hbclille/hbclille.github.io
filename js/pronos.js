/* HBCL · Lot « pronos » : pronostics de score avant chaque match (classement des pronostiqueurs)
   et vote « MVP du public » pendant 48 h après le match. Il faut un compte au mail validé pour participer.
   Base : collections pronos/{match}_{compte} et votes/{match}_{compte} (règles dans firestore.rules). */
"use strict";

const VOTE_MS = 48 * 3600e3;
let pronoSubs = null;
function ensurePronoSubs(){
  if (pronoSubs || !feat("pronos")) return;
  S.pronos = []; S.votes = [];
  pronoSubs = [Store.sub("pronos", null, d => { S.pronos = d; safeRender(); }, () => {}),
               Store.sub("votes", null, d => { S.votes = d; safeRender(); }, () => {})];
}
const myUid = () => AUTH.user && AUTH.user.uid;
const canPlay = () => !!(AUTH.user && AUTH.user.emailVerified);
const myName = () => (AUTH.pid && S.players[AUTH.pid] && S.players[AUTH.pid].name) || (AUTH.user && (AUTH.user.displayName || (AUTH.user.email || "").split("@")[0])) || "Supporter";
const pronosOf = mid => (S.pronos || []).filter(p => p.matchId === mid);

/* points : score exact 5 ; bon résultat et à moins de 5 buts d'écart au total (ex. 30-25 pour 32-27 : 2 + 2 = 4) 3 ;
   bon résultat (victoire, nul ou défaite) 1 */
function pronoPts(p, sc){
  if (!sc) return 0;
  if (p.us === sc.us && p.them === sc.them) return 5;
  const s = x => Math.sign(x.us - x.them);
  if (s(p) !== s(sc)) return 0;
  return Math.abs(p.us - sc.us) + Math.abs(p.them - sc.them) < 5 ? 3 : 1;
}

function pronoBox(m){
  if (!feat("pronos")) return "";
  ensurePronoSubs();
  const list = pronosOf(m.id), mine = list.find(p => p.uid === myUid()), open = notStarted(m) && m.status !== "done";
  const n = list.length, head = `<div class="pr-head"><b>🔮 Pronostics</b><small>${n ? `${n} prono${n > 1 ? "s" : ""}` : "sois le premier !"}</small></div>`;
  if (open){
    if (!AUTH.user) return `<div class="prono">${head}<p class="muted">Connecte-toi pour pronostiquer le score et grimper au classement des pronostiqueurs.</p><a class="btn small" href="#connexion">Me connecter</a></div>`;
    if (!canPlay()) return `<div class="prono">${head}<p class="muted">Valide ton adresse e-mail pour pouvoir pronostiquer.</p></div>`;
    return `<div class="prono">${head}<form class="pr-form" data-form="prono" data-id="${m.id}">
      <label><small>${esc(mTeamName(m))}</small><input type="number" inputmode="numeric" min="0" max="80" name="us" value="${mine ? mine.us : ""}" required></label><span>–</span>
      <label><small>${esc(m.opponent || "Adversaire")}</small><input type="number" inputmode="numeric" min="0" max="80" name="them" value="${mine ? mine.them : ""}" required></label>
      <button class="btn small primary">${mine ? "Modifier" : "Valider"}</button></form>
      <p class="muted" style="font-size:12px;margin:6px 0 0">Score exact : 5 pts · bon résultat à moins de 5 buts près : 3 pts · bon résultat (victoire, nul ou défaite) : 1 pt. Modifiable jusqu'au coup d'envoi.</p></div>`;
  }
  if (!n) return "";
  const sc = m.status === "done" ? (m.score || null) : null;
  const rows = [...list].sort((a, b) => sc ? pronoPts(b, sc) - pronoPts(a, sc) : (a.name || "").localeCompare(b.name || ""));
  return `<div class="prono">${head}<div class="pr-list">${rows.map(p => `<div class="pr-row${p.uid === myUid() ? " me" : ""}"><span>${esc(p.name || "?")}</span><b class="num">${p.us} – ${p.them}</b>${sc ? `<em class="pts p${pronoPts(p, sc)}">+${pronoPts(p, sc)}</em>` : ""}</div>`).join("")}</div></div>`;
}
const pronoChip = m => feat("pronos") && pronosOf(m.id).length ? `<span class="chip">🔮 ${pronosOf(m.id).length}</span>` : "";

/* classement des pronostiqueurs (saison choisie) */
function pronoBoard(){
  if (!feat("pronos")) return "";
  ensurePronoSubs();
  const done = Object.fromEntries(matchesArr().filter(m => m.status === "done" && m.score && inFilter(m, "all")).map(m => [m.id, m]));
  const t = {};
  for (const p of S.pronos || []){ const m = done[p.matchId]; if (!m) continue; const x = t[p.uid] ||= {name:p.name, pts:0, exact:0, n:0}; const k = pronoPts(p, m.score); x.pts += k; x.n++; if (k === 5) x.exact++; x.name = p.name || x.name; }
  const rows = Object.entries(t).sort((a, b) => b[1].pts - a[1].pts || b[1].exact - a[1].exact).slice(0, 10);
  return `<div class="section"><h3>🔮 Le classement des pronostiqueurs</h3>${rows.length ? `<div class="pr-board">${rows.map(([uid, x], i) => `<div class="pr-row${uid === myUid() ? " me" : ""}"><span class="rk">${["🥇", "🥈", "🥉"][i] || i + 1}</span><span>${esc(x.name || "?")}</span><small>${x.n} prono${x.n > 1 ? "s" : ""} · ${x.exact} exact${x.exact > 1 ? "s" : ""}</small><b class="num">${x.pts} pts</b></div>`).join("")}</div>`
    : `<p class="muted" style="margin:0">Pas encore de prono sur un match terminé. Pronostique le prochain match depuis le Calendrier !</p>`}</div>`;
}

/* ---- vote MVP du public ---- */
const votesOf = mid => (S.votes || []).filter(v => v.matchId === mid);
const voteOpen = m => m.status === "done" && m.endedAt && Date.now() < m.endedAt + VOTE_MS;
function voteResult(m){
  const c = {}; for (const v of votesOf(m.id)) c[v.pid] = (c[v.pid] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
}
function voteBox(m){
  if (!feat("pronos") || m.status !== "done") return "";
  ensurePronoSubs();
  const res = voteResult(m), total = res.reduce((a, [, n]) => a + n, 0), mine = votesOf(m.id).find(v => v.uid === myUid()), open = voteOpen(m);
  if (!open && !total) return "";
  const players = convIds(m).filter(id => S.players[id]).sort((a, b) => pl(a).name.localeCompare(pl(b).name, "fr"));
  const left = open ? Math.max(0, Math.ceil((m.endedAt + VOTE_MS - Date.now()) / 3600e3)) : 0;
  const bars = res.map(([pid, n]) => `<div class="vt-bar${mine && mine.pid === pid ? " me" : ""}"><span>${esc(pl(pid).name)}</span><i style="width:${Math.round(100 * n / total)}%"></i><b>${Math.round(100 * n / total)} %</b></div>`).join("");
  return `<div class="section vote"><h3>👏 MVP du public ${open ? `<small class="muted">· vote ouvert encore ${left} h</small>` : ""}</h3>
    ${!open && res[0] ? `<div class="vt-win">👏 <b>${esc(pl(res[0][0]).name)}</b> élu${pl(res[0][0]).sex === "F" ? "e" : ""} MVP du public avec ${Math.round(100 * res[0][1] / total)} % des ${total} votes</div>` : ""}
    ${open && !mine ? (canPlay() ? `<p class="muted" style="margin:0 0 8px">Qui a été le meilleur selon toi ? Un vote par personne.</p><div class="vt-grid">${players.map(id => `<button class="btn small" data-act="vote" data-id="${m.id}" data-pid="${id}">${esc(pl(id).name)}</button>`).join("")}</div>`
      : `<p class="muted" style="margin:0">${AUTH.user ? "Valide ton adresse e-mail pour voter." : `<a href="#connexion">Connecte-toi</a> pour voter.`}</p>`) : ""}
    ${(mine || !open) && total ? `<div class="vt-res">${bars}<small class="muted">${total} vote${total > 1 ? "s" : ""}${mine ? " · merci pour ton vote !" : ""}</small></div>` : ""}</div>`;
}

async function savePronoForm(f){
  const m = S.matches[f.dataset.id]; if (!m || !canPlay()) return;
  const us = Math.max(0, Math.min(80, parseInt(f.us.value, 10))), them = Math.max(0, Math.min(80, parseInt(f.them.value, 10)));
  if (isNaN(us) || isNaN(them)) return toast("Indique les deux scores");
  try { await Store.put("pronos", `${m.id}_${myUid()}`, {matchId:m.id, uid:myUid(), name:myName().slice(0, 40), us, them, at:Date.now()}); toast(`🔮 Prono enregistré : ${us} – ${them}`); }
  catch(e){ toast("Prono refusé : le match a peut-être déjà commencé"); }
}
async function castVote(mid, pid){
  if (!canPlay()) return;
  try { await Store.put("votes", `${mid}_${myUid()}`, {matchId:mid, uid:myUid(), pid, at:Date.now()}); toast(`👏 Vote enregistré pour ${pl(pid).name}`); }
  catch(e){ toast("Vote refusé : il est peut-être clos"); }
}
