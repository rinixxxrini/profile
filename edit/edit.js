(() => {
'use strict';
const REPO = 'rinixxxrini/profile', SITE = 'https://rinixxxrini.github.io/profile/';
const MAX_ANIM = 20 * 1024 * 1024;
const P = window.Profile, ICONS = window.PROFILE_ICONS;
const $ = s => document.querySelector(s);
const clone = o => JSON.parse(JSON.stringify(o));
let token = '', branch = 'main', head = '', data, saved = '', section = 'look', activeTab = '', busy = false;
const assets = new Map();   // "new:1" 또는 게시된 경로 → {url, blob, anim}
let seq = 0, history = [], lastSnap = '', timer;

/* ---------- 도우미 ---------- */
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else if (v !== null) e.setAttribute(k, v);
  }
  if ('value' in props) e.value = props.value ?? '';
  e.append(...kids.flat().filter(k => k !== null && k !== undefined));
  return e;
}
const status = (msg, bad) => { const s = $('#status'); s.replaceChildren(...[].concat(msg)); s.className = bad ? 'bad' : ''; };
const resolve = s => assets.get(s)?.url || (/^img\//.test(s) ? new URL('../' + s, location.href).href : s);

/* ---------- 깃허브 ---------- */
async function gh(path, body, method) {
  let r;
  try {
    r = await fetch('https://api.github.com/repos/' + REPO + path, {
      method: method || (body ? 'POST' : 'GET'), cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      body: body && JSON.stringify(body),
    });
  } catch { throw new Error('깃허브에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'); }
  if (r.ok) return r.json();
  const e = new Error({
    401: '권한 키가 맞지 않거나 만료되었습니다.',
    403: '이 키에는 저장 권한이 없습니다. Contents를 Read and write로 설정해 주세요.',
    404: '이 키로는 프로필 저장소에 접근할 수 없습니다.',
    409: '다른 곳에서 먼저 수정되었습니다.', 422: '다른 곳에서 먼저 수정되었습니다.',
  }[r.status] || `깃허브 오류 (${r.status})`);
  throw e;
}
const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });

$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = e.target.querySelector('button'); btn.disabled = true; $('#loginMsg').textContent = '';
  try {
    token = $('#token').value.trim();
    const repo = await gh('');
    if (!repo.permissions?.push) throw new Error('이 키에는 저장 권한이 없습니다.');
    branch = repo.default_branch;
    head = (await gh('/git/ref/heads/' + branch)).object.sha;
    const f = await gh('/contents/profile.json?ref=' + head);
    data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g, '')), c => c.charCodeAt(0))));
    data.theme ||= {}; data.bg ||= {}; data.tabs ||= [];
    saved = lastSnap = JSON.stringify(data);
    activeTab = data.tabs[0]?.id;
    $('#login').remove(); $('#app').hidden = false;
    start();
  } catch (err) { token = ''; $('#loginMsg').textContent = err.message; }
  btn.disabled = false;
});

/* ---------- 변경과 미리보기 ---------- */
function snap() {
  clearTimeout(timer); timer = null;
  const now = JSON.stringify(data);
  if (now !== lastSnap) { history.push(lastSnap); if (history.length > 60) history.shift(); lastSnap = now; }
  buttons();
}
function buttons() { $('#undo').disabled = busy || !history.length; $('#publish').disabled = busy || lastSnap === saved; }
function changed(rebuild) { draw(); clearTimeout(timer); timer = setTimeout(snap, 350); if (rebuild) form(); }
$('#undo').addEventListener('click', () => {
  if (timer) snap();
  if (!history.length) return;
  lastSnap = history.pop(); data = JSON.parse(lastSnap);
  if (!data.tabs.some(t => t.id === activeTab)) activeTab = data.tabs[0]?.id;
  form(); draw(); buttons();
});
addEventListener('beforeunload', e => { if (data && JSON.stringify(data) !== saved) e.preventDefault(); });

