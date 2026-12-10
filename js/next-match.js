/* HBCL · Lot « prochain » : encart du prochain match de chaque équipe avec compte à rebours,
   et ajout du match au calendrier du téléphone (fichier .ics). */
"use strict";

/* date et heure du coup d'envoi (heure de Paris) → objet Date */
function kickoff(m){
  if (!m.date) return null;
  const [y, mo, d] = m.date.split("-").map(Number), [h, mi] = (m.time || "20:00").split(":").map(Number);
  return new Date(y, mo - 1, d, h || 0, mi || 0);
}
function countdownTxt(ms){
  if (ms <= 0) return "C'est l'heure !";
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60;
  const p2 = n => String(n).padStart(2, "0");
  return `${p2(d * 24 + h)}:${p2(mi)}:${p2(se)}`;   // le jour du match : heures, minutes, secondes (avant, l'encart affiche seulement J-x)
}

/* un encart par équipe (le prochain match de chacune), derby compris une seule fois */
function nextMatchHero(){
  if (!feat("prochain")) return "";
  // matchs à venir, celui du jour compris (upcomingMatches ne garde que les jours suivants)
  const today = todayIso();
  const up = oneDerby(Object.values(S.matches).filter(m => m.status !== "done" && m.date && m.date >= today && (m.date > today || !isPlayed(m))))
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  const seen = new Set(), picks = [];
  for (const m of up){ const k = m.derby ? "derby" : m.team; if (!seen.has(k) && (!m.derby || !seen.has(m.team))){ seen.add(k); seen.add(m.team); if (m.twin && S.matches[m.twin]) seen.add(S.matches[m.twin].team); picks.push(m); } if (picks.length >= 2) break; }
  if (!picks.length) return "";
  return `<div class="nexthero">${picks.map(m => { const k = kickoff(m), home = /domicile/i.test(m.place || "");
    return `<article class="nh t-${m.team}${isDerby(m) ? " derby" : ""}">
      <div class="nh-top"><span class="eyebrow">Prochain match · ${esc(mTeamName(m))}</span>${derbyTag(m)}</div>
      <div class="nh-vs"><b>${esc(mTeamName(m))}</b><span>vs</span><b>${esc(m.opponent || "?")}</b></div>
      <div class="nh-when">${esc(fmtDate(m.date))}${m.time ? " · " + esc(hh(m.time)) : ""} · ${home ? "🏠 à domicile" : "🚌 à l'extérieur"}</div>
      ${!notStarted(m) ? `<a class="nh-live" href="#direct-${m.id}">🔴 En direct · ${m.score ? `${m.score.us} – ${m.score.them}` : "suivre le match"}</a>`
        : m.date === today && k ? `<div class="nh-cd num" data-countdown="${k.getTime()}">${countdownTxt(k - Date.now())}</div>`
        : `<div class="nh-cd num">J-${Math.round((new Date(m.date + "T12:00:00") - new Date(today + "T12:00:00")) / 864e5)}</div>`}
      ${rdvLine(m)}${addrLine(m)}
      ${pronoBox(m)}
      <div class="row"><button class="btn small" data-act="ics" data-id="${m.id}">📅 Ajouter à mon agenda</button>${shareNextBtn(m)}${convIds(m).length ? `<a class="btn small" href="#compo-${m.id}">Voir la compo</a>` : ""}</div>
    </article>`; }).join("")}</div>`;
}
/* rafraîchit les comptes à rebours chaque seconde sans tout redessiner */
setInterval(() => { for (const el of document.querySelectorAll("[data-countdown]")) el.textContent = countdownTxt(+el.dataset.countdown - Date.now()); }, 1000);

