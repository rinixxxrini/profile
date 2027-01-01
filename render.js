// 프로필 데이터(profile.json)를 페이지 HTML로 바꿉니다. 편집기 미리보기와 게시가 같은 코드를 씁니다.
(function (root) {
  const ICONS = root.PROFILE_ICONS || (typeof require === 'function' ? require('./icons.js') : {});
  const FONTS = {
    plex: ['IBM Plex Sans KR', 'IBM+Plex+Sans+KR:wght@400;700', '단정한 고딕', 1],
    dodum: ['Gowun Dodum', 'Gowun+Dodum', '고운돋움'],
    batang: ['Gowun Batang', 'Gowun+Batang:wght@400;700', '고운바탕', 1],
    myeongjo: ['Nanum Myeongjo', 'Nanum+Myeongjo:wght@400;700', '나눔명조', 1],
    jua: ['Jua', 'Jua', '주아'],
    bagel: ['Bagel Fat One', 'Bagel+Fat+One', '베이글'],
    dohyeon: ['Do Hyeon', 'Do+Hyeon', '도현'],
    gaegu: ['Gaegu', 'Gaegu:wght@400;700', '개구 손글씨', 1],
    melody: ['Hi Melody', 'Hi+Melody', '하이멜로디'],
    dongle: ['Dongle', 'Dongle:wght@400;700', '동글', 1],
    galmuri: ['Galmuri11', null, '갈무리 픽셀'],
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const hex = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c : d;
  const num = (v, lo, hi, d) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d;
  const one = (v, list) => list.includes(v) ? v : list[0];
  const lum = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const on = c => contrast(c, '#ffffff') >= contrast(c, '#161616') ? '#ffffff' : '#161616';
  const url = u => {
    u = String(u ?? '').trim();
    if (!u) return '';
    if (/^(https?:\/\/|mailto:|tel:)/i.test(u)) return u;
    if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(u)) return 'mailto:' + u;
    return /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(u) ? '' : 'https://' + u.replace(/^\/+/, '');
  };
  const src = s => /^(img\/[\w.-]+|new:\d+)$/.test(s || '') ? s : '';

  const svg = d => "url(\"data:image/svg+xml," + encodeURIComponent(d) + "\")";
  const shape = p => svg(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><path d="${p}"/></svg>`) + ' 0 0/64px 64px';
  const DECO = {
    none: '',
    dots: 'radial-gradient(circle,#000 4px,transparent 4.6px) 0 0/28px 28px',
    check: 'repeating-linear-gradient(0deg,rgba(0,0,0,.5) 0 20px,transparent 20px 40px),repeating-linear-gradient(90deg,rgba(0,0,0,.5) 0 20px,transparent 20px 40px)',
    stripe: 'repeating-linear-gradient(135deg,#000 0 12px,transparent 12px 36px)',
    grid: 'linear-gradient(#000 1px,transparent 1px) 0 0/24px 24px,linear-gradient(90deg,#000 1px,transparent 1px) 0 0/24px 24px',
    heart: shape('M16 25C7 18 6 9 11 8q4 0 5 4 1-4 5-4c5 1 4 10-5 17zM48 57c-9-7-10-16-5-17q4 0 5 4 1-4 5-4c5 1 4 10-5 17z'),
    star: shape('m16 6 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1zM48 40l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z'),
  };
  const SHADOW = { none: 'none', soft: '0 18px 44px -18px rgba(10,14,40,.38)', hard: '7px 7px 0 var(--line)' };

  function css(d, resolve = s => s) {
    const t = d.theme || {}, b = d.bg || {};
    const f = k => `"${(FONTS[k] || FONTS.plex)[0]}","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
    const deco = DECO[t.deco] || '';
    let out = `:root{--page:${hex(t.page, '#dfe8f5')};--card:${hex(t.card, '#ffffff')};--ink:${hex(t.ink, '#1d2440')};--line:${hex(t.line, '#1d2440')};`
      + `--hfont:${f(t.hfont)};--bfont:${f(t.bfont)};--radius:${num(t.radius, 0, 40, 18)}px;--bw:${num(t.border, 0, 6, 0)}px;`
      + `--scale:${num(t.scale, .85, 1.4, 1)};--width:${num(t.width, 380, 900, 620)}px;--shadow:${SHADOW[t.shadow] || 'none'}}`;
    if (src(b.src)) {
      const tile = b.mode === 'tile';
      const pos = tile ? '0 0' : `${num(b.x, 0, 100, 50)}% ${num(b.y, 0, 100, 50)}%`;
      const size = tile ? `${num(b.size, 40, 800, 200)}px auto` : one(b.mode, ['cover', 'contain']);
      out += `.bg-img{background:url("${resolve(b.src)}") ${pos}/${size} ${tile ? 'repeat' : 'no-repeat'}}`;
      if (src(b.still)) out += `@media(prefers-reduced-motion:reduce){.bg-img{background-image:url("${resolve(b.still)}")}}`;
      out += `.bg-dim{background:${hex(t.page, '#dfe8f5')};opacity:${num(b.dim, 0, 90, 0) / 100}}`;
    } else if (deco) {
      out += `.bg-deco{background:${hex(t.decoColor, '#c9d7ee')};-webkit-mask:${deco};mask:${deco}}`;
    }
    return out;
  }

  const pct = v => +(v * 100).toFixed(3) + '%';
  function image(o, cls, alt, resolve, lazy) {
    const c = o.crop || { x: 0, y: 0, w: 1, h: 1 };
    const img = `<img src="${esc(resolve(o.src))}" alt="${esc(alt)}" style="left:${pct(c.x)};top:${pct(c.y)};width:${pct(c.w)};height:${pct(c.h)}"${lazy ? ' loading="lazy"' : ''}>`;
    const still = src(o.still) ? `<picture><source media="(prefers-reduced-motion: reduce)" srcset="${esc(resolve(o.still))}">${img}</picture>` : img;
    return `<div class="frame ${cls}${o.circle ? ' circle' : ''}" style="aspect-ratio:${num(o.ratio, .2, 5, 1)}">${still}</div>`;
  }
  const arrow = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13 13 5M6 5h7v7"/></svg>';
  const ext = u => /^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : '';

  const BLOCKS = {
    profile(b, d, r, first) {
      const a = b.avatar || {}, size = num(b.size, 80, 480, 200);
      const pic = src(a.src) ? image(a, 'avatar', b.name + ' 프로필 이미지', r)
        : `<div class="frame avatar initial circle" style="aspect-ratio:1" aria-hidden="true">${esc([...(b.name || '?')][0].toUpperCase())}</div>`;
      const h = first ? 'h1' : 'h2';
      return `<div class="b-profile" style="--size:${size}px">${b.noPic ? '' : pic}<div><${h}>${esc(b.name)}</${h}>${b.bio ? `<p class="muted">${esc(b.bio)}</p>` : ''}</div></div>`;
    },
    text: b => b.title || b.body ? `<div class="b-text">${b.title ? `<h2>${esc(b.title)}</h2>` : ''}${b.body ? `<p>${esc(b.body)}</p>` : ''}</div>` : '',
    image: (b, d, r) => src(b.pic?.src) ? `<figure>${image(b.pic, '', b.alt || '', r, true)}${b.caption ? `<figcaption class="muted">${esc(b.caption)}</figcaption>` : ''}</figure>` : '',
    links(b) {
      const li = (b.items || []).filter(i => i.title && url(i.url)).map(i => `<li><a class="link" href="${esc(url(i.url))}"${ext(url(i.url))}><div><b>${esc(i.title)}</b>${i.desc ? `<small>${esc(i.desc)}</small>` : ''}</div>${arrow}</a></li>`);
      return li.length ? `<ul class="links">${li.join('')}</ul>` : '';
    },
    sns(b) {
      const li = (b.items || []).filter(i => url(i.url) && ICONS[i.kind]).map(i => `<li><a href="${esc(url(i.url))}"${ext(url(i.url))} aria-label="${esc(ICONS[i.kind][0])}" title="${esc(ICONS[i.kind][0])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[i.kind][1]}"/></svg></a></li>`);
      return li.length ? `<ul class="sns">${li.join('')}</ul>` : '';
    },
    line: () => '<hr>',
  };

  const bodyClass = d => {
    const t = d.theme || {};
    return ['tabs-' + one(t.tabs, ['folder', 'pill', 'line']), 'btn-' + one(t.buttons, ['fill', 'line', 'soft']),
      t.tabPos === 'left' ? 'tabs-left' : '', t.profile === 'row' ? 'two' : '', (FONTS[t.hfont] || [])[3] ? 'w7' : ''].filter(Boolean).join(' ');
  };
  function body(d, resolve = s => s, active) {
    const tabs = d.tabs || [], vars = t => { const c = hex(t.color, '#3f5bd8'); return `--tc:${c};--on:${on(c)}`; };
    let h1 = false;
    const nav = tabs.length > 1 ? `<nav class="tabs" role="tablist" aria-label="탭">${tabs.map(t => `<a role="tab" id="tab-${esc(t.id)}" href="#${esc(t.id)}" aria-controls="panel-${esc(t.id)}" aria-selected="${t.id === (active || tabs[0].id)}" style="${vars(t)}"><span>${esc(t.name || '이름 없음')}</span></a>`).join('')}</nav>` : '';
    const panels = tabs.map(t => `<section class="panel" id="panel-${esc(t.id)}" data-tab="${esc(t.id)}"${tabs.length > 1 ? ` role="tabpanel" aria-labelledby="tab-${esc(t.id)}"` : ''} style="${vars(t)}"${active && t.id !== active ? ' hidden' : ''}>${(t.blocks || []).map(b => {
      const first = b.type === 'profile' && !h1; if (first) h1 = true;
      return BLOCKS[b.type] ? BLOCKS[b.type](b, d, resolve, first) : '';
    }).join('\n')}</section>`).join('\n');
    return `<div class="backdrop" aria-hidden="true"><i class="bg-deco"></i><i class="bg-img"></i><i class="bg-dim"></i></div>\n<div class="site">${nav}\n<main class="window">${panels}</main></div>`;
  }
  const fontHref = d => {
    const fam = [...new Set([d.theme?.hfont, d.theme?.bfont])].map(k => (FONTS[k] || FONTS.plex)[1]).filter(Boolean);
    return fam.length ? 'https://fonts.googleapis.com/css2?family=' + fam.join('&family=') + '&display=swap' : '';
  };
  function page(d, base) {
    const p = (d.tabs || []).flatMap(t => t.blocks || []).find(b => b.type === 'profile') || {};
    const title = esc(d.title || p.name || '프로필'), desc = esc((p.bio || title).replace(/\s+/g, ' '));
    const a = p.avatar || {}, pic = src(a.still) || src(a.src), f = fontHref(d);
    return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta name="theme-color" content="${hex(d.theme?.page, '#dfe8f5')}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${esc(base)}">${pic ? `\n<meta property="og:image" content="${esc(base + pic)}">` : ''}
<meta name="twitter:card" content="summary">
${f ? `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="${esc(f)}">\n` : ''}<link rel="stylesheet" href="style.css">
<style>${css(d)}</style>
</head>
<body class="${bodyClass(d)}">
${body(d)}
<script src="tabs.js"></script>
</body>
</html>
`;
  }
  const api = { FONTS, DECO, css, body, bodyClass, page, fontHref, contrast, url };
  root.Profile = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