const frame = $('iframe');
let lastFont = '';
function draw() {
  const doc = frame.contentDocument;
  if (!doc?.getElementById('theme')) return;
  const font = P.fontHref(data);
  if (font !== lastFont) { const l = doc.getElementById('font'); font ? l.setAttribute('href', font) : l.removeAttribute('href'); lastFont = font; }
  doc.getElementById('theme').textContent = P.css(data, resolve);
  doc.body.className = P.bodyClass(data);
  const html = P.body(data, resolve, activeTab);
  if (doc.body._html !== html) {
    const y = doc.documentElement.scrollTop, x = doc.querySelector('.tabs')?.scrollLeft;
    doc.body.innerHTML = html; doc.body._html = html;
    doc.documentElement.scrollTop = y; if (x) doc.querySelector('.tabs').scrollLeft = x;
  }
}
function start() {
  frame.addEventListener('load', () => {
    frame.contentDocument.addEventListener('click', e => {
      const a = e.target.closest('a'); if (!a) return;
      e.preventDefault();
      if (a.matches('.tabs a')) { activeTab = a.getAttribute('href').slice(1); draw(); if (section === 'tabs') form(); }
    });
    draw();
  });
  frame.srcdoc = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" id="font"><link rel="stylesheet" href="${new URL('../style.css', location.href).href}"><style id="theme"></style></head><body></body></html>`;
  const sample = Object.values(P.FONTS).filter(f => f[1]).map(f => 'family=' + f[1].split(':')[0]).join('&');
  document.head.append(h('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?' + sample + '&text=' + encodeURIComponent('가나다Abc') + '&display=swap' }));
  segment($('#sections'), [['look', '분위기'], ['bg', '배경'], ['tabs', '탭과 내용']], () => section, v => { section = v; form(); $('#form').scrollTop = 0; document.body.classList.remove('peek'); $('#peek').setAttribute('aria-pressed', false); });
  let dev = 'pc';
  segment($('#device'), [['pc', 'PC'], ['phone', '폰']], () => dev, v => { dev = v; $('#preview').classList.toggle('phone', v === 'phone'); });
  form(); buttons();
}
$('#peek').addEventListener('click', e => e.currentTarget.setAttribute('aria-pressed', document.body.classList.toggle('peek')));