/* ---- fichier calendrier (.ics) : s'ouvre dans l'agenda du téléphone ---- */
const icsEsc = s => String(s || "").replace(/\\/g, "\\\\").replace(/[,;]/g, m => "\\" + m).replace(/\n/g, "\\n");
const icsDate = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
function calEvent(m){
  const k = kickoff(m); if (!k) return null;
  const start = m.rdv ? kickoff({...m, time:m.rdv}) : k, end = new Date(k.getTime() + 90 * 60000);
  const title = `🤾 ${mTeamName(m)} – ${m.opponent || ""}`;
  const desc = [m.rdv ? `Rendez-vous à la salle ${hh(m.rdv)}, coup d'envoi ${hh(m.time || "")}` : `Coup d'envoi ${hh(m.time || "")}`, `Suivre le match : ${PUBLIC_URL}#direct`].join("\n");
  return {start, end, title, desc, where:m.address || m.place || ""};
}
/* le choix de l'agenda : Google (et la plupart des Android), Outlook perso ou pro, iPhone / Mac et autres via le fichier .ics */
const calLinks = m => { const e = calEvent(m); if (!e) return null; const q = o => Object.entries(o).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
  const ol = host => `https://${host}/calendar/0/action/compose?` + q({path:"/calendar/action/compose", rru:"addevent", subject:e.title, startdt:e.start.toISOString(), enddt:e.end.toISOString(), body:e.desc, location:e.where});
  return {google:"https://calendar.google.com/calendar/render?" + q({action:"TEMPLATE", text:e.title, dates:icsDate(e.start) + "/" + icsDate(e.end), ctz:"Europe/Paris", details:e.desc, location:e.where}),
    outlook:ol("outlook.live.com"), office:ol("outlook.office.com")}; };
function calSheetHtml(){
  const m = S.matches[S.ui.calSheet]; const L = m && calLinks(m); if (!L) return "";
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod|Macintosh/.test(ua) && !/Android/.test(ua), android = /Android/.test(ua);
  const it = (ic, label, sub, attrs) => `<a class="calopt" ${attrs}><span class="calic">${ic}</span><span><b>${label}</b><small>${sub}</small></span></a>`;
  const apple = it("🍎", ios ? "iPhone / Mac (Calendrier Apple)" : "Calendrier Apple (iPhone, Mac)", "ouvre le fichier du match dans ton agenda", `href="#" data-act="ics-file" data-id="${m.id}"`);
  const google = it("🗓️", "Google Agenda", android ? "le plus courant sur Android" : "dans ton navigateur ou l'appli", `href="${L.google}" target="_blank" rel="noopener" data-act="cal-done"`);
  const opts = [
    ios ? apple : google, ios ? google : apple,
    it("📧", "Outlook (hotmail, live, outlook.fr)", "compte Microsoft perso", `href="${L.outlook}" target="_blank" rel="noopener" data-act="cal-done"`),
    it("💼", "Outlook pro / Office 365", "agenda du boulot ou de l'école", `href="${L.office}" target="_blank" rel="noopener" data-act="cal-done"`),
    it("📎", "Autre agenda (Samsung, Thunderbird…)", "télécharge le fichier .ics à ouvrir", `href="#" data-act="ics-file" data-id="${m.id}"`)];
  return `<div class="scrim" data-act="close-sheet"><div class="sheet" role="dialog" aria-label="Ajouter le match à mon agenda" data-stop>
    <div class="sheet-h"><b>📅 Mon agenda</b></div>
    <p class="muted" style="margin:6px 0 12px">${esc(mTeamName(m))} – ${esc(m.opponent || "")}, ${esc(dispoDayFr(m))}. Tu utilises quel agenda ?</p>
    <div class="calopts">${opts.join("")}</div>
    <button class="btn" style="width:100%;margin-top:12px" data-act="close-sheet">Annuler</button></div></div>`;
}
const dispoDayFr = m => m.date ? new Date(m.date + "T12:00").toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long"}) : "";
function downloadIcs(m){
  const e = calEvent(m); if (!e) return;
  const {start, end, title, desc} = e;
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HBCL//Matchs//FR", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${m.id}@hbclille.github.io`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART;TZID=Europe/Paris:${icsDate(start)}`, `DTEND;TZID=Europe/Paris:${icsDate(end)}`,
    `SUMMARY:${icsEsc(title)}`, `LOCATION:${icsEsc(m.address || m.place || "")}`, `DESCRIPTION:${icsEsc(desc)}`,
    "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(title)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], {type:"text/calendar;charset=utf-8"}));
  a.download = `HBCL-${m.date}-${normTxt(m.opponent || "match")}.ics`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("📅 Fichier agenda téléchargé : ouvre-le pour ajouter le match");
}
const icsBtn = m => feat("prochain") && m.date && !isPlayed(m) ? `<button class="btn small" data-act="ics" data-id="${m.id}" title="Ajouter à mon agenda">📅</button>` : "";
