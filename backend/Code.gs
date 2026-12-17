/**
 * Carnet d'entraîneur — synchronisation avec ce Google Sheet (v40 : plusieurs entraîneurs ; v60 : écritures groupées).
 * À coller dans : Extensions → Apps Script (remplacer tout le contenu), puis Déployer → Gérer les déploiements → Modifier → Nouvelle version
 * (même adresse ; Exécuter en tant que : moi · Qui a accès : Tout le monde).
 *
 * Chaque ligne de l'onglet « docs » = un document : collection | id | mis à jour (ms) | supprimé | JSON (découpé sur plusieurs cellules si long).
 * Ne modifie pas cet onglet à la main pendant qu'une saisie est en cours sur l'appli.
 *
 * Entraîneurs : une clé chacun. Les collections PRIVEES (notes, favoris, « mes nageurs ») sont rangées sous « <id>__<id du document> » :
 * chacun ne lit et n'écrit que les siennes, l'appli ne voit jamais le préfixe. Un entraîneur (rôle coach) ne lit ni n'écrit les tests.
 *
 * Copie du dépôt : clés factices. Les vraies clés ne sont que dans le script déployé.
 */
const COACHES = {
  'CLE-ADMIN': { id: 'gj', role: 'admin' },
  'CLE-COACH': { id: 'cylia', role: 'coach' }
};
const SHEET = 'docs';
const CHUNK = 45000;                         // une cellule Google Sheets accepte 50 000 caractères au plus
const PRIVATE = { notes: 1, follow: 1 };     // une copie par entraîneur
const ADMIN_ONLY = { tests: 1 };             // ni lu ni écrit par un entraîneur
const SEP = '__';

function who_(k) { k = String(k || ''); return Object.prototype.hasOwnProperty.call(COACHES, k) ? COACHES[k] : null; }
function adminId_() { for (const k in COACHES) if (COACHES[k].role === 'admin') return COACHES[k].id; return 'gj'; }
/* Préfixe d'entraîneur d'un id privé (« gj__… ») ou '' si l'id n'en a pas (ligne d'avant v40). */
function owner_(id) {
  id = String(id);
  for (const k in COACHES) if (id.indexOf(COACHES[k].id + SEP) === 0) return COACHES[k].id;
  return '';
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.getRange(1, 1, 1, 5).setValues([['collection', 'id', 'maj', 'supprime', 'json']]);
    s.setFrozenRows(1);
    s.getRange('A:Z').setNumberFormat('@');   // tout en texte : jamais de formule ni de conversion
  }
  return s;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function rows_(s) {
  const last = s.getLastRow();
  if (last < 2) return [];
  return s.getRange(2, 1, last - 1, s.getLastColumn()).getValues();
}

/* Le document est-il envoyé à cet entraîneur, et sous quel id ? null = non. */
function visibleId_(c, id, me) {
  if (ADMIN_ONLY[c] && me.role !== 'admin') return null;
  if (!PRIVATE[c]) return id;
  const o = owner_(id);
  if (o === me.id) return id.slice(o.length + SEP.length);
  if (!o && me.role === 'admin') return id;    // ligne pas encore migrée : à l'admin seulement
  return null;
}