/* ---------- 입력 부품 ---------- */
function segment(el, opts, get, set) {
  const paint = () => [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', opts[i][0] === get()));
  el.replaceChildren(...opts.map(([v, label]) => h('button', { type: 'button', onclick: () => { set(v); paint(); } }, label)));
  paint(); return el;
}
const choose = (label, o, k, opts, def, rebuild) => h('div', { class: 'field' }, h('span', {}, label),
  segment(h('div', { class: 'seg', role: 'group', 'aria-label': label }), opts, () => o[k] ?? def, v => { o[k] = v; changed(rebuild); }));
function slide(label, o, k, min, max, step, def, unit = 'px') {
  const show = v => unit === '%%' ? Math.round(v * 100) + '%' : v + unit, out = h('output', {}, show(o[k] ?? def));
  const i = h('input', { type: 'range', min: '' + min, max: '' + max, step: '' + step, oninput: () => { o[k] = +i.value; out.textContent = show(o[k]); changed(); } });
  i.value = o[k] ?? def;
  return h('label', { class: 'field' }, h('span', {}, label, out), i);
}
const text = (label, o, k, ph = '', tag = 'input', after) => h('label', { class: 'field' }, h('span', {}, label),
  h(tag, { value: o[k] ?? '', placeholder: ph, oninput: e => { o[k] = e.target.value; after?.(e.target); changed(); } }));
const color = (label, o, k, def, after) => h('label', {}, h('input', { type: 'color', value: o[k] || def, oninput: e => { o[k] = e.target.value; after?.(); changed(); } }), label);
const group = (title, ...kids) => h('section', { class: 'group' }, h('h2', {}, title), ...kids);
function mover(list, i, name, min = 0, after) {
  const mv = d => { [list[i], list[i + d]] = [list[i + d], list[i]]; changed(true); };
  return [
    h('button', { type: 'button', class: 'mini', 'aria-label': name + ' 위로', disabled: i === 0, onclick: () => mv(-1) }, '↑'),
    h('button', { type: 'button', class: 'mini', 'aria-label': name + ' 아래로', disabled: i === list.length - 1, onclick: () => mv(1) }, '↓'),
    h('button', { type: 'button', 'aria-label': name + ' 삭제', disabled: list.length <= min, onclick: () => { list.splice(i, 1); after?.(); changed(true); } }, '삭제'),
  ];
}

/* ---------- 분위기 ---------- */
const PRESETS = {
  '맑은 날': [['#dfe8f5', '#ffffff', '#1d2440', '#1d2440', '#c9d7ee'], ['#3f5bd8', '#f2637e', '#ffc53d', '#2aa889'], { deco: 'dots', hfont: 'bagel', bfont: 'plex', radius: 20, border: 0, shadow: 'soft', tabs: 'folder', buttons: 'fill' }],
  '딸기우유': [['#ffd9e2', '#fffafb', '#5a1f36', '#e2688b', '#ffc4d2'], ['#d23f6c', '#ffa9bd', '#a8dcca', '#ffd98a'], { deco: 'heart', hfont: 'jua', bfont: 'dodum', radius: 28, border: 2, shadow: 'none', tabs: 'pill', buttons: 'fill' }],
  '메론소다': [['#bfeee0', '#ffffff', '#0f3d3a', '#12806f', '#a5e3d1'], ['#12806f', '#ff8b7b', '#ffe27a', '#7fd8be'], { deco: 'stripe', hfont: 'dohyeon', bfont: 'plex', radius: 14, border: 0, shadow: 'soft', tabs: 'folder', buttons: 'soft' }],
  '한밤 네온': [['#0d0f1f', '#171a33', '#eceeff', '#5b63ff', '#1c2044'], ['#8b91ff', '#ff6fb1', '#38e0c8', '#ffd84d'], { deco: 'grid', hfont: 'dohyeon', bfont: 'plex', radius: 8, border: 2, shadow: 'none', tabs: 'line', buttons: 'line' }],
  '별밤': [['#2b2350', '#f4efff', '#2b2350', '#8f7be8', '#4a3d80'], ['#6b54cf', '#f3a6cf', '#ffe08a', '#9ad8f0'], { deco: 'star', hfont: 'gaegu', bfont: 'dodum', radius: 24, border: 0, shadow: 'none', tabs: 'pill', buttons: 'fill' }],
  '흑백 원고': [['#f2f2f2', '#ffffff', '#111111', '#111111', '#dddddd'], ['#111111', '#565656', '#9a9a9a', '#d6d6d6'], { deco: 'none', hfont: 'myeongjo', bfont: 'batang', radius: 0, border: 1, shadow: 'none', tabs: 'line', buttons: 'line' }],
  '픽셀 게임': [['#6c7bd9', '#ffffff', '#20204a', '#20204a', '#7f8de6'], ['#ff6b6b', '#ffd166', '#06c29a', '#5b8cff'], { deco: 'check', hfont: 'galmuri', bfont: 'galmuri', radius: 0, border: 3, shadow: 'hard', tabs: 'folder', buttons: 'fill' }],
};
function look() {
  const t = data.theme;
  const warn = h('p', { class: 'bad', role: 'status' });
  const check = () => { warn.textContent = P.contrast(t.card || '#ffffff', t.ink || '#1d2440') < 4.5 ? '글자색과 창 색이 비슷해서 읽기 어려울 수 있어요.' : ''; };
  check();
  const fonts = (label, k) => h('div', { class: 'field' }, h('span', {}, label), h('div', { class: 'fonts' },
    Object.entries(P.FONTS).map(([id, f]) => h('button', { type: 'button', 'aria-pressed': '' + (t[k] === id), onclick: e => {
      t[k] = id; [...e.currentTarget.parentNode.children].forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); changed();
    } }, h('em', { style: `font-family:"${f[0]}"` }, '가나다Abc'), h('small', {}, f[2])))));
  return [
    group('한 번에 바꾸기', h('p', { class: 'help' }, '골라서 시작한 다음 아래에서 하나씩 바꿀 수 있어요. 배경 이미지와 글은 그대로 남습니다.'),
      h('div', { class: 'presets' }, Object.entries(PRESETS).map(([name, [c, tabs, rest]]) => h('button', { type: 'button', onclick: () => {
        ['page', 'card', 'ink', 'line', 'decoColor'].forEach((k, i) => t[k] = c[i]); Object.assign(t, rest);
        data.tabs.forEach((x, i) => x.color = tabs[i % tabs.length]); changed(true);
      } }, h('i', {}, [c[0], c[1], ...tabs].map(x => h('b', { style: 'background:' + x }))), name)))),
    group('색', h('div', { class: 'colors' }, color('바탕', t, 'page', '#dfe8f5'), color('창', t, 'card', '#ffffff', check), color('글자', t, 'ink', '#1d2440', check), color('테두리', t, 'line', '#1d2440'), color('무늬', t, 'decoColor', '#c9d7ee')), warn,
      h('p', { class: 'help' }, '탭과 버튼 색은 ‘탭과 내용’에서 탭마다 따로 정합니다.')),
    group('글꼴', fonts('제목·탭', 'hfont'), fonts('본문', 'bfont'), slide('글자 크기', t, 'scale', .85, 1.4, .05, 1, '%%')),
    group('모양',
      choose('탭 모양', t, 'tabs', [['folder', '서류철'], ['pill', '버튼'], ['line', '밑줄']], 'folder'),
      choose('PC에서 탭 위치', t, 'tabPos', [['top', '위'], ['left', '왼쪽']], 'top'),
      choose('링크 버튼', t, 'buttons', [['fill', '채움'], ['soft', '연하게'], ['line', '테두리']], 'fill'),
      choose('PC에서 프로필 배치', t, 'profile', [['center', '가운데'], ['row', '사진 옆에 글']], 'center'),
      slide('모서리 둥글기', t, 'radius', 0, 40, 1, 18), slide('테두리 두께', t, 'border', 0, 6, 1, 0),
      choose('그림자', t, 'shadow', [['none', '없음'], ['soft', '부드럽게'], ['hard', '또렷하게']], 'none'),
      slide('창 너비', t, 'width', 380, 900, 10, 620)),
    group('바탕 무늬', choose('무늬', t, 'deco', [['none', '없음'], ['dots', '물방울'], ['check', '체크'], ['stripe', '줄무늬'], ['grid', '모눈'], ['heart', '하트'], ['star', '별']], 'none'),
      h('p', { class: 'help' }, '배경 이미지를 넣으면 무늬 대신 이미지가 보입니다.')),
  ];
}

