/* HBCL · Tags de joueurs (lot « tags ») : « @Prénom » dans un débrief devient un lien vers la fiche du joueur,
   comme un tag Facebook. Saisie : suggestions dès qu'on tape @, bouton « Taguer automatiquement » pour un débrief collé.
   Le « Rédigé par » devient une liste des joueurs des deux équipes (debriefPid + debriefBy pour l'affichage). */
"use strict";

const tagNorm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tagRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/* les joueurs taguables, du nom le plus long au plus court (« Jean Pierre » avant « Jean ») */
const tagPlayers = () => playersArr().filter(p => p.name && p.name.trim().length > 1).sort((a, b) => b.name.length - a.name.length);

/* texte déjà échappé par esc() → les @Nom connus deviennent des liens */
function mentionLinks(html){
  if (!feat("tags") || html.indexOf("@") < 0) return html;
  const ps = tagPlayers(); if (!ps.length) return html;
  const byName = new Map(ps.map(p => [tagNorm(esc(p.name)), p]));
  const rx = new RegExp("@(" + ps.map(p => tagRx(esc(p.name))).join("|") + ")(?![\\p{L}\\p{N}])", "giu");
  return html.replace(rx, (all, nm) => { const p = byName.get(tagNorm(nm)); return p ? `<a class="mention" href="#joueur-${p.id}">@${esc(p.name)}</a>` : all; });
}

/* « Taguer automatiquement » : ajoute @ devant les noms des joueurs du match trouvés dans le texte */
function autoTag(txt, m){
  const ids = new Set([...(m.lineup || []), ...(m.compo ? Object.values(m.compo).flat() : [])]);
  const ps = tagPlayers().filter(p => ids.size ? ids.has(p.id) : inTeam(p, m.team));
  let n = 0;
  for (const p of ps){
    const rx = new RegExp("(^|[^\\p{L}\\p{N}@])(" + tagRx(p.name) + ")(?![\\p{L}\\p{N}])", "giu");
    txt = txt.replace(rx, (all, pre, nm) => { n++; return pre + "@" + nm; });
  }
  return {txt, n};
}

/* suggestions sous le champ quand on tape @… */
function tagSuggest(ta){
  const box = document.getElementById("tag-sug"); if (!box) return;
  const before = ta.value.slice(0, ta.selectionStart), mm = before.match(/@([\p{L}'’\-]{0,20})$/u);
  if (!mm){ box.innerHTML = ""; return; }
  const q = tagNorm(mm[1]).trim(), m = S.matches[S.route.id] || {};
  const list = tagPlayers().filter(p => p.active !== false && (!q || tagNorm(p.name).startsWith(q) || tagNorm(p.name).includes(" " + q)))
    .sort((a, b) => (inTeam(b, m.team) - inTeam(a, m.team)) || a.name.localeCompare(b.name, "fr")).slice(0, 8);
  box.innerHTML = list.length ? list.map(p => `<button type="button" class="tag" data-act="tag-pick" data-id="${p.id}" data-len="${mm[0].length}">@${esc(p.name)}</button>`).join("") : "";
}
function tagPick(t){
  const ta = document.getElementById("db-text"), p = S.players[t.dataset.id]; if (!ta || !p) return;
  const pos = ta.selectionStart, start = pos - (+t.dataset.len || 1);
  ta.value = ta.value.slice(0, start) + "@" + p.name + " " + ta.value.slice(pos);
  const c = start + p.name.length + 2; ta.focus(); ta.setSelectionRange(c, c);
  document.getElementById("tag-sug").innerHTML = "";
}

/* « Rédigé par » : liste des joueurs, équipe du match d'abord */
function authorSelect(m){
  const cur = m.debriefPid || (tagPlayers().find(p => tagNorm(p.name) === tagNorm(m.debriefBy)) || {}).id || (m.debrief ? "" : AUTH.pid || "");
  const act = playersArr().filter(p => p.active !== false || p.id === cur), by = a => a.sort((x, y) => x.name.localeCompare(y.name, "fr"));
  const grp = TEAMS.map(t => ({t, ps:by(act.filter(p => inTeam(p, t.id)))})).sort((a, b) => (b.t.id === m.team) - (a.t.id === m.team));
  const rest = by(act.filter(p => !TEAMS.some(t => inTeam(p, t.id))));
  const opt = p => `<option value="${p.id}" ${p.id === cur ? "selected" : ""}>${esc(p.name)}</option>`;
  const free = !cur && m.debriefBy;
  return `<label class="f">Rédigé par<select id="db-pid">
    <option value="">— choisis —</option>
    ${grp.filter(g => g.ps.length).map(g => `<optgroup label="${esc(teamName(g.t.id))}">${g.ps.map(opt).join("")}</optgroup>`).join("")}
    ${rest.length ? `<optgroup label="Autres">${rest.map(opt).join("")}</optgroup>` : ""}
    ${free ? `<option value="" selected>${esc(m.debriefBy)} (ancien nom)</option>` : ""}
  </select></label>`;
}
const debriefAuthor = m => { const p = m.debriefPid && S.players[m.debriefPid]; return p ? `<a class="mention" href="#joueur-${p.id}">${esc(p.name)}</a>` : esc(m.debriefBy || ""); };