function doGet(e) {
  try {
    const p = e.parameter || {};
    const me = who_(p.k);
    if (!me) return out_({ ok: false, error: 'cle' });
    if (p.a === 'wa') {
      const path = String(p.p || '');
      if (!/^\/fina\/(competitions\/\d+\/events|events\/[0-9a-f-]{36}|athletes\/[0-9a-f-]{36}\/results|results\/live\?[\w=&:.%-]*)$/.test(path)) return out_({ ok: false, error: 'chemin' });
      const cache = CacheService.getScriptCache();
      const ck = 'wa' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, path));
      const hit = cache.get(ck);
      if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
      const r = UrlFetchApp.fetch('https://api.worldaquatics.com' + path, { muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) return out_({ ok: false, error: 'HTTP ' + r.getResponseCode() });
      let j = JSON.parse(r.getContentText(), (k, v) => /Photo|Logo|ImageId/.test(k) ? undefined : v);
      if (/^\/fina\/athletes\//.test(path)) j = { Results: (j.Results || []).filter(x => x.SportCode === 'SW' && x.Time).map(x => ({ d: x.DisciplineName, t: x.Time, dt: x.Date, p: x.Points, c: x.CompetitionName, ct: x.CompetitionType })) };
      const t = JSON.stringify(j);
      if (t.length < 95000) cache.put(ck, t, /^\/fina\/athletes\//.test(path) ? 21600 : 15);
      return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.JSON);
    }
    if (p.a === 'ffn') {
      // Relais liveffn.com (Fédération française) : pages HTML publiques, lues par ffn.js. Seules les pages de résultats et d'engagés sont permises.
      const path = String(p.p || '');
      if (!/^(liste_live|liste_entree|resultats|programme)\.php(\?[\w=&%.-]*)?$/.test(path)) return out_({ ok: false, error: 'chemin' });
      const cache = CacheService.getScriptCache();
      const ck = 'ffn' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, path));
      const hit = cache.get(ck);
      if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
      const r = UrlFetchApp.fetch('https://www.liveffn.com/cgi-bin/' + path, { muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) return out_({ ok: false, error: 'HTTP ' + r.getResponseCode() });
      // En-tête, scripts et blancs retirés (page des engagés : ~440 → ~410 ko, ~25 ko compressés en transit).
      const h = r.getContentText('UTF-8').replace(/<head[\s\S]*?<\/head>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/\s+/g, ' ');
      const t = JSON.stringify({ ok: true, h: h });
      if (t.length < 95000) cache.put(ck, t, /^liste_live/.test(path) ? 600 : 20);
      return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.JSON);
    }
    if (p.a === 'pull') {
      const since = Number(p.since || 0), now = Date.now(), docs = [];
      for (const r of rows_(sheet_())) {
        const upd = Number(r[2]) || 0;
        if (!r[0] || upd <= since) continue;
        const c = String(r[0]), id = visibleId_(c, String(r[1]), me);
        if (id === null) continue;
        const del = String(r[3]) === '1';
        let data = null;
        try { if (!del) data = JSON.parse(r.slice(4).join('') || '{}'); } catch (err) { continue; }   // ligne abîmée (modifiée à la main) : sautée, la synchro des autres continue
        docs.push({ c: c, id: id, upd: upd, del: del, data: data });
      }
      return out_({ ok: true, now: now, docs: docs });
    }
    return out_({ ok: true, ping: true, now: Date.now(), coach: me.id, role: me.role });
  } catch (err) { return out_({ ok: false, error: String(err) }); }
}

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    const me = who_(b.k);
    if (!me) return out_({ ok: false, error: 'cle' });
    const lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try { return out_(apply_(b.ops || [], me)); } finally { lock.releaseLock(); }
  } catch (err) { return out_({ ok: false, error: String(err) }); }
}

function merge_(a, b) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) a = {};
  const o = Object.assign({}, a);
  for (const k in b) {
    const v = b[k];
    o[k] = (v && typeof v === 'object' && !Array.isArray(v)) ? merge_(a[k], v) : v;
  }
  return o;
}

/* Une écriture refusée (tests d'un entraîneur) est ignorée et comptée dans « refused », sans erreur :
   l'appli retire alors le lot de sa file d'envoi (une erreur bloquerait aussi les écritures valables du même lot).
   v60 : tout le lot est écrit en un seul appel au Sheet, de la première ligne touchée à la fin (une ligne par appel prenait
   ~0,4 s : 30 fiches d'un meeting ≈ 13 s sous verrou). Une ligne au JSON abîmé (modifiée à la main) est réécrite au lieu de bloquer le lot. */
function apply_(ops, me) {
  const s = sheet_(), data = rows_(s), index = {};
  data.forEach((r, i) => { if (r[0]) index[r[0] + '\u0001' + r[1]] = i; });
  let n = 0, refused = 0, first = data.length;
  const mem = {};   // dernier état écrit pendant cette requête (une même fiche peut revenir plusieurs fois)
  for (const op0 of ops) {
    if (!op0 || !op0.c || !op0.id) continue;
    if (ADMIN_ONLY[op0.c] && me.role !== 'admin') { refused++; continue; }
    const op = Object.assign({}, op0, { id: PRIVATE[op0.c] ? me.id + SEP + op0.id : String(op0.id) });
    const key = op.c + '\u0001' + op.id;
    let i = index[key], curData = null;
    if (key in mem) curData = mem[key];
    else if (i !== undefined && String(data[i][3]) !== '1') { try { curData = JSON.parse(data[i].slice(4).join('') || '{}'); } catch (err) { curData = null; } }
    let body = null, del = false;
    if (op.op === 'delete') del = true;
    else if (op.op === 'update') body = merge_(curData, op.data || {});
    else body = op.data || {};
    const json = del ? '' : JSON.stringify(body), chunks = [];
    for (let j = 0; j < json.length; j += CHUNK) chunks.push(json.slice(j, j + CHUNK));
    if (!chunks.length) chunks.push('');
    if (i === undefined) { i = data.length; index[key] = i; }
    data[i] = [op.c, op.id, String(Date.now()), del ? '1' : ''].concat(chunks);
    first = Math.min(first, i); mem[key] = del ? null : body; n++;
  }
  if (first < data.length) {
    const block = data.slice(first), width = block.reduce((m, r) => Math.max(m, r.length), s.getLastColumn());
    s.getRange(first + 2, 1, block.length, width).setNumberFormat('@')
      .setValues(block.map(r => r.map(String).concat(Array(width - r.length).fill(''))));   // cases en trop vidées (JSON raccourci)
  }
  return { ok: true, n: n, refused: refused, now: Date.now() };
}

