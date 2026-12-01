'use strict';
/* Neue Funktionen (v21): Kurzansicht „Heute“, Kategorie am Handy ändern, Monatsrückblick, Face ID, Benachrichtigungen.
   Alles läuft lokal auf dem Handy; was der PC übernehmen soll (Kategorie, Benachrichtigungs-Anmeldung), geht wie
   Belege über „An PC senden“. */

// ====================================================================== Einstellungen laden (beim Start)
async function neuLaden() {
  try { S.startHeute = !!(await DB.get('start_heute')); } catch (e) { S.startHeute = false; }
  try { S.faceid = (await DB.get('faceid')) || null; } catch (e) { S.faceid = null; }
  try { S.rbGesehen = (await DB.get('rb_gesehen')) || ''; } catch (e) { S.rbGesehen = ''; }
  try { S.pushAbo = (await DB.get('push_abo')) || null; } catch (e) { S.pushAbo = null; }
  try { S.tipps = (await DB.get('tipps')) || {}; } catch (e) { S.tipps = {}; }
}

// ====================================================================== 1) Kurzansicht „Heute“ (wie ein Widget)
function heuteHtml() {
  const d = new Date(D.heute), ks = kontenKarten(['privat']), konto = ks.filter(k => !k.karte && k.betrag != null).reduce((s, k) => s + k.betrag, 0);
  const karte = ks.find(k => k.karte), ME = D.vermietung.mieteingang, karten = ME && ME.monate[D.monat] ? ME.monate[D.monat] : [];
  const bezahlt = karten.filter(k => ['bezahlt', 'mehr'].includes(k.status)).length, offen = karten.filter(k => ['offen', 'teilweise'].includes(k.status));
  const termin = (D.termine || []).find(t => t.datum >= D.heute), neu = D.buchungen[0] && D.buchungen[0].length > 12 ? neueBuchungen().length : 0;
  const zeilen = [
    ['Auf deinen Konten', sens(eur(konto)), karte ? `Kreditkarte: ${sens(eur(karte.betrag))} ${karte.karte_info && karte.karte_info.offen != null ? 'offen' : 'neu'}` : ''],
    [`Mieten ${MONL[d.getMonth()]}`, `${bezahlt} von ${karten.length}`, offen.length ? `<span class="neg">${offen.map(k => esc(k.mieter.split(' ')[0])).join(', ')} offen</span>` : '<span class="pos">alles da</span>'],
    ['Als Nächstes', termin ? dKurz(termin.datum) : '–', termin ? esc(termin.titel) : 'nichts geplant'],
    ['Neue Buchungen', String(neu), neu ? 'seit deinem letzten Besuch' : 'nichts Neues'],
  ];
  return `<div class="heute"><div class="heute-kopf"><div class="eyebrow">${['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][d.getDay()]}, ${d.getDate()}. ${MONL[d.getMonth()]}</div>` +
    `<h1>Heute</h1></div>` + zeilen.map(([t, w, u]) => `<div class="heute-zeile"><div class="t">${t}</div><div class="w">${w}</div><div class="u">${u}</div></div>`).join('') +
    `<button class="knopf" data-a="heute_zu">Zur App</button>` +
    `<button class="mehr-knopf" data-a="start_heute">${S.startHeute ? 'Nicht mehr beim Öffnen zeigen' : 'Immer beim Öffnen zeigen'}</button></div>`;
}
function zeigeHeute() { $('#tabs').hidden = true; $('#fab').hidden = true; $('#app').innerHTML = heuteHtml(); scrollTo(0, 0); }

// ====================================================================== 2) Kategorie am Handy ändern (PC übernimmt)
function katAenderung(id) { return (typeof ERF !== 'undefined' ? ERF : []).find(e => e.art === 'kategorie' && e.buchung_id === +id && !e.gesendet); }
function sheetKategorie(id) {
  const b = D.buchungen.find(x => x[0] === +id); if (!b) return;
  const vorher = katAenderung(id), bereich = vorher ? vorher.bereich : (b[6] === 'V' ? 'wohnung' : 'privat');
  S.katForm = {id: +id, bereich};
  const optionen = l => (l || []).map(k => `<option${k === (vorher ? vorher.kategorie : b[7]) ? ' selected' : ''}>${esc(k)}</option>`).join('');
  sheet('Kategorie ändern', `<div class="unterz">${esc(b[3] || '–')} · ${eur(b[2], true)} · ${dDe(b[1])}</div>` +
    `<div class="seg" id="kat_bereich">${[['privat', 'Privat'], ['wohnung', 'Wohnung / Vermietung']].map(([k, l]) =>
      `<button class="${bereich === k ? 'an' : ''}" data-a="kat_bereich|${k}">${l}</button>`).join('')}</div>` +
    `<select class="feld" id="kat_wahl">${optionen(bereich === 'wohnung' ? D.listen.wohnung_kat : D.listen.privat_kat)}</select>` +
    `<button class="knopf" data-a="kat_speichern">Speichern</button>` +
    `<div class="klein">Wird hier sofort angezeigt und beim nächsten <b>„An PC senden“</b> (Mehr) am PC übernommen.</div>`);
}

