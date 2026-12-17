'use strict';
/* Zwei Cockpits wie am PC (Privat und Vermietung getrennt) und „Miete anpassen“: Monat erlassen oder Betrag ändern.
   Die Zahlen rechnet der PC (D.cockpits). Eine Anpassung geht wie alles Erfasste über „An PC senden“ zurück. */

const ck = () => (S.ck === 'privat' ? 'privat' : 'wohnung');
const ckDaten = () => (D.cockpits || {})[ck()] || {};

function ckLinie(p) {
  const v = p.verlauf; if (!v || v.length < 2) return '';
  const W = 340, H = 130, L = 4, R = 4, O = 10, U = 20;
  const ys = v.map(x => x[1]), min = Math.min(0, ...ys), max = Math.max(1, ...ys), spanne = max - min || 1;
  const x = i => L + i * (W - L - R) / (v.length - 1), y = w => O + (max - w) * (H - O - U) / spanne;
  let pfad = `M${x(0).toFixed(1)},${y(ys[0]).toFixed(1)}`;
  for (let i = 1; i < v.length; i++) pfad += ck() === 'wohnung' ? `H${x(i).toFixed(1)}V${y(ys[i]).toFixed(1)}` : `L${x(i).toFixed(1)},${y(ys[i]).toFixed(1)}`;
  const striche = [0, 20, 40, v.length - 1].filter((i, j, a) => i < v.length && a.indexOf(i) === j);
  return `<svg class="ck-svg sens-flaeche" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf der nächsten 60 Tage">` +
    `<path d="${pfad}L${x(v.length - 1).toFixed(1)},${y(0).toFixed(1)}L${x(0).toFixed(1)},${y(0).toFixed(1)}Z" fill="var(--blau)" opacity=".10"/>` +
    `<line x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--rot)" opacity=".45"/>` +
    `<path d="${pfad}" fill="none" stroke="var(--blau)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>` +
    striche.map(i => `<text x="${x(i).toFixed(1)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === v.length - 1 ? 'end' : 'middle'}">${i === 0 ? 'heute' : dKurz(v[i][0])}</text>`).join('') +
    `</svg>`;
}

function ckPrognose(c) {
  const p = c.prognose; if (!p || !p.verlauf || !p.verlauf.length) return `<div class="leer">Noch keine Vorschau möglich.</div>`;
  const v = p.verlauf, tief = v.reduce((a, b) => (b[1] < a[1] ? b : a), v[0]);
  let h;
  if (ck() === 'privat') {
    const ziel = tief[0] > v[0][0] ? tief : v[Math.min(10, v.length - 1)];
    h = `<div class="ck-leise">Am ${dKurz(ziel[0])} bist du voraussichtlich bei</div>` +
      `<div class="ck-gross${ziel[1] < 0 ? ' neg' : ''}">${sens(eur(ziel[1]))}</div>` +
      `<div class="ck-leise">${tief[0] > v[0][0] ? 'Das ist der tiefste Punkt der nächsten 60 Tage.' : 'Tiefer als heute wird es in den nächsten 60 Tagen voraussichtlich nicht.'}</div>`;
  } else {
    const ende = v[v.length - 1][1];
    h = `<div class="ck-leise">In den nächsten 60 Tagen bleiben von der Wohnung voraussichtlich</div>` +
      `<div class="ck-gross${ende < 0 ? ' neg' : ''}">${sens(vz(ende))}</div>` +
      (tief[1] < -100 ? `<div class="ck-leise">Zwischendurch musst du bis zu <b>${eur(-tief[1])}</b> vorstrecken (am ${dKurz(tief[0])}), weil Abbuchungen vor den nächsten Mieten kommen.</div>` : '');
  }
  h += ckLinie(p);
  if (p.wohnung) h += `<div class="ck-hinweis">Ohne die Wohnung gerechnet. In den nächsten 30 Tagen gehen von deinen privaten Konten zusätzlich etwa <b>${eur(p.wohnung.summe)}</b> für sie ab (${esc(p.wohnung.namen.join(', '))}).</div>`;
  if (p.posten.length) h += `<button class="mehr-knopf" data-a="ck_posten">Was kommt rein und raus?</button>`;
  return h;
}

