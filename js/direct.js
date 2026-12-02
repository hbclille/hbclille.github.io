/* HBCL · Page Direct publique, Twitch, consentement vidéos */
"use strict";
/* ---- page Direct, ouverte à tous ---- */
const notStarted = m => !clockOf(m).running && !(clockOf(m).base > 0) && !(m.score && (m.score.us || m.score.them));
function liveMatches(){
  const today = todayIso();
  return oneDerby(matchesArr().filter(m => m.status !== "done" && (clockOf(m).running || m.date === today || (m.clock && m.clock.startedAt && Date.now() - m.clock.startedAt < 4 * 3600e3))));
}
function upcomingMatches(){
  const today = todayIso();
  return oneDerby(Object.values(S.matches).filter(m => m.status !== "done" && m.date && m.date > today && notStarted(m)))
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
}
const fmtLongDate = (d, t) => { if (!d) return "Date à préciser"; const x = new Date(d + "T12:00:00"); const s = x.toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"}); return s.charAt(0).toUpperCase() + s.slice(1) + (t ? " · " + t.replace(":", "h") : ""); };
const daysTo = d => Math.round((new Date(d + "T12:00:00") - new Date(todayIso() + "T12:00:00")) / 864e5);
function upcomingBlock(list, title){
  if (!list.length) return "";
  return `<div class="section"><h3>${title}</h3><div class="mlist">${list.slice(0, 4).map(m => { const n = daysTo(m.date);
    return `<article class="mcard next${isDerby(m) ? " derby" : ""}">
      <div class="row"><span class="tlogo">${LOGO[m.team ? logoKey(m.team, seasonOf(m)) : "club"]}</span><span class="chip team">${esc(mTeamName(m))}</span>${derbyTag(m)}<span class="chip">${n === 1 ? "Demain" : "Dans " + n + " jours"}</span></div>
      <div class="mscore"><div class="t">${esc(mTeamName(m))}</div><div class="s num" style="font-size:22px">vs</div><div class="t">${esc(m.opponent || "Adversaire")}</div></div>
      <div class="muted" style="font-size:14px">${esc(fmtLongDate(m.date, m.time))}${m.place ? " · " + esc(m.place) : ""}${convIds(m).length ? ` · ${convIds(m).length} joueurs convoqués` : ""}</div>${rdvLine(m)}${refsLine(m)}${rankLine(m)}
      ${addrLine(m)}<div class="row"><a class="btn small primary" href="#compo-${m.id}">Voir la compo</a></div>
    </article>`; }).join("")}</div></div>`;
}
const twitchChan = () => String((S.site || {}).twitch || "").trim().replace(/^https?:\/\/(www\.)?twitch\.tv\//, "").replace(/[^A-Za-z0-9_]/g, "");
/* détection du live Twitch : un petit lecteur caché (API officielle embed.twitch.tv) signale ONLINE / OFFLINE ;
   le lecteur vidéo n'apparaît sur la page Direct que si la chaîne est vraiment en live */
const TV = {live:null, ch:null, player:null};
/* ---- consentement vidéos : les lecteurs Twitch / YouTube (qui déposent leurs propres cookies) ne se chargent qu'après accord ---- */
const MEDIA_KEY = "hbcl-media-ok";
const mediaOk = () => { try { return localStorage.getItem(MEDIA_KEY) === "1"; } catch(e){ return false; } };
function setMedia(v){ try { v ? localStorage.setItem(MEDIA_KEY, "1") : localStorage.removeItem(MEDIA_KEY); } catch(e){} }
const mediaGate = (what, link) => `<div class="mgate"><b>▶ ${what}</b><span>La vidéo est hébergée par ${link.includes("twitch") ? "Twitch" : "YouTube"}, qui dépose ses propres cookies. Elle ne se charge que si tu l'acceptes.</span>
  <div class="row" style="justify-content:center"><button class="btn primary small" data-act="media-ok">Afficher les vidéos</button><a class="btn small" href="${esc(link)}" target="_blank" rel="noopener">Ouvrir sur ${link.includes("twitch") ? "Twitch" : "YouTube"} ↗</a></div>
  <a href="#legal" data-act="legal-go" data-sec="cookies" style="font-size:12px">En savoir plus</a></div>`;
// le point rouge de « Direct » : match réellement commencé (chrono lancé ou score) ou chaîne Twitch en live
function updDot(){ const dot = document.querySelector(".livedot"); if (dot) dot.hidden = !(TV.live === true || liveMatches().some(m => !notStarted(m))); }
function initTwitch(){
  // détection du live sans cookie : l'aperçu public de la chaîne sur le CDN de Twitch redirige vers une image « 404 » quand la chaîne est hors ligne
  const ch = twitchChan(); if (!ch || TV.ch === ch) return; TV.ch = ch;
  const check = async () => {
    try {
      const r = await fetch(`https://static-cdn.jtvnw.net/previews-ttv/live_user_${ch.toLowerCase()}-80x45.jpg?t=${Math.floor(Date.now() / 60000)}`, {cache:"no-store", credentials:"omit"});
      const v = r.ok && !/404_preview/.test(r.url);
      if (TV.live !== v){ TV.live = v; updDot(); safeRender(); }
    } catch(e){ if (TV.live === null){ TV.live = false; } }
  };
  check(); clearInterval(TV.iv); TV.iv = setInterval(check, 45000);
}
function twitchEmbed(m){
  const ch = twitchChan(); if (!ch || m.status === "done") return "";
  // uniquement quand la chaîne est réellement en live
  if (TV.live !== true) return "";
  if (!mediaOk()) return `<div class="section">${mediaGate("Le match est diffusé en direct sur Twitch", "https://www.twitch.tv/" + ch)}</div>`;
  const chat = feat("chat"), dark = document.documentElement.dataset.theme === "dark" || (document.documentElement.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  const key = ch + (chat ? "+chat" + (dark ? "-dark" : "") : "");
  return `<!--keep:${key}--><div data-keep="${key}" class="tvblock${chat && S.ui.chatOff ? " chat-off" : ""}">
    <div class="tvwrap${chat ? " with-chat" : ""}"><div class="tv"><iframe src="https://player.twitch.tv/?channel=${ch}&${twitchParents()}&muted=true&autoplay=true" allowfullscreen title="Direct vidéo Twitch"></iframe></div>
    ${chat ? `<div class="tvchat"><iframe src="https://www.twitch.tv/embed/${ch}/chat?${twitchParents()}${dark ? "&darkpopout" : ""}" title="Chat du direct Twitch"></iframe></div>` : ""}</div>
    <div class="muted tvnote">Vidéo en direct sur <a href="https://www.twitch.tv/${ch}" target="_blank" rel="noopener">twitch.tv/${ch}</a> · le son est coupé au départ, touche l'image pour l'activer.
      ${chat ? `<span class="tvchat-tools"><button class="btn small" data-act="chat-toggle"><span class="on">💬 Masquer le chat</span><span class="off">💬 Afficher le chat</span></button>
        <a class="btn small" href="https://www.twitch.tv/popout/${ch}/chat?popout=" target="_blank" rel="noopener">Écrire dans une fenêtre Twitch ↗</a></span>
        <span class="tvchat-help">Pour écrire, connecte-toi à ton compte Twitch (gratuit) dans le chat. Si la connexion ne passe pas ici, utilise le bouton « fenêtre Twitch ».</span>` : ""}</div>
  </div><!--/keep-->`;
}
function viewDirect(){
  const lives = liveMatches(), m = S.matches[S.route.id];
  if (!m){
    const last = matchesArr().find(x => x.status === "done");
    const up = upcomingMatches();
    return `<div class="eyebrow">En direct</div><h1>Direct</h1>
      ${feat("prochain") ? nextMatchHero() : upcomingBlock(up, up.length > 1 ? "Prochains matchs" : "Prochain match")}
      ${PUB ? "" : `<div class="row" style="margin-top:12px"><a class="btn" href="#kit">🎥 Kit live : tout pour lancer le stream</a></div>`}
      <div class="empty" style="margin-top:16px"><b>Pas de match en cours</b><span>Dès qu'un match commence, le score s'affiche ici en direct, sans recharger la page.</span>
      ${last && !last.summary ? `<a class="btn" href="#stats-${last.id}">Voir le dernier match : ${esc(mTeamName(last))} – ${esc(last.opponent || "")}</a>` : ""}</div>
      ${last && last.summary ? postMatchBox(last, "Dernier match") : ""}
`;
  }
  if (!S.evLoaded) return `<div class="eyebrow">En direct</div><h1>Direct</h1><div class="empty" style="margin-top:16px">Chargement du match…</div>`;
  const st = matchStats(m, S.events), c = clockOf(m), done = m.status === "done";
  // derby : les deux équipes du club, avec leurs buteurs et leurs gardiens
  const tw = twinOf(m), st2 = tw ? matchStats(tw, S.events2 || []) : null;
  const tag = e => tw ? ` <span class="chip team" style="font-size:11px;padding:1px 7px">${esc(mTeamName(S.matches[e.matchId] || m))}</span>` : "";
  const scorers = [...Object.entries(st.P).map(([id, x]) => [id, x, m]), ...(st2 ? Object.entries(st2.P).map(([id, x]) => [id, x, tw]) : [])].filter(([, x]) => x.buts).sort((a, b) => byPts(a[1], b[1])).slice(0, tw ? 8 : 6);
  const feed = (tw ? [...S.events, ...(S.events2 || [])].sort(evSort).reverse().filter(e => (e.kind === "tir" && e.res === "but") || (e.kind === "gb" && e.res === "arret") || e.kind === "sanc" || (e.kind === "tm" && !e.mirror))
    : [...S.events].reverse().filter(e => (e.kind === "tir" && e.res === "but") || (e.kind === "gb" && e.res !== "cote") || e.kind === "sanc" || e.kind === "tm")).slice(0, 25);
  const line = e => {
    if (e.kind === "tm") return `<span class="fx tm">Temps mort</span> ${esc(tmoSideName(m, e.res))}`;
    const n = e.pid ? esc(pl(e.pid).name) + tag(e) : tag(e);
    if (e.kind === "tir") return `<span class="fx us">But</span> ${n}${e.seven ? " · 7 m" : ""}`;
    if (e.kind === "gb" && e.res === "arret") return `<span class="fx sv">Arrêt</span> ${n}${e.seven ? " · 7 m" : ""}`;
    if (e.kind === "gb") return `<span class="fx th">But ${esc(m.opponent || "adverse")}</span>${e.seven ? " · 7 m" : ""}`;
    return `<span class="fx sc">${SANC_LABEL[e.res]}</span> ${n}`;
  };
  return `<div class="row" style="align-items:flex-end"><div><div class="eyebrow">${done ? "Terminé" : notStarted(m) ? `Pas encore commencé${m.time ? " · coup d'envoi " + esc(m.time.replace(":", "h")) : ""}` : '<span class="livebadge">● En direct</span>'} · ${esc(fmtDate(m.date))}${m.place ? " · " + esc(m.place) : ""}</div><h1>Direct ${derbyTag(m)}</h1></div></div>
  ${lives.length > 1 ? `<div class="row" style="margin-top:8px">${lives.map(x => `<a class="btn small ${x.id === m.id ? "primary" : ""}" href="#direct-${x.id}">${esc(mTeamName(x))} – ${esc(x.opponent || "")}</a>`).join("")}</div>` : ""}
  ${twitchEmbed(m)}
  <div class="board" style="margin-top:14px">
    <div class="board-score">
      <div class="board-team">${esc(mTeamName(m))}</div>
      <div class="board-mid"><div class="s num">${st.T.us}<span> : </span>${st.T.them}</div>
        <div class="dclock num">${tmoActive(m) ? `<span class="tmbanner">⏸ Temps mort ${esc(tmoSideName(m, m.tmo.side))} · <b data-tmo>${tmoText(tmoLeft(m))}</b></span><br>` : ""}${done ? "Fin du match" : notStarted(m) ? `Coup d'envoi${m.time ? " à " + esc(m.time.replace(":", "h")) : " à venir"}` : `<span data-clock>${mmss(elapsed(m))}</span> · ${halfName(c.half || 1)}${c.running ? "" : " · pause"}`}</div></div>
      <div class="board-team">${esc(m.opponent || "Adversaire")}</div>
    </div>
  </div>
  ${!done && notStarted(m) && feat("pronos") ? `<div class="section">${pronoBox(m)}</div>` : ""}
  ${done ? voteBox(m) : ""}
  ${done ? postMatchBox(m, "Après-match") + (feat("partage") && S.events.length ? `<div class="row" style="margin-top:10px">${shareResultBtn(m)}</div>` : "") + awardsBlock(m, S.events) : ""}
  <div class="dgrid">
    <div class="section"><h3>Le fil du match</h3>
      ${feed.length ? `<div class="log">${feed.map(e => `<div class="log-row" style="grid-template-columns:52px 1fr"><div class="mn num">${e.min}'<small>${halfName(e.half)}</small></div><div>${line(e)}</div></div>`).join("")}</div>` : `<div class="empty">Coup d'envoi imminent.</div>`}
    </div>
    <div class="section"><h3>Buteurs</h3>
      ${scorers.length ? `<div class="log">${scorers.map(([id, x, mm]) => `<div class="log-row" style="grid-template-columns:1fr auto"><span><a class="plink" href="#joueur-${id}">${esc(pl(id).name)}</a>${tw ? ` <span class="chip team" style="font-size:11px;padding:1px 7px">${esc(mTeamName(mm))}</span>` : ""}</span><b class="num">${ptsLab(x)}</b></div>`).join("")}</div>` : `<div class="empty">Pas encore de but.</div>`}
      ${[[m, st], ...(tw ? [[tw, st2]] : [])].map(([mm, ss]) => `${tw ? `<h3 style="margin:14px 0 0">${esc(mTeamName(mm))}</h3>` : ""}<div class="kpis" style="margin-top:${tw ? 6 : 12}px">
        <div class="kpi"><div class="l">Réussite au tir</div><div class="v num">${fmtPct(pct(ss.T.goals, ss.T.shots))}</div><div class="d">${ss.T.goals} buts sur ${ss.T.shots} tirs</div></div>
        <div class="kpi"><div class="l">Arrêts</div><div class="v num">${ss.T.saves}</div><div class="d">${fmtPct(pct(ss.T.saves, ss.T.faced))} des tirs cadrés</div></div>
      </div>`).join("")}
      <div class="row" style="margin-top:12px">${tw ? [m, tw].map(mm => `<a class="btn small" href="#stats-${mm.id}">Stats ${esc(mTeamName(mm))}</a><a class="btn small" href="#compo-${mm.id}">Compo ${esc(mTeamName(mm))}</a>`).join("") : `<a class="btn" href="#stats-${m.id}">Toutes les stats du match</a><a class="btn" href="#compo-${m.id}">Compo</a>`}</div>
    </div>
  </div>
  <p class="muted" style="font-size:12px">La page se met à jour toute seule à chaque action saisie au bord du terrain.</p>
  ${PUB ? "" : `<p style="margin:8px 0 0"><a class="btn small" href="#kit">🎥 Kit live : tout pour lancer le stream</a></p>`}
  ${PUB ? "" : `<p class="muted" style="font-size:12px">Incrustation du score pour le live (Streamlabs / OBS, source « page web » 1920×1080) : <a href="overlay.html?m=${m.id}&bg=1" target="_blank">${esc(location.origin + location.pathname.replace(/index\.html$/, ""))}overlay.html</a></p>`}
  ${upcomingBlock(upcomingMatches(), "Ensuite")}`;
}