// ====================================================================== 3) Monatsrückblick (zum Durchwischen)
function rbMonat() { const ml = monateListe().filter(m => m < D.monat); return ml[ml.length - 1]; }
function rueckblickBanner() {
  const m = rbMonat(); if (!m || +D.heute.slice(8, 10) > 12 || S.rbGesehen === m) return '';
  return `<button class="rb-banner" data-a="rueckblick"><span class="rb-icon">✨</span><span><b>Dein ${MONL[+m.slice(5, 7) - 1]}-Rückblick</b>` +
    `<small>Einnahmen, Ausgaben, Highlights – zum Durchwischen</small></span><span class="ein-pfeil">›</span></button>`;
}
function rueckblickKarten(m) {
  const z = privMonat(m), ml = monateListe(), vm = ml[ml.indexOf(m) - 1], zv = vm ? privMonat(vm) : null, typ = P().typisch;
  const gr = nachGruppe(m, 'a').slice(0, 4), gsum = gr.reduce((s, g) => s + g.v, 0) || 1;
  const gross = D.buchungen.filter(b => b[6] === 'P' && b[1].slice(0, 7) === m && b[2] < 0 && b[8] !== 'neutral').sort((a, b) => a[2] - b[2])[0];
  const ME = D.vermietung.mieteingang, mk = ME && ME.monate[m] ? ME.monate[m] : [];
  const mi = mk.reduce((s, k) => s + k.ist, 0), ms = mk.reduce((s, k) => s + k.soll, 0);
  const diff = (a, b) => b == null ? '' : `<div class="rb-diff ${a - b >= 0 ? 'pos' : 'neg'}">${a - b >= 0 ? '▲' : '▼'} ${eur(Math.abs(a - b))} ggü. ${MON[+vm.slice(5, 7) - 1]}</div>`;
  const k = [];
  k.push(`<div class="rb-gross">${MONL[+m.slice(5, 7) - 1]}<br>${m.slice(0, 4)}</div><div class="rb-text">Dein Monat in ${mk.length ? 6 : 5} Karten. Wische nach links →</div>`);
  k.push(`<div class="rb-titel">Übrig geblieben</div><div class="rb-zahl ${ton(z.saldo)}">${eur(z.saldo)}</div>` + diff(z.saldo, zv && zv.saldo) +
    `<div class="rb-zeilen"><div><span>Rein</span><b class="pos">${eur(z.einnahmen)}</b></div><div><span>Raus</span><b class="neg">${eur(z.ausgaben)}</b></div></div>`);
  k.push(`<div class="rb-titel">Wofür das Geld ging</div>` + gr.map(g => `<div class="rb-balken"><div class="z"><span>${esc(g.l)}</span><b>${eur(g.v)}</b></div>` +
    `<div class="bahn"><i style="width:${Math.round(g.v / gsum * 100)}%;background:${g.c}"></i></div></div>`).join(''));
  if (gross) k.push(`<div class="rb-titel">Größte Ausgabe</div><div class="rb-zahl">${eur(-gross[2])}</div><div class="rb-text"><b>${esc(gross[3] || '–')}</b><br>${dDe(gross[1])} · ${esc(gross[7])}</div>`);
  k.push(`<div class="rb-titel">Sparquote</div><div class="rb-zahl">${z.sparquote == null ? '–' : pct(z.sparquote, 0)}</div>` +
    `<div class="rb-text">Typisch bleiben dir ${eur(typ.saldo)} im Monat.${z.saldo > typ.saldo ? ' Diesmal mehr – stark! 💪' : ' Diesmal etwas weniger.'}</div>`);
  if (mk.length) k.push(`<div class="rb-titel">Vermietung</div><div class="rb-zahl">${eur(mi)}</div><div class="rb-text">Mieten eingegangen von ${eur(ms)} Soll` +
    ` · ${mk.filter(x => ['bezahlt', 'mehr'].includes(x.status)).length} von ${mk.length} vollständig</div>`);
  return k;
}
function zeigeRueckblick(m) {
  m = m || rbMonat(); if (!m || !privMonat(m)) return toast('Für diesen Monat gibt es noch keine Zahlen');
  const k = rueckblickKarten(m);
  const el = document.createElement('div'); el.id = 'story';
  el.innerHTML = `<div class="story-punkte">${k.map((_, i) => `<i class="${i ? '' : 'an'}"></i>`).join('')}</div>` +
    `<button class="story-zu" data-a="rueckblick_zu" aria-label="Schließen">✕</button>` +
    `<div class="story-band">${k.map(x => `<section class="story-karte">${x}</section>`).join('')}</div>`;
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  const band = el.querySelector('.story-band');
  band.addEventListener('scroll', () => {
    const i = Math.round(band.scrollLeft / band.clientWidth);
    el.querySelectorAll('.story-punkte i').forEach((p, j) => p.classList.toggle('an', j <= i));
  }, {passive: true});
  S.rbOffen = m;
}

