/* HBCL · Boîte à idées */
"use strict";
/* ---- boîte à idées (bouton flottant sur toutes les pages) ---- */
function renderIdea(){
  const B = document.getElementById("ideabox"); if (!B) return;
  const st = S.ui.idea; if (!st){ B.innerHTML = ""; return; }
  const u = AUTH.user, me = u ? (S.players[AUTH.pid] || {}).name || "" : "";
  const tabs = on => `<div class="ideatabs" role="tablist"><button type="button" role="tab" aria-selected="${on === "open"}" data-act="idea-open">💡 Une idée</button><button type="button" role="tab" aria-selected="${on === "news"}" data-act="idea-news">🚀 Quoi de neuf ?</button></div>`;
  if (st === "news"){ B.innerHTML = `<div class="ideamodal" role="dialog" aria-label="Quoi de neuf"><div class="ideacard">
      <div class="row"><h3 style="margin:0">🚀 Quoi de neuf ?</h3><button type="button" class="btn small sp" data-act="idea-close" aria-label="Fermer">✕</button></div>
      ${tabs("news")}${newsView()}
      <div class="row"><button type="button" class="btn" data-act="idea-open">💡 Proposer une idée</button><button type="button" class="btn" data-act="idea-close">Fermer</button></div></div></div>`; return; }
  B.innerHTML = st === "sent" ? `<div class="ideamodal" role="dialog" aria-label="Boîte à idées"><div class="ideacard"><h3 style="margin:0">Merci ! 🙌</h3><p>Ton idée est bien partie. Jules et les admins la liront.</p><div class="row"><button class="btn primary" data-act="idea-close">Fermer</button></div></div></div>`
  : `<div class="ideamodal" role="dialog" aria-label="Boîte à idées"><form class="ideacard" id="ideaform">
      <div class="row"><h3 style="margin:0">💡 Boîte à idées</h3><button type="button" class="btn small sp" data-act="idea-close" aria-label="Fermer">✕</button></div>
      ${typeof newsView === "function" ? tabs("open") : ""}
      <p class="muted" style="margin:0;font-size:14px">Une idée de nouveauté, un truc qui ne marche pas, une remarque sur le site ou le stream ? Dis-nous tout.</p>
      <label class="f">Ton idée<textarea id="idea-text" rows="6" maxlength="2000" required placeholder="ex. Ce serait bien d'avoir les stats par adversaire…" style="font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--surface)"></textarea></label>
      <div class="fgrid"><label class="f">Ton prénom (facultatif)<input id="idea-name" maxlength="80" value="${esc(me)}"></label>
      <label class="f">Ton e-mail pour te répondre (facultatif)<input id="idea-email" type="email" maxlength="120" value="${esc(u ? u.email : "")}"></label></div>
      <p class="muted" style="margin:0;font-size:12px">Lu uniquement par les admins, gardé 2 ans maximum. <a href="#legal" data-act="legal-go" data-sec="privacy">Données personnelles</a></p>
      <div class="row"><button class="btn primary" type="submit">Envoyer</button><button type="button" class="btn" data-act="idea-close">Annuler</button></div>
    </form></div>`;
  if (st === "open") setTimeout(() => { const t = document.getElementById("idea-text"); if (t && !t.value) t.focus(); }, 30);
}
async function sendIdea(){
  const text = $("#idea-text").value.trim(); if (text.length < 3){ toast("Écris ton idée en quelques mots"); return; }
  const d = {text:text.slice(0, 2000), name:$("#idea-name").value.trim().slice(0, 80), email:$("#idea-email").value.trim().slice(0, 120), at:Date.now(), page:(S.route.view || "accueil").slice(0, 40), status:"new"};
  let saved = false;
  try { if (Store.fb){ const {fs, db} = Store.fb; await fs.addDoc(fs.collection(db, "ideas"), d); saved = true; } } catch(e){}
  let mailed = false;
  if (saved){ S.ui.idea = "sent"; renderIdea(); }
  try { const r = await fetch(NOTIFY_URL, {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"}, body:JSON.stringify({
    _subject:"💡 Boîte à idées HBCL Stats" + (d.name ? " – " + d.name : ""), _template:"table", ...(d.email ? {_replyto:d.email} : {}), Idee:d.text, De:d.name || "Anonyme", Email:d.email || "–", Page:d.page})}); mailed = r.ok; } catch(e){}
  if (saved) return;
  if (!mailed){ toast("Envoi impossible pour le moment, réessaie plus tard"); return; }
  S.ui.idea = "sent"; renderIdea();
}
function toastHtml(){ return toastState ? `<div class="toast" role="status"><span>${toastState.msg}</span>${toastState.undo ? '<button data-act="undo">Annuler</button>' : ""}</div>` : ""; }
function toast(msg, undo){ toastState = {msg, undo}; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastState = null; renderLayer(); }, undo ? 5000 : 3500); renderLayer(); }
