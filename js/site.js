// 全ページ共通の処理。通常は編集不要（内容は data フォルダのファイルで変更する）
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  if (typeof 工事 === 'undefined' || typeof 工種一覧 === 'undefined' || typeof 写真リスト === 'undefined') {
    document.body.prepend(el('p', 'data-error', 'データファイルを読み込めません。data/site.js と data/photos.js に、「\'」や「,」の消し忘れ・書き忘れがないか確認してください。'));
    return;
  }

  // ---------- ヘッダー・メニュー・フッター ----------
  const here = document.body.dataset.page;
  const head = el('header', 'head'), brand = el('a', 'brand', 工事.名称), nav = el('nav', 'nav');
  brand.href = 'index.html'; nav.setAttribute('aria-label', 'メニュー');
  [['index', 'ホーム'], ['about', '工事概要'], ['photos', '施工写真'], ['model', '3Dモデル'], ['contact', '連絡先']].forEach(([id, text]) => {
    const a = el('a', '', text); a.href = id + '.html';
    if (id === here) a.setAttribute('aria-current', 'page');
    nav.append(a);
  });
  head.append(brand, nav); document.body.prepend(head);
  if (here !== 'model') {
    const f = el('footer', 'foot'); f.append(el('div', 'in', `${工事.名称}　${工事.施工者}`)); document.body.append(f);
  }
  document.title = here === 'index' ? 工事.名称 : `${document.title}｜${工事.名称}`;
  document.querySelectorAll('[data-text]').forEach(e => { e.textContent = 工事[e.dataset.text]; });

  // ---------- 工事概要・連絡先 ----------
  document.querySelectorAll('[data-facts]').forEach(dl => 工事[dl.dataset.facts].forEach(([k, v]) => {
    const row = el('div'), dd = el('dd');
    if (/^0\d[\d-]{8,}$/.test(v)) { const a = el('a', '', v); a.href = 'tel:' + v.replace(/-/g, ''); dd.append(a); } else dd.textContent = v;
    row.append(el('dt', '', k), dd); dl.append(row);
  }));
  if ($('map') && /^https:\/\/(www|maps)\.google\.(com|co\.jp)\//.test(工事.地図URL)) { $('map').src = 工事.地図URL; $('mapSec').hidden = false; }

  // ---------- 写真 ----------
  const all = 写真リスト.split('\n').map(s => s.trim()).filter(Boolean).map(line => {
    const [kind = '', date = '', cap = '', file = ''] = line.split('|').map(s => s.trim());
    return { kind, date, cap, file };
  }).filter(p => p.kind).sort((a, b) => b.date.localeCompare(a.date));
  const shortDate = d => d.replace(/^(\d{4})-0?(\d{1,2})-0?(\d{1,2})$/, '$1/$2/$3');
  function picture(into, file, alt, note = '写真を設定してください', eager = false) {
    if (!file) return into.replaceChildren(el('span', 'note', note));
    const img = el('img'); img.alt = alt; img.draggable = false; if (!eager) img.loading = 'lazy';
    img.onerror = () => { if (img.isConnected) into.replaceChildren(el('span', 'note', `写真が見つかりません（${file}）`)); };
    into.replaceChildren(img);
    img.src = 'photos/' + file.split('/').map(encodeURIComponent).join('/');
  }

  let shown = [], cur = 0;
  const box = $('box');
  function show(i) {
    cur = (i + shown.length) % shown.length;
    const p = shown[cur];
    picture($('stage'), p.file, `${p.kind}：${p.cap}`, '写真を設定してください', true);
    $('boxCap').textContent = p.cap;
    $('boxSub').textContent = `${p.kind}　${shortDate(p.date)}　${cur + 1} / ${shown.length}`;
  }
  function cards(into, list) {
    into.replaceChildren(...list.map((p, i) => {
      const b = el('button', 'photo'), pic = el('span', 'pic'); b.type = 'button';
      b.append(pic, el('b', '', p.cap), el('small', '', `${p.kind}　${shortDate(p.date)}`));
      b.onclick = () => { shown = list; show(i); box.showModal(); };
      return b;
    }));
    list.forEach((p, i) => picture(into.children[i].firstChild, p.file, `${p.kind}：${p.cap}`));
    if (!list.length) into.append(el('p', '', 'この工種の写真はまだありません。'));
  }
  if (box) {
    $('boxPrev').onclick = () => show(cur - 1);
    $('boxNext').onclick = () => show(cur + 1);
    $('boxClose').onclick = () => box.close();
    box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1); });
    let x0 = null;
    $('stage').addEventListener('pointerdown', e => { x0 = e.isPrimary ? e.clientX : null; });
    $('stage').addEventListener('pointercancel', () => { x0 = null; });
    $('stage').addEventListener('pointerup', e => {
      if (x0 === null) return;
      const d = e.clientX - x0; x0 = null;
      if (Math.abs(d) > 50) show(cur + (d < 0 ? 1 : -1));
    });
  }

  // ホーム
  if ($('cover')) picture($('cover'), 工事.表紙写真, 工事.名称, '表紙の写真', true);
  if ($('kinds')) 工種一覧.forEach(k => {
    const li = el('li'), a = el('a'), pic = el('span', 'pic'), txt = el('span', 'txt');
    a.href = 'photos.html#' + encodeURIComponent(k.名前);
    txt.append(el('b', '', k.名前), el('span', k.状態 === '施工中' ? 'state now' : 'state', k.状態), el('span', 'desc', k.説明));
    a.append(pic, txt); li.append(a); $('kinds').append(li);
    picture(pic, (all.find(p => p.kind === k.名前 && p.file) || {}).file, '', '写真');
  });
  if ($('latest')) cards($('latest'), all.slice(0, 4));

  // 施工写真（photos.html#下部工 のようなURLで、その工種を直接開ける）
  if ($('photos')) {
    const kinds = [...new Set([...工種一覧.map(k => k.名前), ...all.map(p => p.kind)])];
    const fromUrl = () => { try { const k = decodeURIComponent(location.hash.slice(1)); return kinds.includes(k) ? k : ''; } catch (e) { return ''; } };
    const draw = () => {
      const kind = fromUrl();
      cards($('photos'), all.filter(p => !kind || p.kind === kind));
      document.querySelectorAll('#tabs button').forEach(b => {
        const on = b.dataset.kind === kind; b.setAttribute('aria-pressed', String(on));
        if (on) $('tabs').scrollLeft = b.offsetLeft - ($('tabs').clientWidth - b.offsetWidth) / 2;
      });
    };
    ['', ...kinds].forEach(k => {
      const b = el('button', '', k || 'すべて'); b.type = 'button'; b.dataset.kind = k;
      b.append(el('span', '', String(all.filter(p => !k || p.kind === k).length)));
      b.onclick = () => {
        history.replaceState(null, '', k ? '#' + encodeURIComponent(k) : location.pathname); draw();
        const top = $('photos').getBoundingClientRect().top + scrollY - $('tabs').offsetHeight - 80;
        if (scrollY > top) scrollTo(0, top);
      };
      $('tabs').append(b);
    });
    addEventListener('hashchange', draw); draw();
  }
})();