/* ---------- migration v40 : à lancer une fois depuis l'éditeur (fonction migrerV40), avant de publier l'appli v40 ----------
   1. notes/* et follow/* sans préfixe → « <admin>__… » (si la ligne préfixée existe déjà, la plus récente est gardée, l'autre retirée) ;
   2. follow/<admin>__mine créé s'il manque : groupes Regio Élite + Regio Espoir, plus = mes nageurs (mine:true) hors de ces groupes,
      moins = nageurs de ces groupes marqués mine:false. Même liste qu'en v39 ;
   3. maj = maintenant sur les lignes touchées (les appareils les relisent).
   Relancée, elle ne change rien (aucun id déjà préfixé n'est repréfixé, follow/mine existant gardé). Renvoie un résumé. */
function migrerV40() { const r = migrate_(); Logger.log(JSON.stringify(r)); return r; }
function migrate_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const s = sheet_(), data = rows_(s), admin = adminId_(), now = String(Date.now());
    const index = {};
    data.forEach((r, i) => { if (r[0]) index[r[0] + '\u0001' + r[1]] = i + 2; });
    let renamed = 0, merged = 0;
    const drop = [];
    data.forEach((r, i) => {
      const c = String(r[0]), id = String(r[1]);
      if (!PRIVATE[c] || owner_(id)) return;
      const row = i + 2, target = admin + SEP + id, tRow = index[c + '\u0001' + target];
      if (tRow) {   // déjà écrite sous l'id préfixé (appareil passé par le nouveau script avant la migration) : la plus récente gagne
        const t = data[tRow - 2];
        if ((Number(r[2]) || 0) > (Number(t[2]) || 0)) {
          const width = Math.max(s.getLastColumn(), r.length);
          s.getRange(tRow, 1, 1, width).clearContent();
          s.getRange(tRow, 1, 1, r.length).setNumberFormat('@').setValues([[c, target, now].concat(r.slice(3))]);
        }
        drop.push(row); merged++;
      } else {
        s.getRange(row, 2, 1, 2).setNumberFormat('@').setValues([[target, now]]);
        index[c + '\u0001' + target] = row; renamed++;
      }
    });
    drop.sort((a, b) => b - a).forEach(r => s.deleteRow(r));

    let mine = 'déjà présent';
    const rows = rows_(s), has = rows.some(r => String(r[0]) === 'follow' && String(r[1]) === admin + SEP + 'mine' && String(r[3]) !== '1');
    if (!has) {
      const OLD = { Elite: 'Regio Élite', Espoir: 'Regio Espoir' }, G = ['Regio Élite', 'Regio Espoir'];
      const grp = a => OLD[a && a.group] || (a && a.group) || 'Autres';
      const plus = [], moins = [];
      for (const r of rows) {
        if (String(r[0]) !== 'athletes' || String(r[3]) === '1') continue;
        const a = JSON.parse(r.slice(4).join('') || '{}'), k = String(r[1]), inG = G.indexOf(grp(a)) >= 0;
        if (a.mine !== false && !inG) plus.push(k);
        if (a.mine === false && inG) moins.push(k);
      }
      const doc = { groupes: G, plus: plus.sort(), moins: moins.sort() };
      apply_([{ op: 'set', c: 'follow', id: 'mine', data: doc }], { id: admin, role: 'admin' });
      mine = doc;
    }
    return { renamed: renamed, merged: merged, mine: mine };
  } finally { lock.releaseLock(); }
}

function autoriserWA() {
  UrlFetchApp.fetch('https://api.worldaquatics.com/fina/competitions/5052/events');
  UrlFetchApp.fetch('https://www.liveffn.com/cgi-bin/liste_live.php');
}
