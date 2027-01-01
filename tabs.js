// 탭 전환. 스크립트가 꺼져 있으면 모든 탭 내용이 이어서 보입니다.
(() => {
  const tabs = [...document.querySelectorAll('.tabs a')];
  const panels = [...document.querySelectorAll('.panel')];
  const show = (id, focus) => {
    const on = tabs.find(t => t.hash === '#' + id) || tabs[0];
    if (!on) return;
    tabs.forEach(t => { t.setAttribute('aria-selected', t === on); t.tabIndex = t === on ? 0 : -1; });
    panels.forEach(p => { p.hidden = '#' + p.dataset.tab !== on.hash; });
    const bar = on.parentNode;
    bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
    if (focus) on.focus({ preventScroll: true });
  };
  const go = (t, focus) => { history.replaceState(null, '', t.hash); show(t.hash.slice(1), focus); };
  tabs.forEach((t, i) => {
    t.addEventListener('click', e => { e.preventDefault(); go(t); });
    t.addEventListener('keydown', e => {
      const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); go(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(location.hash.slice(1));
})();
