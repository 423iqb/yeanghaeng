'use strict';
// 사이트와 관리자 페이지가 함께 쓰는 도구
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// 고화질 썸네일이 없는 영상은 기본 썸네일로 바꿈
const lowRes = e => { const i = e.target; if (i.tagName === 'IMG' && i.src.includes('/maxresdefault') && (e.type === 'error' || i.naturalWidth <= 120)) i.src = i.src.replace('maxresdefault', 'hqdefault'); };
document.addEventListener('load', lowRes, true); document.addEventListener('error', lowRes, true);
// 1:05, 65, 1:05.5, 1m5s 를 초로 바꿈. 알 수 없으면 null
function seconds(t) {
  t = String(t ?? '').trim();
  if (!t) return 0;
  if (/^\d+(:\d{1,2}){0,2}(\.\d+)?s?$/.test(t)) return t.replace('s', '').split(':').reduce((a, b) => a * 60 + +b, 0);
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : null;
}
function parseLink(text) {
  try {
    const u = new URL(/^https?:/.test(text) ? text : 'https://' + text);
    const h = u.hostname.replace(/^(www|m|music)\./, '');
    let v;
    if (h === 'youtu.be') v = u.pathname.slice(1).split('/')[0];
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') v = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1];
    if (/^[\w-]{11}$/.test(v || '')) return { v, s: seconds(u.searchParams.get('t') || u.searchParams.get('start')) || 0 };
  } catch {}
  return null;
}
const poster = x => x.type === 'youtube' ? `https://i.ytimg.com/vi/${x.src}/maxresdefault.jpg` : x.thumb || (x.type === 'image' ? x.src : '');
// 썸네일. 아직 영상이 없으면 이름을 크게 보여줌
const pic = (x, url = s => s) => poster(x) ? `<img src="${esc(url(poster(x)))}" alt="">` : `<span class="blank">${esc(x.name)}</span>`;
let apiReady;
function ytApi() {
  return apiReady ??= new Promise((ok, no) => {
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiReady = null; no(); };
    document.head.append(s);
  });
}
// 마지막 화면과 설정창에 나오는 제작자. 트위터 아이디(@ 없이)를 넣으면 이름에 링크가 걸림
const MAKERS = { '423': '423iqb', 'hz°': '' };
const maker = n => MAKERS[n] ? `<a target="_blank" rel="noopener" href="https://x.com/${MAKERS[n]}">${n}</a>` : n;
const credits = `Made by ${maker('423')}<br>Special thanks to ${maker('hz°')}`;
// ---------- 설정: 소리 ----------
let volume = 100, soundOff = false; // volume: 0~100. 0이면 소리 끔
try { const v = localStorage.getItem('volume'); volume = v === null ? (localStorage.getItem('soundOff') === '1' ? 0 : 100) : Math.min(100, Math.max(0, +v || 0)); } catch {}
soundOff = !volume;
// 소리를 끈 채로 영상 하나만 켜면 원래 크기로 들리게, 0일 때는 음량 대신 음소거를 씀
const setSound = p => {
  if (p?.el) { p.el.muted = soundOff; p.el.volume = (volume || 100) / 100; return; }
  p?.setVolume?.(volume || 100); if (soundOff) p?.mute?.(); else p?.unMute?.();
};
// 아이폰과 아이패드는 사이트가 음량을 바꿀 수 없어서 켜기/끄기만 보여줌
const fixedVolume = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function openSettings(current) { // current: 지금 화면에 있는 플레이어들을 돌려주는 함수
  if (document.querySelector('dialog')) return;
  const d = document.createElement('dialog');
  d.innerHTML = `<h2>설정</h2>${fixedVolume ? '<label class="switch"><span>전체 영상 소리<small></small></span><input type="checkbox" role="switch"></label>' : '<label class="volume"><span>전체 영상 소리<output></output></span><input type="range" min="0" max="100" step="5"></label>'}<div class="account"></div><p class="credit">${credits}</p><button class="quiet x" data-close aria-label="닫기"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg></button>`;
  const box = d.querySelector('input'), note = d.querySelector('small, output');
  const show = () => {
    if (fixedVolume) { box.checked = !soundOff; note.textContent = soundOff ? '모든 영상을 소리 없이 재생해요' : '크기는 기기의 음량 버튼으로 조절해요'; return; }
    box.value = volume; note.textContent = soundOff ? '꺼짐' : `${volume}%`; box.setAttribute('aria-valuetext', note.textContent);
  };
  box.oninput = () => { volume = fixedVolume ? (box.checked ? 100 : 0) : +box.value; soundOff = !volume; try { localStorage.setItem('volume', volume); } catch {} show(); current().forEach(setSound); };
  d.querySelector('[data-close]').onclick = () => d.close();
  account(d.querySelector('.account'));
  let outside = false; // 슬라이더를 끌다가 창 밖에서 놓아도 닫히지 않게, 누르기 시작한 곳도 확인
  d.onpointerdown = e => { outside = e.target === d; };
  d.onclick = e => { if (e.target === d && outside) d.close(); };
  d.onclose = () => d.remove();
  show(); document.body.append(d); d.showModal();
}
// 설정창 안의 관리자 로그인. 서버가 없는 곳에 올리면 저절로 숨겨짐
async function account(box) {
  if (window.onlineAccount) return window.onlineAccount(box);
  let s; try { const r = await fetch('/api/session', { cache: 'no-store' }); if (!r.ok) return; s = await r.json(); } catch { return; }
  if (typeof s.admin !== 'boolean') return;
  const inAdmin = location.pathname.startsWith('/admin');
  const post = async (url, body) => { const r = await fetch(url, { method: 'POST', body: JSON.stringify(body || {}) }), j = await r.json(); if (!r.ok) throw new Error(j.error); };
  const form = make => {
    box.innerHTML = `<form><h3>${make ? '관리자 비밀번호 만들기' : '관리자 로그인'}</h3><input name="username" value="admin" autocomplete="username" hidden>
      <input type="password" name="password" required aria-label="비밀번호" placeholder="비밀번호${make ? ' (8자 이상)' : ''}" autocomplete="${make ? 'new' : 'current'}-password">
      ${make ? '<input type="password" name="again" required aria-label="비밀번호 확인" placeholder="한 번 더 입력" autocomplete="new-password">' : ''}
      <p class="bad" role="alert"></p><button class="main">${make ? '비밀번호 만들기' : '로그인'}</button></form>`;
    const f = box.firstChild, bad = f.querySelector('.bad'); f.password.focus();
    f.onsubmit = async e => {
      e.preventDefault(); bad.textContent = '';
      if (make && f.password.value !== f.again.value) { bad.textContent = '두 비밀번호가 달라요.'; return; }
      const b = f.querySelector('button'); b.disabled = true;
      try { await post(make ? '/api/setup' : '/api/login', { password: f.password.value }); if (inAdmin) account(box); else location.href = '/admin/'; }
      catch (err) { bad.textContent = err instanceof TypeError ? '연결하지 못했어요.' : err.message; b.disabled = false; f.password.select(); }
    };
  };
  if (s.set && !s.admin) return form(false);
  if (!s.set && !s.local) { box.innerHTML = '<p class="hint">관리자 로그인은 컴퓨터에서 비밀번호를 만든 뒤에 쓸 수 있어요.</p>'; return; }
  box.innerHTML = `<h3>관리자</h3><div class="row">${inAdmin ? '' : '<button data-a="go">관리자 페이지</button>'}${s.set ? '<button data-a="out">로그아웃</button>' : '<button data-a="make">비밀번호 만들기</button>'}</div>`;
  box.onclick = async e => {
    const a = e.target.dataset?.a;
    if (a === 'go') location.href = '/admin/';
    if (a === 'make') form(true);
    if (a === 'out') { try { await post('/api/logout'); } catch {} if (inAdmin) location.href = '/'; else account(box); }
  };
}
// 화면의 일부(crop)만 보이게 감쌈. 원본은 그대로라 화질이 떨어지지 않음
function cropped(el, c) {
  const wrap = document.createElement('div'), stage = document.createElement('div');
  wrap.className = 'crop'; stage.className = 'stage';
  stage.style.cssText = `width:min(100cqw,${c.a * 100}cqh);aspect-ratio:${c.a}`;
  Object.assign(el.style, { position: 'absolute', inset: 'auto', left: `${-c.x / c.w * 100}%`, top: `${-c.y / c.h * 100}%`, width: `${100 / c.w}%`, height: `${100 / c.h}%`, objectFit: 'fill' });
  stage.append(el); wrap.append(stage); return wrap;
}
// 잘린 영상은 브라우저 기본 버튼도 잘리므로 버튼을 따로 붙임
function controls(box, v, start, end) {
  const bar = document.createElement('div'); bar.className = 'ctl';
  bar.innerHTML = `<button data-c="play"></button><input type="range" min="0" max="1000" value="0" aria-label="재생 위치"><button data-c="mute"></button>${box.requestFullscreen ? '<button data-c="full">전체 화면</button>' : ''}`;
  const [play, mute] = ['play', 'mute'].map(k => bar.querySelector(`[data-c=${k}]`)), pos = bar.querySelector('input'), last = () => end || v.duration || 0;
  const show = () => { play.textContent = v.paused ? '재생' : '멈춤'; mute.textContent = v.muted ? '소리 켜기' : '소리 끄기'; if (last() > start) pos.value = (v.currentTime - start) / (last() - start) * 1000; };
  for (const e of ['play', 'pause', 'timeupdate', 'volumechange']) v.addEventListener(e, show);
  const toggle = () => v.paused ? v.play().catch(() => {}) : v.pause();
  pos.oninput = () => { v.currentTime = Math.min(last() - 0.05, start + pos.value / 1000 * (last() - start)); };
  play.onclick = toggle; v.onclick = toggle; mute.onclick = () => { v.muted = !v.muted; };
  const full = bar.querySelector('[data-c=full]'); if (full) full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen().catch(() => {});
  show(); return bar;
}
// 영상 파일에서 start~end 만 재생
function playFile(box, src, start, end, on, crop) {
  const v = document.createElement('video');
  let raf, dead = false;
  Object.assign(v, { src: start ? `${src}#t=${start}` : src, controls: !crop, playsInline: true, preload: 'auto' }); setSound({ el: v });
  const tick = () => { if (dead) return; if (end && v.currentTime >= end) { v.pause(); return on.onEnd?.(); } raf = requestAnimationFrame(tick); };
  v.onloadedmetadata = () => { if (start && Math.abs(v.currentTime - start) > 0.1) v.currentTime = start; };
  v.onplay = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); on.onPlay?.(); };
  v.onpause = () => cancelAnimationFrame(raf);
  v.onended = () => on.onEnd?.();
  v.onerror = () => { if (!dead) on.onError?.(); };
  if (crop) box.replaceChildren(cropped(v, crop), controls(box, v, start, end)); else box.replaceChildren(v);
  v.play().catch(() => {}); // 아이폰은 누른 순간 바로 재생해야 소리가 나옴
  return { el: v, pauseVideo: () => v.pause(), destroy: () => { dead = true; cancelAnimationFrame(raf); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } };
}