function ckKalender(c) {
  const k = c.kalender; if (!k || !Object.keys(k).length) return `<div class="leer">Noch kein Kalender möglich.</div>`;
  const ms = Object.keys(k).sort();
  if (!ms.includes(S.ckKal)) S.ckKal = ms.includes(D.monat) ? D.monat : ms[0];
  const m = S.ckKal, liste_ = k[m], jahr = +m.slice(0, 4), mon = +m.slice(5, 7);
  const leer = (new Date(jahr, mon - 1, 1).getDay() + 6) % 7, tage = new Date(jahr, mon, 0).getDate();
  let zellen = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<div class="wt">${t}</div>`).join('') + '<div class="ck-tag leer"></div>'.repeat(leer);
  for (let t = 1; t <= tage; t++) {
    const iso = `${m}-${String(t).padStart(2, '0')}`, hier = liste_.filter(e => e[0] === iso);
    const arten = [...new Set(hier.map(e => (e[2] > 0 ? 'rein' : 'raus') + (e[3] ? '' : ' offen')))];
    zellen += `<${hier.length ? 'button' : 'div'} class="ck-tag${hier.length ? ' voll' : ''}${iso === D.heute ? ' heute' : ''}"${hier.length ? ` data-a="ck_tag|${iso}"` : ''}>${t}` +
      `<span>${arten.map(a => `<i class="${a}"></i>`).join('')}</span></${hier.length ? 'button' : 'div'}>`;
  }
  const summe = f => liste_.filter(e => !e[3] && f(e[2])).reduce((s, e) => s + Math.abs(e[2]), 0);
  return `<div class="ck-chips">${ms.map(x => `<button class="${x === m ? 'an' : ''}" data-a="ck_kal|${x}">${MONL[+x.slice(5, 7) - 1]}</button>`).join('')}</div>` +
    `<div class="ck-kal">${zellen}</div>` +
    `<div class="ck-kal-fuss"><span>● gebucht &nbsp; ○ erwartet</span><span>noch rein <b>${eur(summe(x => x > 0))}</b> · raus <b>${eur(summe(x => x < 0))}</b></span></div>`;
}

function ckFluss(c) {
  const f = c.fluss; if (!f || !Object.keys(f).length) return `<div class="leer">Noch kein Geldfluss vorhanden.</div>`;
  const ms = Object.keys(f).sort(), voll = ms.filter(x => x < D.monat);
  if (!ms.includes(S.ckFluss)) S.ckFluss = voll.length ? voll[voll.length - 1] : ms[ms.length - 1];
  const x = f[S.ckFluss], rein = x.woher.reduce((s, e) => s + e[1], 0), raus = x.wohin.reduce((s, e) => s + e[1], 0), rest = rein - raus;
  const max = Math.max(1, ...x.woher.map(e => e[1]), ...x.wohin.map(e => e[1]));
  const balken = (zs, farbe) => hbalken(zs.map(([n, w]) => ({l: n, v: w, text: eur(w), c: farbe})), {max});
  return `<div class="ck-chips">${ms.map(m => `<button class="${m === S.ckFluss ? 'an' : ''}" data-a="ck_fluss|${m}">${mKurz(m)}</button>`).join('')}</div>` +
    `<div class="ck-titel" style="margin-top:0">Rein · ${eur(rein)}</div>` + (x.woher.length ? balken(x.woher, 'var(--gruen)') : '<div class="ck-leise">nichts</div>') +
    `<div class="ck-titel">Raus · ${eur(raus)}</div>` + (x.wohin.length ? balken(x.wohin, ck() === 'privat' ? 'var(--rot)' : 'var(--lila)') : '<div class="ck-leise">nichts</div>') +
    `<div class="ck-ende"><span>${rest >= 0 ? 'Bleibt übrig' : ck() === 'privat' ? 'Aus Rücklagen' : 'Von dir dazu'}</span><b class="${ton(rest)}">${eur(Math.abs(rest))}</b></div>`;
}

function ckGeld() {
  const t = [['tage', '60 Tage'], ['kalender', 'Kalender'], ['fluss', 'Geldfluss']];
  if (!t.some(([k]) => k === S.ckTab)) S.ckTab = 'tage';
  const c = ckDaten();
  return `<h3>${ck() === 'privat' ? 'Kontostand und Zahlungen' : 'Geld der Wohnung'}</h3><div class="karte ck-karte">` +
    `<div class="seg">${t.map(([k, l]) => `<button class="${S.ckTab === k ? 'an' : ''}" data-a="ck_tab|${k}">${l}</button>`).join('')}</div>` +
    {tage: ckPrognose, kalender: ckKalender, fluss: ckFluss}[S.ckTab](c) + `</div>`;
}

function ckErledigen(wl) {
  const vomPc = ckDaten().aufgaben;
  if (vomPc) {
    const farbe = {jetzt: 'var(--rot)', monat: 'var(--orange)', spaeter: 'var(--grau)'};
    const zs = vomPc.map((a, i) => zeile({punkt: farbe[a.gruppe], titel: sens(esc(a.titel)), unter: esc(a.text),
      akt: a.art === 'anpassen' && kannAnpassen(a.ziel) ? `f_anpassen|${a.ziel}` : `ck_aufgabe|${i}`}));
    return `<h3>Zu tun ${zs.length ? `<small>${zs.length} Punkt${zs.length > 1 ? 'e' : ''}</small>` : ''}</h3>` +
      (zs.length ? kurzListe(zs, 3, 'Alle') : liste([zeile({punkt: 'var(--gruen)', titel: 'Alles erledigt, gerade ist nichts zu tun'})]));
  }
  return `<h3>Zu tun ${wl.length ? `<small>${wl.length} Punkt${wl.length > 1 ? 'e' : ''}</small>` : ''}</h3>` + kurzListe(wl.map(([w, i]) => zeile({
    punkt: w.stufe === 'fehler' ? 'var(--rot)' : w.stufe === 'warnung' ? 'var(--orange)' : 'var(--blau)', akt: `s_wichtig|${i}`,
    titel: esc(w.titel), unter: esc((w.text || '').slice(0, 90)), rechts: w.betrag ? eur(w.betrag) : null})).concat(
    wl.length ? [] : [zeile({punkt: 'var(--gruen)', titel: 'Alles erledigt, gerade ist nichts zu tun'})]), 3, 'Alle');
}

// Der eine Satz ganz oben – wie im Cockpit am PC
function ckSatz(privatAn) {
  let zeilen, unten = '';
  if (privatAn) {
    const p = ckDaten().prognose;
    if (!p || !p.verlauf || !p.verlauf.length) return '';
    const v = p.verlauf, knapp = v.find(x => x[1] < 0), gehalt = (p.posten || []).find(x => x[1] === 'Gehalt');
    const davor = gehalt ? v.filter(x => x[0] < gehalt[0]) : v, basis = davor.length ? davor : v;
    const tief = basis.reduce((a, b) => (b[1] < a[1] ? b : a), basis[0]);
    if (knapp) zeilen = [`Ab dem ${dKurz(knapp[0])} wird dein Konto knapp.`, `Voraussichtlich fehlen bis zu ${sens(eur(-Math.min(...v.map(x => x[1]))))}.`];
    else if (gehalt) { zeilen = ['Dein Geld reicht bis zum Gehalt.', `Um den ${dKurz(gehalt[0])} kommen ${sens(eur(gehalt[2]))}.`]; unten = `Tiefster Stand davor: ${sens(eur(tief[1]))} am ${dKurz(tief[0])}`; }
    else zeilen = ['Dein Konto bleibt im Plus.', `Tiefster Stand: ${sens(eur(tief[1]))} am ${dKurz(tief[0])}`];
  } else {
    const m = D.cockpit.mieten, rs = D.vermietung.rueckstaende || [], summe = rs.reduce((s, r) => s + r.offen, 0);
    const name = MONL[+D.monat.slice(5) - 1];
    zeilen = [m.ist < m.soll - 0.5 ? `Von den ${name}mieten fehlt noch etwas.` : `Alle ${name}mieten sind da.`,
      summe <= 0.5 ? 'Niemand schuldet dir Miete.' : rs.length === 1 ? `${esc(String(rs[0].mieter).split(' ')[0])} schuldet dir noch ${sens(eur(summe))}.` : `${rs.length} Mieter schulden dir zusammen ${sens(eur(summe))}.`];
  }
  return `<div class="ck-satz" style="font-size:1.3rem;font-weight:700;letter-spacing:-.02em;line-height:1.25;margin:14px 2px 4px">${zeilen.join('<br>')}</div>` +
    (unten ? `<div class="ck-leise" style="margin:0 2px 6px">${unten}</div>` : '');
}

function cockpitGetrennt() {
  const privatAn = ck() === 'privat', c = D.cockpit, h = new Date().getHours();
  const gruss = h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
  const d = new Date(D.heute), tage = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const wl = wichtigListe().map((w, i) => [w, i]).filter(([w]) => !!w.akt === privatAn);
  let out = kopf(privatAn ? 'Cockpit · Privat' : 'Cockpit · Vermietung', gruss, `${tage[d.getDay()]}, ${d.getDate()}. ${MONL[d.getMonth()]} ${d.getFullYear()}`) +
    `<div class="seg ck-wahl">${[['wohnung', 'Vermietung'], ['privat', 'Privat']].map(([k, l]) => `<button class="${ck() === k ? 'an' : ''}" data-a="ck|${k}">${l}</button>`).join('')}</div>` +
    ckSatz(privatAn);
  if (privatAn) {
    const ml = monateListe(), z = privMonat(D.monat), typ = P().typisch, v = c.vermoegen;
    const fix = P().fixkosten.reduce((s, f) => s + (f.monat || 0), 0);
    out += rueckblickBanner() + `<div class="raster" style="margin-top:12px">` +
      (z ? kachel(`ck_saldo|${D.monat}`, `Ausgegeben im ${MONL[+D.monat.slice(5) - 1]}`, eur(z.ausgaben), 'bisher') : '') +
      kachel('ck_privat', 'Fixkosten pro Monat', eur(fix), 'Verträge & Abos') +
      kachel('ck_privat', 'Übrig in normalem Monat', eur(typ.saldo), 'typisch', typ.saldo >= 0 ? 'gut' : 'schlecht') +
      kachel('s_verm', 'Vermögen', sens(eur(v.netto)), 'mit Wohnung') + `</div>` +
      ckErledigen(wl) + ckGeld() + kontenHtml('privat', 'Deine Konten');
    if (ml.length) out += `<h3>Was privat übrig bleibt <small>auf einen Monat tippen</small></h3><div class="karte">` +
      stapel(P().monate.slice(-12).map(x => ({id: x.monat, l: MON[+x.monat.slice(5, 7) - 1], w: [x.saldo]})), ['var(--blau)'], {akt: 's_pmonat'}) + `</div>`;
    out += todosKurz().length ? `<h3>Aufgaben</h3>` + liste(todosKurz()) : '';
  } else {
    const mi_ = c.mieten, p = c.check, cf = D.vermietung.cashflow[0], vd = ckDaten().verdient;
    const rueck = (D.vermietung.rueckstaende || []).reduce((s, r) => s + r.offen, 0);
    out += `<div class="raster" style="margin-top:12px">` +
      kachel('ck_mieten', `Mieten ${MONL[+D.monat.slice(5) - 1]}`, eur(Math.min(mi_.ist, mi_.soll)), `von ${eur(mi_.soll)}`, mi_.ist >= mi_.soll - 0.5 ? 'gut' : '') +
      kachel('ck_mieten', 'Rückstand', eur(rueck), rueck > 0.5 ? `${(D.vermietung.rueckstaende || []).length} Mieter` : 'niemand', rueck > 0.5 ? 'schlecht' : 'gut') +
      kachel('s_cf', 'Bleibt pro Monat', eur(cf ? cf.cashflow : 0), 'Plan, nach Kreditrate', cf && cf.cashflow > 0 ? 'gut' : 'schlecht') +
      (vd ? kachel('ck_verdient', 'Bisher verdient', eur(vd.operativ), 'operativ', vd.operativ >= 0 ? 'gut' : 'schlecht')
          : kachel('s_check', 'Monats-Check', `${p.erledigt} / ${p.gesamt}`, p.erledigt === p.gesamt ? 'erledigt' : `${p.gesamt - p.erledigt} Punkte offen`)) +
      `</div>` + ckErledigen(wl) + ckGeld() + kontenHtml('vermietung', 'Wohnungskonto') +
      `<h3>Als Nächstes</h3>` + liste(c.termine.slice(0, 4).map(t => zeile({punkt: ARTEN[t.art] || 'var(--grau)', titel: esc(t.titel),
      unter: esc(t.detail), rechts: dKurz(t.datum), fett: false})).concat(todosKurz())) +
      `<button class="mehr-knopf" data-a="s_termine">Alle Termine</button>`;
  }
  return out;
}

function ckNeuZeichnen() { const y = scrollY; render(); scrollTo(0, y); }

// ====================================================================== Miete anpassen
let MA = null;                                               // Zustand des offenen Formulars
const vertragMit = id => D.vermietung.vertraege.find(x => x.id === id);
const kannAnpassen = id => { const v = vertragMit(id); return !!(v && v.anpassen && v.anpassen.monate.length); };
const gleich = (a, b) => Math.abs(a - b) < 0.006;

// Was auf dem Handy schon geändert wurde, aber in den Daten vom PC noch nicht steht: Monat -> neues Soll
function anpassungOffen(id) {
  const v = vertragMit(id), neu = {}; if (!v || !v.anpassen) return neu;
  const stand = new Map(v.anpassen.monate.map(r => [r[0], r]));
  (typeof ERF !== 'undefined' ? ERF : []).filter(e => e.art === 'miete_anpassen' && e.vertrag === id).forEach(e => {
    Object.entries(e.monate).forEach(([m, s]) => {
      const r = stand.get(m); if (!r) return;
      const wert_ = s == null ? r[1] : s;
      if (gleich(wert_, r[2])) delete neu[m]; else neu[m] = wert_;
    });
  });
  return neu;
}
function schuldNach(id, neu) {
  const a = vertragMit(id).anpassen;
  return -a.saldo + a.monate.reduce((s, r) => s + (r[0] <= a.faellig_bis && r[0] in neu ? neu[r[0]] - r[2] : 0), 0);
}
function schuldSatz(name, wert_) {
  if (wert_ > 0.5) return `schuldet dir ${esc(name)} <b>${eur(wert_, true)}</b>`;
  if (wert_ < -0.5) return `hat ${esc(name)} <b>${eur(-wert_, true)}</b> Guthaben`;
  return `schuldet dir ${esc(name)} <b>nichts</b>`;
}
function anpassungWartetHtml(id) {
  const neu = anpassungOffen(id); if (!Object.keys(neu).length) return '';
  return `<div class="ma-wartet">✎ Von dir geändert (${Object.keys(neu).sort().map(mKurz).join(', ')}). Danach ${schuldSatz(vertragMit(id).mieter, schuldNach(id, neu))}.<br>Gilt, sobald du es an den PC gesendet und dort übernommen hast.</div>`;
}
function anpassungText(e) {
  const v = D && vertragMit(e.vertrag);
  return `${v ? v.mieter : e.vertrag} · ` + Object.entries(e.monate).sort().map(([m, s]) => `${mKurz(m)} ${s == null ? 'wie im Vertrag' : s ? eur(s, true) : 'muss nicht zahlen'}`).join(', ');
}

function schuldnerHtml() {
  const rs = D.vermietung.rueckstaende || []; if (!rs.length || !rs.some(r => kannAnpassen(r.vertrag))) return '';
  return `<div class="karte sch"><div class="sch-kopf">${rs.length === 1 ? 'Ein Mieter schuldet' : rs.length + ' Mieter schulden'} dir noch Miete</div>` +
    `<div class="sch-unter">Alle Monate seit Vertragsbeginn zusammen</div>` +
    rs.map(r => `<div class="sch-zeile"><div><b>${esc(r.mieter)}</b><small>${eur(r.offen, true)}</small></div>` +
      (kannAnpassen(r.vertrag) ? `<button data-a="f_anpassen|${esc(r.vertrag)}">Bearbeiten</button>` : '') + `</div>` + anpassungWartetHtml(r.vertrag)).join('') + `</div>`;
}

function formAnpassen(id) {
  if (!kannAnpassen(id)) return toast('Dafür einmal neue Daten vom PC holen');
  const v = vertragMit(id), offen = anpassungOffen(id);
  MA = {id, zeilen: v.anpassen.monate.map(r => { const jetzt = r[0] in offen ? offen[r[0]] : r[2]; return {m: r[0], laut: r[1], start: jetzt, ist: r[3], muss: jetzt > 0.004, betrag: jetzt > 0.004 ? jetzt : r[1]}; })};
  stack.length = 0;
  sheet('Miete anpassen', `<div class="form"><div class="unterz" style="margin:0">${esc(v.einheit)} · ${esc(v.mieter)}</div>` +
    `<div class="klein">Muss in einem Monat nichts gezahlt werden? Häkchen raus. Gilt ein anderer Betrag? Betrag ändern.</div>` +
    MA.zeilen.map((z, i) => `<div class="ma-monat"><div class="ma-kopf"><div><b>${mLang(z.m)}</b><small>gezahlt ${eur(z.ist, true)} · laut Vertrag ${eur(z.laut, true)}</small></div>` +
      `<label class="ma-schalter">muss zahlen<input type="checkbox" data-ma="${i}"${z.muss ? ' checked' : ''}></label></div>` +
      `<input class="feld" data-mab="${i}" inputmode="decimal" autocomplete="off" aria-label="Miete ${mLang(z.m)}" value="${z.betrag.toFixed(2).replace('.', ',')}"${z.muss ? '' : ' disabled'}></div>`).join('') +
    feld('Warum? (freiwillig)', `<input class="feld" id="ma_notiz" autocomplete="off" placeholder="z. B. September erlassen" value="${esc(v.anpassen.notiz || '')}">`) +
    `<div class="ma-vorschau" id="ma_vorschau"></div><button class="knopf" data-a="ma_save">Speichern</button></div>`);
  maVorschau();
}
function maWerte() {
  const neu = {};
  for (const z of MA.zeilen) {
    let w = 0;
    if (z.muss) {
      const feld_ = document.querySelector(`[data-mab="${MA.zeilen.indexOf(z)}"]`);
      w = feld_ ? zahlAusText(feld_.value.replace(/\s/g, '')) : z.betrag;
      if (w == null || !isFinite(w) || w < 0 || w > 100000) return {fehler: z.m};
    }
    neu[z.m] = Math.round(w * 100) / 100;
  }
  return {neu};
}
function maVorschau() {
  const el = $('#ma_vorschau'); if (!el || !MA) return;
  const {neu, fehler} = maWerte();
  if (fehler) { el.innerHTML = `Bitte für ${mLang(fehler)} einen Betrag eingeben.`; return; }
  const v = vertragMit(MA.id), a = v.anpassen, vorher = -a.saldo, nachher = schuldNach(MA.id, neu);
  el.innerHTML = gleich(vorher, nachher) ? `Im Moment ${schuldSatz(v.mieter, vorher)}.` : `Danach ${schuldSatz(v.mieter, nachher)}. Bisher waren es ${eur(vorher, true)}.`;
}
document.addEventListener('change', e => {
  const i = e.target.dataset && e.target.dataset.ma; if (i == null || !MA) return;
  MA.zeilen[+i].muss = e.target.checked;
  document.querySelector(`[data-mab="${i}"]`).disabled = !e.target.checked;
  maVorschau();
});
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.mab != null) maVorschau(); });

async function maSpeichern() {
  const {neu, fehler} = maWerte();
  if (fehler) return toast(`Bitte für ${mLang(fehler)} einen Betrag eingeben`);
  const monate = {};
  MA.zeilen.forEach(z => { if (!gleich(neu[z.m], z.start)) monate[z.m] = gleich(neu[z.m], z.laut) ? null : neu[z.m]; });
  if (!Object.keys(monate).length) return toast('Du hast nichts geändert');
  ERF.push({id: neueId(), art: 'miete_anpassen', erstellt: new Date().toISOString(), datum: lokalDatum(), vertrag: MA.id, monate, notiz: wert('ma_notiz')});
  await erfSpeichern();
  const id = MA.id; MA = null;
  render();
  stack.length = 0;
  sheetErsetzen('Gespeichert', (anpassungWartetHtml(id) || `<div class="ma-wartet">Wieder wie bisher.</div>`) +
    `<button class="knopf" data-a="erf_senden">Jetzt an PC senden</button>` +
    `<div class="klein">Am PC: <b>Import → Vom Handy</b> → Datei hineinziehen → übernehmen.</div>`);
}

Object.assign(AKT, {
  ck: async k => { S.ck = k; try { await DB.set('ck', k); } catch (e) { /* ok */ } render(); scrollTo(0, 0); },
  ck_tab: k => { S.ckTab = k; ckNeuZeichnen(); },
  ck_kal: m => { S.ckKal = m; ckNeuZeichnen(); },
  ck_fluss: m => { S.ckFluss = m; ckNeuZeichnen(); },
  ck_saldo: m => sheetSaldo(m),
  ck_privat: () => { S.tab = 'privat'; render(); scrollTo(0, 0); },
  ck_mieten: () => { S.tab = 'vermietung'; S.vtab = 'mieten'; render(); scrollTo(0, 0); },
  ck_posten: () => {
    const p = ckDaten().prognose;
    sheet('Nächste 60 Tage', liste(p.posten.map(x => zeile({punkt: x[2] > 0 ? 'var(--gruen)' : 'var(--rot)', titel: esc(x[1]), unter: dDe(x[0]), rechts: `<span class="${ton(x[2])}">${eur(x[2], true)}</span>`, fett: false}))) +
      `<div class="klein">${ck() === 'privat' ? `Dazu kommt der Alltag (Einkäufe, Essen, Tanken): etwa ${eur(-(p.alltag || 0))} im Monat. Ohne die Wohnung, ohne Einmaliges.` : 'Mieten laut Vertrag, Abbuchungen für die Wohnung – egal von welchem Konto. Ohne Kautionen und Einmaliges.'}</div>`);
  },
  ck_tag: iso => {
    const es = ((ckDaten().kalender || {})[iso.slice(0, 7)] || []).filter(e => e[0] === iso);
    sheet(dDe(iso), liste(es.map(e => zeile({punkt: e[2] > 0 ? 'var(--gruen)' : 'var(--rot)', titel: esc(e[1]), unter: e[3] ? 'gebucht' : 'erwartet', rechts: `<span class="${ton(e[2])}">${eur(e[2], true)}</span>`, fett: false}))));
  },
  ck_aufgabe: i => {
    const a = (ckDaten().aufgaben || [])[+i]; if (!a) return;
    sheet(esc(a.titel), `<div class="klein">${esc(a.text)}</div><div class="klein">Erledigen kannst du das am PC unter <b>Aufgaben</b>.</div>`);
  },
  ck_verdient: () => {
    const r = ckDaten().verdient; if (!r) return;
    const z = (n, w, fett) => zeile({titel: esc(n), rechts: sens(eur(w)), fett});
    sheet('Bisher verdient', liste(r.zeilen.map(([n, w]) => z(n, w, false)).concat([z('Operativer Gewinn', r.operativ, true), z('Kreditzinsen', r.zinsen, false),
      z('Gewinn nach Zinsen', r.nach_zinsen, true), z('Tilgung', r.tilgung, false), z('Cashflow (bleibt dir übrig)', r.cashflow, true)])) +
      `<div class="klein">Gezählt ist, was bis heute gebucht wurde. Nicht drin: Renovierung, Möbel, Kaufnebenkosten und Kautionen.</div>`);
  },
  f_anpassen: id => formAnpassen(id),
  ma_save: maSpeichern,
});
window.addEventListener('DOMContentLoaded', async () => { try { S.ck = (await DB.get('ck')) || S.ck; if (D) render(); } catch (e) { /* ok */ } });