// ====================================================================== 4) Face ID / Touch ID zum Entsperren
const faceidMoeglich = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
const zufall = n => crypto.getRandomValues(new Uint8Array(n));
function zeigeSperre(fehler = '') {
  S.gesperrtUI = true; $('#tabs').hidden = true; $('#fab').hidden = true;
  $('#app').innerHTML = `<div class="willkommen"><img class="logo" src="icons/icon-192.png" alt=""><h1>Gesperrt</h1>` +
    `<p>Mit Face ID entsperren.</p><button class="knopf" data-a="faceid_entsperren">Entsperren</button>` +
    `<details class="erkl" style="text-align:left"><summary>Stattdessen mit Passwort</summary><div>` +
    `<form id="sperr_pw"><input class="feld" id="sperr_pw_feld" type="password" placeholder="Handy-Passwort" autocomplete="current-password">` +
    `<button class="knopf" type="submit">Mit Passwort entsperren</button></form></div></details>` +
    `<div class="hinweis-fehler">${esc(fehler)}</div></div>`;
  const f = $('#sperr_pw'); if (f) f.onsubmit = async ev => {
    ev.preventDefault();
    try {
      const datei = S.datei || (S.gesp && S.gesp.datei);
      await entschluesselnMit(datei, await schluesselAus(datei, $('#sperr_pw_feld').value));
      entsperrt();
    } catch (e) { zeigeSperre('Passwort falsch.'); }
  };
}
function entsperrt() { S.gesperrtUI = false; S.versteckt = null; zeigeApp(); }
async function faceidPruefen() {
  const r = await navigator.credentials.get({publicKey: {challenge: zufall(32), rpId: location.hostname, userVerification: 'required',
    timeout: 60000, allowCredentials: [{type: 'public-key', id: b64(S.faceid)}]}});
  return !!r;
}
// App kommt nach mehr als einer Minute im Hintergrund zurück -> wieder sperren
document.addEventListener('visibilitychange', () => {
  if (!S.faceid || !D) return;
  if (document.visibilityState === 'hidden') S.versteckt = Date.now();
  else if (S.versteckt && Date.now() - S.versteckt > 60000 && !S.gesperrtUI) zeigeSperre();
});

// ====================================================================== 5) Benachrichtigungen (Web Push vom PC)
const pushMoeglich = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const alsHomeApp = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
function b64urlBytes(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return b64(s); }

// ====================================================================== Einstellungs-Zeilen für „Mehr“
function neuEinstellungen() {
  const zeilen = [einstellung({titel: 'Kurzansicht beim Öffnen', unter: '„Heute“: Konten, Mieten, nächster Termin – wie ein Widget', akt: 'start_heute', schalter: !!S.startHeute})];
  if (faceidMoeglich()) zeilen.push(einstellung({titel: 'Mit Face ID sperren', unter: 'App sperrt sich nach 1 Minute im Hintergrund', akt: 'faceid', schalter: !!S.faceid}));
  const pe = (typeof ERF !== 'undefined' ? ERF : []).find(e => e.art === 'push_abo' && !e.gesendet);
  zeilen.push(einstellung({titel: 'Benachrichtigungen', akt: 'push', schalter: !!S.pushAbo,
    unter: !S.pushAbo ? 'Mieteingang & fehlende Miete aufs Handy' : pe ? '<span class="neg">noch ein Schritt: unten „An PC senden“</span>' : 'an – Mieteingang & fehlende Miete'}));
  return zeilen;
}