/* ---------- 이미지 ---------- */
async function isAnim(file) {
  if (file.type === 'image/gif') return true;
  return file.type === 'image/webp' && new TextDecoder('latin1').decode(await file.slice(0, 64).arrayBuffer()).includes('ANIM');
}
const load = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('이미지를 열지 못했습니다. JPG, PNG, WebP, GIF 파일을 써 주세요.')); i.src = url; });
function add(blob, anim) { const k = 'new:' + ++seq; assets.set(k, { blob, anim, url: URL.createObjectURL(blob) }); return k; }
const toBlob = c => new Promise(ok => c.toBlob(ok, 'image/webp', .88));
async function paint(img, W, H, c = { x: 0, y: 0, w: 1, h: 1 }) {
  const cv = h('canvas', { width: Math.max(1, Math.round(W)), height: Math.max(1, Math.round(H)) }), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, c.x * cv.width, c.y * cv.height, c.w * cv.width, c.h * cv.height);
  return toBlob(cv);
}
function picker(label, done) {
  const take = async f => {
    if (!f) return;
    try {
      if (!/^image\/(png|jpeg|webp|gif|avif|bmp)$/.test(f.type)) throw new Error('JPG, PNG, WebP, GIF 파일을 써 주세요.');
      const anim = await isAnim(f);
      if (anim && f.size > MAX_ANIM) throw new Error(`움직이는 이미지는 20MB까지 넣을 수 있어요. 이 파일은 ${(f.size / 1048576).toFixed(1)}MB입니다.`);
      const key = add(f, anim), img = await load(assets.get(key).url);
      status(anim && f.size > 5 * 1048576 ? `파일이 ${(f.size / 1048576).toFixed(1)}MB라서 방문자 화면에 늦게 뜰 수 있어요. 5MB 이하를 권합니다.` : '');
      await done(key, img, anim);
    } catch (e) { status(e.message, true); }
  };
  const i = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/avif', onchange: () => { take(i.files[0]); i.value = ''; } });
  const box = h('label', { class: 'drop', ondragover: e => { e.preventDefault(); box.classList.add('over'); }, ondragleave: () => box.classList.remove('over'),
    ondrop: e => { e.preventDefault(); box.classList.remove('over'); take(e.dataTransfer.files[0]); } }, i, label);
  return box;
}
// 자르기가 있는 이미지 칸
function pictureField(o, key, ratios, label) {
  const pic = o[key];
  const edit = async p => { try { const r = await crop(p, ratios); if (r) { o[key] = r; changed(true); } } catch (e) { status(e.message, true); } };
  return [
    pic?.src ? h('img', { class: 'thumb', src: resolve(pic.src), alt: '' }) : null,
    picker(pic?.src ? '다른 이미지로 바꾸기' : label, (k, img, anim) => edit({ src: k, anim, ratio: ratios[0][1] || img.naturalWidth / img.naturalHeight, circle: !!ratios[0][2] })),
    pic?.src ? h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => edit(clone(pic)) }, '자르기·크기 조절'), h('button', { type: 'button', onclick: () => { delete o[key]; changed(true); } }, '이미지 빼기')) : null,
  ];
}
const AVATAR = [['동그라미', 1, true], ['정사각', 1], ['세로 3:4', .75], ['포토카드', 55 / 85], ['가로 4:3', 4 / 3], ['원본 비율', 0]];
const PHOTO = [['원본 비율', 0], ['정사각', 1], ['세로 3:4', .75], ['가로 16:9', 16 / 9], ['배너 3:1', 3]];

