'use strict';
/* Bedienung (v22): Wischgesten, Rückgängig, direkte Aktionen, Tipps beim ersten Besuch – damit sich alles von selbst erklärt. */

// ====================================================================== Meldung mit „Rückgängig“
let RUECK = null;                                           // was „Rückgängig“ tun würde
function toastAktion(text, knopf, fn) {
  const el = $('#toast'); RUECK = fn;
  el.innerHTML = `<span>${esc(text)}</span><button class="toast-knopf" data-a="rueckgaengig">${esc(knopf)}</button>`;
  el.hidden = false; clearTimeout(toast.z); toast.z = setTimeout(() => { el.hidden = true; RUECK = null; }, 5000);
}
AKT.rueckgaengig = async () => { const f = RUECK; RUECK = null; $('#toast').hidden = true; if (f) { await f(); toast('Rückgängig gemacht'); } };

// ====================================================================== Tipps beim ersten Besuch (einmal, wegtippbar)
function tipp(schluessel, text) {
  if (!S.tipps || S.tipps[schluessel]) return '';
  return `<div class="tipp-karte"><span class="tipp-i">💡</span><div>${text}</div><button data-a="tipp_weg|${schluessel}" aria-label="Tipp schließen">✕</button></div>`;
}
AKT.tipp_weg = async k => { S.tipps[k] = 1; try { await DB.set('tipps', S.tipps); } catch (e) { /* ok */ } const el = document.querySelector(`[data-a="tipp_weg|${k}"]`); if (el) el.closest('.tipp-karte').remove(); };

// ====================================================================== Reiter nochmal antippen = nach oben
const _tab = AKT.tab;
AKT.tab = t => { if (S.tab === t && scrollY > 40) return scrollTo({top: 0, behavior: 'smooth'}); _tab(t); };

// ====================================================================== Detail-Fenster nach unten wegwischen
(function sheetWischen() {
  const sh = $('#sheet'); if (!sh) return;
  let y0 = null, dy = 0;
  sh.addEventListener('touchstart', e => {
    const inhalt = $('#sheet-inhalt');
    if (!e.target.closest('header') && inhalt.scrollTop > 0) return;           // nur oben am Anfang ziehen
    if (e.target.closest('input, select, textarea, canvas, .konten-reihe, .monat-chips, .filter')) return;
    y0 = e.touches[0].clientY; dy = 0; sh.style.transition = 'none';
  }, {passive: true});
  sh.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    if (dy > 4) sh.style.transform = `translateY(${dy}px)`;
  }, {passive: true});
  sh.addEventListener('touchend', () => {
    if (y0 == null) return;
    y0 = null; sh.style.transition = 'transform .22s ease';
    if (dy > 110) { sh.style.transform = 'translateY(100%)'; setTimeout(() => { sheetZu(); sh.style.transform = ''; sh.style.transition = ''; }, 200); }
    else sh.style.transform = '';
  });
})();

// ====================================================================== Links/rechts wischen = Monat wechseln (Privat, Mieten)
(function monatWischen() {
  let x0 = null, y0 = null;
  const app = $('#app');
  app.addEventListener('touchstart', e => {
    if (!D || !['privat', 'vermietung'].includes(S.tab) || (S.tab === 'vermietung' && S.vtab !== 'mieten')) return (x0 = null);
    if (e.target.closest('.konten-reihe, .monat-chips, .filter, .werkzeuge, input, select')) return (x0 = null);   // eigene Wischleisten
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, {passive: true});
  app.addEventListener('touchend', e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 45) return;
    const schritt = dx < 0 ? 1 : -1;                            // nach links wischen = nächster Monat
    if (S.tab === 'privat') {
      const ml = monateListe(), i = ml.indexOf(S.pm) + schritt; if (i < 0 || i >= ml.length) return;
      S.pm = ml[i];
    } else {
      const ms = Object.keys((D.vermietung.mieteingang || {}).monate || {}).sort(), i = ms.indexOf(S.mm) + schritt;
      if (i < 0 || i >= ms.length) return; S.mm = ms[i];
    }
    app.classList.remove('wisch-l', 'wisch-r'); void app.offsetWidth;
    render(); app.classList.add(schritt > 0 ? 'wisch-l' : 'wisch-r');
  }, {passive: true});
})();

// ====================================================================== To-dos direkt abhaken (mit Rückgängig)
AKT.todo_haken = async id => {
  const t = (D.todos || []).find(x => x.id === +id); if (!t) return;
  const eintrag = {id: neueId(), art: 'todo_erledigt', erstellt: new Date().toISOString(), datum: lokalDatum(), titel: t.titel, todo_id: t.id};
  const zeileEl = document.querySelector(`[data-todo="${t.id}"]`);
  if (zeileEl) zeileEl.classList.add('abgehakt');
  ERF.push(eintrag); await erfSpeichern();
  setTimeout(() => { if (!$('#sheet').hidden) { const s = stack[stack.length - 1]; if (s && s.titel === 'To-dos') { stack.pop(); sheetTodos(); } } render(); }, 350);
  toastAktion('Abgehakt ✓', 'Rückgängig', async () => { ERF = ERF.filter(e => e.id !== eintrag.id); await erfSpeichern(); render(); });
};

// ====================================================================== Ausgaben einer Gruppe (Legende im Kreisdiagramm antippen)
AKT.s_gruppe = (m, g) => {
  const kat = nachKategorie(m, 'a').filter(k => k.g === g), sum = kat.reduce((s, k) => s + k.v, 0);
  sheet(g, `<div class="gross">${eur(sum)}</div><div class="unterz">${mLang(m)} · ${kat.length} Kategorie${kat.length !== 1 ? 'n' : ''} · antippen = Buchungen</div>` +
    `<div class="karte">${hbalken(kat.map((k, j) => ({l: k.k, v: k.v, c: farbeGruppe(g, j), akt: `s_kat|${m}|a|${k.k}`})))}</div>`);
};