// ====================================================================== Aktionen
Object.assign(AKT, {
  heute: zeigeHeute,
  heute_zu: () => zeigeApp(),
  start_heute: async () => {
    S.startHeute = !S.startHeute; try { await DB.set('start_heute', S.startHeute); } catch (e) { /* ok */ }
    toast(S.startHeute ? 'Die App startet jetzt mit „Heute“' : 'Kurzansicht beim Start aus');
    if ($('.heute')) zeigeHeute(); else render();
  },
  kat_aendern: id => sheetKategorie(id),
  kat_bereich: k => {
    S.katForm.bereich = k;
    document.querySelectorAll('#kat_bereich button').forEach(b => b.classList.toggle('an', b.dataset.a === `kat_bereich|${k}`));
    $('#kat_wahl').innerHTML = ((k === 'wohnung' ? D.listen.wohnung_kat : D.listen.privat_kat) || []).map(x => `<option>${esc(x)}</option>`).join('');
  },
  kat_speichern: async () => {
    const b = D.buchungen.find(x => x[0] === S.katForm.id); if (!b) return;
    const kategorie = $('#kat_wahl').value, bereich = S.katForm.bereich;
    ERF = ERF.filter(e => !(e.art === 'kategorie' && e.buchung_id === b[0] && !e.gesendet));
    ERF.push({id: neueId(), art: 'kategorie', erstellt: new Date().toISOString(), datum: b[1], buchung_id: b[0], betrag: b[2],
      text: b[3] || '', bereich, kategorie});
    await erfSpeichern();
    const alt = [b[7], b[6]], id = ERF[ERF.length - 1].id;
    b[7] = kategorie; b[6] = bereich === 'wohnung' ? 'V' : 'P';                // hier sofort sichtbar
    sheetZu(); render();
    toastAktion(`Jetzt „${kategorie}“ – geht mit „An PC senden“ an den PC`, 'Rückgängig', async () => {
      ERF = ERF.filter(e => e.id !== id); await erfSpeichern(); [b[7], b[6]] = alt; render(); });
  },
  rueckblick: () => zeigeRueckblick(),
  rueckblick_zu: async () => {
    const el = $('#story'); if (el) el.remove(); document.body.style.overflow = '';
    if (S.rbOffen) { S.rbGesehen = S.rbOffen; try { await DB.set('rb_gesehen', S.rbOffen); } catch (e) { /* ok */ } }
    render();
  },
  faceid: async () => {
    if (S.faceid) {
      try { if (!await faceidPruefen()) return; } catch (e) { return toast('Face ID abgebrochen'); }
      S.faceid = null; await DB.del('faceid'); toast('Face ID aus'); return render();
    }
    if (S.gesp && S.gesp.modus === 'gesperrt') return toast('Erst „Passwort beim Öffnen“ ausschalten');
    try {
      const c = await navigator.credentials.create({publicKey: {challenge: zufall(32), rp: {name: 'Finanzen', id: location.hostname},
        user: {id: zufall(16), name: 'finanzen', displayName: 'Finanzen'}, pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}],
        authenticatorSelection: {authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged'}, timeout: 60000}});
      S.faceid = b64enc(c.rawId); await DB.set('faceid', S.faceid);
      toast('Face ID an – die App sperrt sich nach 1 Minute im Hintergrund'); render();
    } catch (e) { toast('Face ID konnte nicht eingerichtet werden' + (e && e.name === 'NotAllowedError' ? ' (abgebrochen)' : '')); }
  },
  faceid_entsperren: async () => {
    try { if (await faceidPruefen()) entsperrt(); } catch (e) { zeigeSperre('Nicht erkannt – nochmal versuchen oder Passwort nehmen.'); }
  },
  push: async () => {
    if (S.pushAbo) {
      if (!confirm('Benachrichtigungen auf diesem Handy ausschalten?')) return;
      try { const r = await navigator.serviceWorker.ready, s = await r.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) { /* ok */ }
      S.pushAbo = null; await DB.del('push_abo'); toast('Benachrichtigungen aus'); return render();
    }
    if (!pushMoeglich()) return toast('Dieses Gerät kann keine Benachrichtigungen (iOS ab 16.4)');
    if (/iPhone|iPad/.test(navigator.userAgent) && !alsHomeApp()) return toast('Geht nur in der App vom Home-Bildschirm');
    if (!D.push_vapid) return toast('Erst neue Daten vom PC holen (Dashboard neu starten)');
    if (await Notification.requestPermission() !== 'granted') return toast('Benachrichtigungen wurden nicht erlaubt (iPhone-Einstellungen)');
    try {
      const r = await navigator.serviceWorker.ready;
      const s = await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64urlBytes(D.push_vapid)});
      const abo = s.toJSON();
      ERF.push({id: neueId(), art: 'push_abo', erstellt: new Date().toISOString(), datum: lokalDatum(), titel: 'Benachrichtigungen einschalten', abo});
      await erfSpeichern();
      S.pushAbo = {seit: new Date().toISOString()}; await DB.set('push_abo', S.pushAbo);
      render(); toast('Fast fertig: jetzt unter Mehr „An PC senden“');
    } catch (e) { toast('Anmeldung fehlgeschlagen: ' + (e.message || e)); }
  },
});