/* 자르기 창: crop은 틀 크기를 1로 봤을 때 이미지의 위치와 크기 */
async function crop(pic, ratios) {
  const img = await load(resolve(pic.src)), ir = img.naturalWidth / img.naturalHeight;
  const dlg = $('#cropper'), stage = $('#stage'), el = stage.querySelector('img'), zoom = $('#zoom');
  let fr = pic.ratio || ir, circle = !!pic.circle, c = pic.crop ? { ...pic.crop } : null;
  const lim = () => { const contain = Math.min(1, ir / fr), cover = Math.max(1, ir / fr); return [contain, cover * 5, cover]; };
  const size = w => ({ w, h: w * fr / ir });
  const clamp = () => { for (const [p, s] of [['x', 'w'], ['y', 'h']]) c[p] = Math.min(Math.max(c[p], Math.min(0, 1 - c[s])), Math.max(0, 1 - c[s])); };
  const fit = () => { const s = size(lim()[2]); c = { ...s, x: (1 - s.w) / 2, y: (1 - s.h) / 2 }; };
  const show = () => {
    clamp();
    const W = Math.min(440, innerWidth - 64, Math.max(120, innerHeight - 400) * fr);
    stage.style.cssText = `width:${W}px;height:${W / fr}px;border-radius:${circle ? '50%' : '6px'}`;
    el.style.cssText = `left:${c.x * 100}%;top:${c.y * 100}%;width:${c.w * 100}%;height:${c.h * 100}%`;
    const [a, b] = lim(); zoom.value = Math.log(c.w / a) / Math.log(b / a);
  };
  const scaleTo = (w, px = .5, py = .5) => {
    const [a, b] = lim(), s = size(Math.min(b, Math.max(a, w))), k = s.w / c.w;
    c = { ...s, x: px - (px - c.x) * k, y: py - (py - c.y) * k }; show();
  };
  el.src = img.src; if (!c) fit();
  segment($('#ratios'), ratios.map((r, i) => [i, r[0]]), () => ratios.findIndex(r => Math.abs((r[1] || ir) - fr) < .002 && !!r[2] === circle),
    i => { fr = ratios[i][1] || ir; circle = !!ratios[i][2]; fit(); show(); });
  $('#cropNote').textContent = pic.anim ? '움직이는 이미지는 원본 파일이 그대로 올라가고, 화면에서만 잘려 보입니다. 가려진 부분도 파일을 직접 열면 보일 수 있어요.' : '';
  return new Promise(done => {
    const ac = new AbortController(), on = (t, n, f) => t.addEventListener(n, f, { signal: ac.signal, passive: false });
    const pts = new Map(), at = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    const mid = () => { const v = [...pts.values()]; return v.length > 1 ? [(v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2, Math.hypot(v[0][0] - v[1][0], (v[0][1] - v[1][1]) / fr)] : [...v[0], 0]; };
    on(stage, 'pointerdown', e => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); });
    on(stage, 'pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const a = mid(); pts.set(e.pointerId, at(e)); const b = mid();
      c.x += b[0] - a[0]; c.y += b[1] - a[1];
      a[2] && b[2] ? scaleTo(c.w * b[2] / a[2], b[0], b[1]) : show();
    });
    for (const n of ['pointerup', 'pointercancel']) on(stage, n, e => pts.delete(e.pointerId));
    on(stage, 'wheel', e => { e.preventDefault(); scaleTo(c.w * Math.exp(-e.deltaY * .0015), ...at(e)); });
    on(stage, 'keydown', e => {
      const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key];
      if (d) { e.preventDefault(); c.x += d[0]; c.y += d[1]; show(); }
    });
    on(zoom, 'input', () => { const [a, b] = lim(); scaleTo(a * (b / a) ** zoom.value); });
    on(window, 'resize', show);
    let result = null;
    on($('#cropOk'), 'click', () => { result = { ...pic, ratio: fr, circle, crop: c }; dlg.close(); });
    on($('#cropCancel'), 'click', () => dlg.close());
    on(dlg, 'close', () => { ac.abort(); done(result); });
    dlg.showModal(); show(); stage.focus({ preventScroll: true });
  });
}

/* ---------- 배경 ---------- */
function background() {
  const b = data.bg;
  return [group('배경 이미지', h('p', { class: 'help' }, 'GIF는 움직임 그대로 올라갑니다. 5MB 이하를 권하고, 20MB까지 넣을 수 있어요.'),
    b.src ? h('img', { class: 'thumb', src: resolve(b.src), alt: '현재 배경' }) : null,
    picker(b.src ? '다른 배경으로 바꾸기' : 'GIF·이미지 고르기 (끌어다 놓아도 됩니다)', (k, img, anim) => { Object.assign(b, { src: k, anim }); delete b.still; changed(true); }),
    b.src ? h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => { delete b.src; delete b.still; delete b.anim; changed(true); } }, '배경 빼기')) : null),
  b.src ? group('배경 조절',
    choose('채우는 방식', b, 'mode', [['cover', '화면 채우기'], ['contain', '전체 보이기'], ['tile', '반복 무늬']], 'cover', true),
    ...(b.mode === 'tile' ? [slide('무늬 크기', b, 'size', 40, 800, 10, 200)] : [slide('가로 위치', b, 'x', 0, 100, 1, 50, '%'), slide('세로 위치', b, 'y', 0, 100, 1, 50, '%')]),
    slide('바탕색으로 덮기', b, 'dim', 0, 90, 5, 0, '%')) : null].filter(Boolean);
}

/* ---------- 탭과 내용 ---------- */
const TYPES = { profile: '프로필', text: '글', image: '이미지', links: '링크 버튼', sns: 'SNS 아이콘', line: '구분선' };
const fresh = { profile: () => ({ name: '', bio: '', size: 200 }), text: () => ({ title: '', body: '' }), image: () => ({}), links: () => ({ items: [{ title: '', url: '' }] }), sns: () => ({ items: [{ kind: 'x', url: '' }] }), line: () => ({}) };
const urlField = o => {
  const bad = i => i.setCustomValidity(i.value.trim() && !P.url(i.value) ? 'https://로 시작하는 주소를 넣어 주세요.' : '');
  return text('주소', o, 'url', 'https://', 'input', i => { bad(i); i.reportValidity(); });
};
function blockForm(b) {
  const items = b.items ||= b.type === 'links' || b.type === 'sns' ? [] : undefined;
  switch (b.type) {
    case 'profile': return [...pictureField(b, 'avatar', AVATAR, '프로필 이미지 고르기'),
      b.avatar?.src ? null : choose('이미지가 없을 때', b, 'noPic', [[false, '첫 글자 보이기'], [true, '비워 두기']], false),
      slide('이미지 크기', b, 'size', 80, 480, 10, 200), text('이름', b, 'name'), text('소개', b, 'bio', '', 'textarea')];
    case 'text': return [text('제목', b, 'title', '없으면 비워 두세요'), text('내용', b, 'body', '', 'textarea')];
    case 'image': return [...pictureField(b, 'pic', PHOTO, '이미지·GIF 고르기'), text('설명 글', b, 'caption', '이미지 아래에 보입니다'), text('대체 텍스트', b, 'alt', '화면을 못 보는 분께 읽어 주는 설명')];
    case 'links': return [...items.map((it, i) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('h3', {}, '링크 ' + (i + 1)), ...mover(items, i, `링크 ${i + 1}`)),
      text('제목', it, 'title'), text('설명', it, 'desc', '없으면 비워 두세요'), urlField(it))),
      h('button', { type: 'button', onclick: () => { items.push({ title: '', url: '' }); changed(true); } }, '링크 추가')];
    case 'sns': return [...items.map((it, i) => h('div', { class: 'item' }, h('div', { class: 'row' }, h('h3', {}, 'SNS ' + (i + 1)), ...mover(items, i, `SNS ${i + 1}`)),
      h('label', { class: 'field' }, h('span', {}, '종류'), h('select', { onchange: e => { it.kind = e.target.value; changed(); } }, Object.entries(ICONS).map(([k, v]) => h('option', { value: k, selected: k === it.kind }, v[0])))), urlField(it))),
      h('button', { type: 'button', onclick: () => { items.push({ kind: 'instagram', url: '' }); changed(true); } }, 'SNS 추가')];
    default: return [];
  }
}
function tabsForm() {
  const tabs = data.tabs, t = tabs.find(x => x.id === activeTab) || tabs[0]; activeTab = t.id;
  const i = tabs.indexOf(t), palette = ['#3f5bd8', '#f2637e', '#ffc53d', '#2aa889'];
  const list = segment(h('div', { class: 'seg', role: 'group', 'aria-label': '탭 고르기' }), tabs.map(x => [x.id, x.name || '이름 없음']), () => activeTab, v => { activeTab = v; form(); draw(); });
  return [
    group('탭', list, h('button', { type: 'button', onclick: () => {
      const id = 't' + Date.now().toString(36); tabs.push({ id, name: '새 탭', color: palette[tabs.length % 4], blocks: [{ type: 'text', title: '', body: '' }] }); activeTab = id; changed(true);
    } }, '탭 추가')),
    group('선택한 탭', text('탭 이름', t, 'name', '', 'input', e => { list.children[i].textContent = e.value || '이름 없음'; }),
      h('div', { class: 'colors' }, color('탭·버튼 색', t, 'color', '#3f5bd8')),
      h('div', { class: 'row' }, h('button', { type: 'button', disabled: i === 0, onclick: () => { [tabs[i], tabs[i - 1]] = [tabs[i - 1], t]; changed(true); } }, '앞으로'),
        h('button', { type: 'button', disabled: i === tabs.length - 1, onclick: () => { [tabs[i], tabs[i + 1]] = [tabs[i + 1], t]; changed(true); } }, '뒤로'),
        h('button', { type: 'button', disabled: tabs.length < 2, onclick: () => { tabs.splice(i, 1); activeTab = tabs[Math.max(0, i - 1)].id; changed(true); } }, '탭 삭제')),
      h('p', { class: 'help' }, `이 탭만 공유하는 주소: ${SITE}#${t.id}`)),
    group('내용', ...t.blocks.map((b, n) => h('div', { class: 'block' }, h('div', { class: 'row' }, h('h3', {}, TYPES[b.type]), ...mover(t.blocks, n, TYPES[b.type])), ...blockForm(b))),
      h('div', { class: 'field' }, h('span', {}, '내용 추가'), h('div', { class: 'seg' }, Object.entries(TYPES).map(([k, v]) => h('button', { type: 'button', onclick: () => { t.blocks.push({ type: k, ...fresh[k]() }); changed(true); } }, v))))),
    group('링크 공유할 때', text('페이지 제목', data, 'title', '브라우저 탭과 공유 미리보기에 보입니다')),
  ];
}
function form() { const f = $('#form'), y = f.scrollTop; f.replaceChildren(...{ look, bg: background, tabs: tabsForm }[section]()); f.scrollTop = y; }

/* ---------- 게시 ---------- */
const pics = d => d.tabs.flatMap(t => t.blocks.flatMap(b => [b.avatar, b.pic])).filter(p => p?.src);
const identity = c => !c || (Math.abs(c.x) + Math.abs(c.y) + Math.abs(c.w - 1) + Math.abs(c.h - 1)) < 1e-4;
$('#publish').addEventListener('click', async () => {
  if (timer) snap();
  const out = clone(data), files = new Map(), stamp = Date.now().toString(36);
  let n = 0;
  const put = blob => { const p = `img/${stamp}-${++n}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`; files.set(p, blob); return p; };
  busy = true; buttons(); $('#app').inert = true; status('게시하는 중입니다. 창을 닫지 마세요.');
  try {
    for (const p of pics(out)) {
      const isNew = p.src.startsWith('new:');
      if (!isNew && (p.anim || identity(p.crop))) continue;
      const img = await load(resolve(p.src)), a = assets.get(p.src);
      if (p.anim) {
        p.src = put(a.blob);
        const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
        p.still = put(await paint(img, img.naturalWidth * k, img.naturalHeight * k));
      } else {                                   // 잘린 부분과 촬영 위치 정보는 올라가지 않음
        const c = p.crop, full = img.naturalWidth / c.w, W = Math.min(full, 1400, 1400 * p.ratio);
        p.src = put(await paint(img, W, W / p.ratio, c)); delete p.crop; delete p.still;
      }
    }
    const b = out.bg;
    if (b.src?.startsWith('new:')) {
      const a = assets.get(b.src), img = await load(a.url), k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
      const still = await paint(img, img.naturalWidth * k, img.naturalHeight * k);
      if (b.anim) { b.src = put(a.blob); b.still = put(still); } else b.src = put(still);
    }
    const now = (await gh('/git/ref/heads/' + branch)).object.sha;
    if (now !== head) throw new Error('다른 곳에서 먼저 수정되었습니다. 덮어쓰지 않도록 멈췄어요. 페이지를 새로고침한 뒤 다시 수정해 주세요.');
    const tree = [
      { path: 'profile.json', mode: '100644', type: 'blob', content: JSON.stringify(out, null, 2) + '\n' },
      { path: 'index.html', mode: '100644', type: 'blob', content: P.page(out, SITE) },
    ];
    let done = 0;
    for (const [path, blob] of files) {
      status(`이미지 올리는 중 (${++done}/${files.size})`);
      tree.push({ path, mode: '100644', type: 'blob', sha: (await gh('/git/blobs', { content: await b64(blob), encoding: 'base64' })).sha });
    }
    const used = d => new Set([...pics(d), d.bg].flatMap(p => [p.src, p.still]).filter(Boolean)), keep = used(out);
    for (const path of used(JSON.parse(saved))) if (!keep.has(path)) tree.push({ path, mode: '100644', type: 'blob', sha: null });
    const base = await gh('/git/commits/' + head);
    const t = await gh('/git/trees', { base_tree: base.tree.sha, tree });
    const commit = await gh('/git/commits', { message: '프로필 수정', tree: t.sha, parents: [head] });
    await gh('/git/refs/heads/' + branch, { sha: commit.sha, force: false }, 'PATCH');
    head = commit.sha;
    for (const [p, blob] of files) assets.set(p, { blob, url: URL.createObjectURL(blob) });
    data = out; saved = lastSnap = JSON.stringify(out); history = [];
    status(['게시했습니다. 1~2분 뒤 페이지에 반영됩니다. ', h('a', { href: SITE, target: '_blank', rel: 'noopener' }, '내 페이지 보기')]);
    form(); draw();
  } catch (e) { status(e.message || '게시하지 못했습니다.', true); }
  busy = false; $('#app').inert = false; buttons();
});
})();
