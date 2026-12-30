'use strict';
// 월드컵 내용은 data.json에 있고, 관리자 페이지에서 수정함
const LINK = 'https://423iqb.github.io/yeanghaeng/'; // 트위터에 공유할 때 붙는 주소
const SHARE = 'https://yeanghaeng.netlify.app'; // 클립 썸네일이 보이는 공유용 페이지(build-share.py)의 주소. 비워 두면 LINK를 씀
const REPORT = 'https://yeanghaeng-report.web.app'; // 클립 제보를 받는 페이지 주소. 비워 두면 첫 화면에 제보 문구가 안 나옴

// ---------- 도구 ----------
const app = document.getElementById('app');
const $ = (s, r = app) => r.querySelector(s);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const roundName = n => n === 2 ? '결승' : n === 4 ? '준결승' : `${n}강`;
// 영상 밑에 나오는 출처. 주소가 들어 있으면 누를 수 있게 함
function sourceOf(x) {
  const t = (x.from || '').trim(); if (!t) return '';
  const url = (t.match(/https?:\/\/[^\s<>"']+/) || [])[0]; if (!url) return esc(t);
  const words = t.replace(url, '').trim() || url.replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/status\/\d+.*$/, '').replace(/\/$/, '');
  return `<a target="_blank" rel="noopener" href="${esc(url)}">${esc(words)}</a>`;
}
// ---------- 재생 ----------
let cups = [];
let players = [];
function clearPlayers() { players.forEach(p => { try { p.destroy(); } catch {} }); players = []; }
function mountScreen(box, item) {
  if (item.type === 'group') { // 영상 여러 개를 겹쳐 놓고 각각 재생. 누른 쪽이 앞으로 나옴
    box.classList.add('group');
    box.replaceChildren(...item.parts.map((p, i) => {
      const d = document.createElement('div'); d.className = 'part';
      d.addEventListener('click', () => { for (const o of box.children) o.classList.toggle('front', o === d); }, true);
      mountScreen(d, { ...p, type: 'video', name: `${item.name} ${i + 1}` }); return d;
    }));
    return;
  }
  if (item.type === 'none') { box.innerHTML = pic(item); return; }
  if (item.type === 'image') {
    const im = document.createElement('img'); im.src = item.src; im.alt = ''; if (!item.crop) im.className = 'still';
    return box.replaceChildren(item.crop ? cropped(im, item.crop) : im);
  }
  box.innerHTML = `<button class="cover" aria-label="${esc(item.name)} 재생"><img${item.crop ? ' class="fit"' : ''} src="${esc(poster(item))}" alt=""><b>영상 재생</b></button>`;
  const fail = msg => { box.innerHTML = `<div class="fail"><p>${msg}</p>${item.type === 'youtube' ? `<a target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${esc(item.src)}">유튜브에서 보기</a>` : ''}</div>`; };
  let p;
  // 한쪽을 틀면 다른 쪽은 멈춤
  const onPlay = () => players.forEach(q => q !== p && q.pauseVideo?.());
  // 정한 부분이 끝나면 처음 화면으로 돌아가서, 다시 누르면 같은 부분이 재생됨
  const onEnd = () => { if (!box.isConnected || !players.includes(p)) return; players = players.filter(q => q !== p); p.destroy(); mountScreen(box, item); };
  $('.cover', box).onclick = async () => {
    $('.cover b', box).textContent = '불러오는 중';
    const start = item.start || 0, end = item.end > start ? item.end : 0;
    if (item.type === 'video') {
      p = playFile(box, item.src, start, end, { onPlay, onEnd, onError: () => fail('재생할 수 없는 영상이에요.') }, item.crop);
      return players.push(p);
    }
    let YT; try { YT = await ytApi(); } catch { return fail('유튜브에 연결하지 못했어요.'); }
    if (!box.isConnected || !$('.cover', box)) return;
    const slot = document.createElement('div');
    box.replaceChildren(slot);
    p = new YT.Player(slot, {
      videoId: item.src, width: '100%', height: '100%',
      playerVars: { autoplay: 1, playsinline: 1, ...(soundOff && { mute: 1 }), rel: 0, start: Math.floor(start), ...(end && { end: Math.ceil(end) }), origin: location.origin },
      events: {
        onReady: () => setSound(p),
        onStateChange: e => { if (e.data === 1) onPlay(); if (e.data === 0) setTimeout(onEnd); },
        onError: e => fail([101, 150].includes(e.data) ? '올린 사람이 다른 사이트 재생을 막아둔 영상이에요.' : '재생할 수 없는 영상이에요.'),
      },
    });
    players.push(p);
  };
}

// ---------- 화면 ----------
let onKey = null;
function show(html) { clearPlayers(); onKey = null; app.innerHTML = html; scrollTo(0, 0); }
app.addEventListener('click', e => { if (e.target.closest('[data-settings]')) openSettings(() => players); });
// 오른쪽 위 메뉴. 메뉴 밖을 누르거나 Esc를 누르면 닫힘
const MENU = `<div class="menu"><button class="quiet" aria-label="메뉴" aria-expanded="false" aria-controls="menu"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4.5h16M2 10h16M2 15.5h16"/></svg></button>
  <div id="menu" hidden><button data-settings>설정</button>${REPORT ? `<a target="_blank" rel="noopener" href="${esc(REPORT)}/ask">문의함</a><a target="_blank" rel="noopener" href="${esc(REPORT)}">제보하기</a>` : ''}</div></div>`;
function openMenu(yes) { const b = $('.menu>button'); if (!b) return; b.setAttribute('aria-expanded', yes); $('#menu').hidden = !yes; }
document.addEventListener('click', e => openMenu(!!e.target.closest('.menu>button') && $('#menu').hidden));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#menu')?.hidden === false) { openMenu(false); $('.menu>button').focus(); } });
document.addEventListener('keydown', e => { if (onKey && !e.repeat && !document.querySelector('dialog')) onKey(e); });

// 관리자인지: 온라인은 Claude 계정(online.js), 이 컴퓨터는 server.js에 물어봄
let admin;
const isAdmin = () => admin ??= (async () => {
  if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true }));
  if (inPage) return !!(await window.onlineAdmin?.());
  const s = await fetch('/api/session', { cache: 'no-store' }); return s.ok && (await s.json()).admin === true;
})().catch(() => false);

// 첫 화면: 양쪽 클립 8개가 대진표 선을 따라 가운데 제목으로 모임
// 보여줄 클립과, 폰에서 좁게 잘릴 때 보일 가로 위치(%). 삭제된 클립의 자리는 다른 클립으로 채움
const SCENES = { 'yh-08': 22, 'yh-60': 52, 'yh-01': 50, 'yh-36': 85, 'yh-64': 32, 'yh-33': 48, 'yh-51': 58, 'yh-50': 55 };
function intro(c) {
  const seen = c.clips.filter(poster), rest = shuffle(seen.filter(x => !(x.id in SCENES)));
  const eight = Object.keys(SCENES).map(id => seen.find(x => x.id === id) || rest.pop()).filter(Boolean);
  const side = list => `<div class="four">${list.map(x => `<div style="--at:${SCENES[x.id] ?? 50}%">${pic(x)}</div>`).join('')}</div>`;
  const lines = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="wide" d="M0 12.5H25V37.5H0M0 62.5H25V87.5H0M25 25H46V75H25M46 50H100"/><path class="tall" d="M12.5 0V38H37.5V0M62.5 0V38H87.5V0M25 38V70H75V38M50 70V100"/></svg>';
  const tree = eight.length === 8;
  show(`<section class="intro${REPORT ? ' asks' : ''}"><header class="top"><h1>얭헹 월드컵</h1>${MENU}</header>
    <div class="bracket${tree ? '' : ' bare'}">${tree ? side(eight.slice(0, 4)) + lines : ''}
    <div class="center"><h2>당신의 2026 얭헹은?</h2><button class="main" id="start">시작</button></div>
    ${tree ? lines + side(eight.slice(4)) : ''}</div>${REPORT ? `<p class="ask"><a target="_blank" rel="noopener" href="${esc(REPORT)}">혹시나 이건 왜 없지 했던 클립들은 클릭하셔서 제보 부탁드립니다!</a></p>` : ''}</section>`);
  $('#start').onclick = () => setup(c);
  const start = $('#start');
  isAdmin().then(y => { // 관리자에게만: 아무 클립이나 우승시켜 마지막 화면을 바로 보기
    if (!y || !start.isConnected) return;
    start.insertAdjacentHTML('afterend', '<button class="quiet" id="ending">엔딩 바로 보기</button>');
    $('#ending').onclick = () => finish(c, c.clips.length, shuffle(c.clips)[0]);
  });
}
function home() {
  if (cups.length === 1) return intro(cups[0]);
  const wall = (c, i) => { const n = c.clips.length, k = !i && n >= 8 ? 8 : n >= 4 ? 4 : 2; return `<button class="wall${k === 2 ? ' two' : ''}" data-do="play" aria-label="${esc(c.title)} 시작">${c.clips.slice(0, k).map(x => pic(x)).join('')}</button>`; };
  show(`<section class="wrap"><header class="top"><h1>얭헹 월드컵</h1>${MENU}</header>
  <div class="cups">${cups.map((c, i) => `<article data-i="${i}" class="${i ? '' : 'first'}">${wall(c, i)}
    <div class="info"><div><h2>${esc(c.title)}</h2><p class="hint">후보 ${c.clips.length}개</p></div>
    <div class="row"><button class="main" data-do="play">시작</button></div></div>
  </article>`).join('') || '<p class="hint">아직 클립이 부족해요. 관리자 페이지에서 두 개 이상 넣어주세요.</p>'}</div></section>`);
  $('.cups').onclick = e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    setup(cups[b.closest('article').dataset.i]);
  };
}
function setup(c) {
  const all = c.clips.length, sizes = []; for (let n = 2; n <= all; n *= 2) sizes.unshift(n);
  if (sizes[0] < all) sizes.unshift(all);
  const odd = []; for (let n = all; n > 1; n = Math.ceil(n / 2)) if (n % 2) odd.push(roundName(n)); // 짝이 안 맞는 단계
  const d = document.createElement('dialog');
  d.innerHTML = `<h2>${esc(c.title)}</h2><label class="field"><span>몇 강부터 시작할까요?</span><select>${sizes.map(n => `<option value="${n}">${roundName(n)} (후보 ${n}개${n === all ? ' 모두' : ''})</option>`).join('')}</select></label>
  <p class="hint"></p>
  <div class="row"><button class="main" data-go>시작</button><button class="quiet" data-close>취소</button></div>`;
  document.body.append(d);
  const hint = () => { $('.hint', d).textContent = +$('select', d).value < all ? `후보 ${all}개 중에서 무작위로 뽑아요.` : `모두 ${all - 1}번 골라요.${odd.length ? ` ${odd.join(', ')}에서는 짝이 안 맞아 무작위로 하나가 부전승으로 올라가요.` : ''}`; };
  $('select', d).onchange = hint; hint();
  d.onclose = () => d.remove(); d.showModal();
  $('[data-close]', d).onclick = () => d.close();
  $('[data-go]', d).onclick = () => { const n = +$('select', d).value; d.close(); play(c, n); };
}

function play(c, size) {
  // 홀수면 무작위로 하나를 빼서(bye) 다음 단계로 바로 올림
  const round = list => { const now = [...list], bye = now.length % 2 ? now.splice(Math.floor(Math.random() * now.length), 1) : []; return { size: list.length, now, bye, next: [], i: 0 }; };
  let st = round(shuffle(c.clips).slice(0, size));
  const past = [];
  const draw = () => {
    const pair = [st.now[st.i], st.now[st.i + 1]], total = st.now.length / 2;
    show(`<section class="match"><div class="bar"><div class="row"><button class="quiet" id="quit">나가기</button></div>
      <h1>${roundName(st.size)}${total > 1 ? ` ${st.i / 2 + 1}/${total}` : ''}</h1>
      <div class="row"><button class="quiet" id="undo" ${past.length ? '' : 'disabled'}>되돌리기</button><button class="quiet" data-settings>설정</button></div></div>
      <div class="ring">${pair.map(x => `<article class="side"><div class="screen"></div>${pair.some(sourceOf) ? `<p class="from">${sourceOf(x)}</p>` : ''}${pair.every(y => y.type === 'none') ? '' : `<h2>${esc(x.name)}</h2>`}<button class="main" aria-label="${esc(x.name)} 선택">선택</button></article>`).join('<div class="vs">VS</div>')}</div></section>`);
    const sides = [...app.querySelectorAll('.side')];
    sides.forEach((s, k) => { mountScreen($('.screen', s), pair[k]); s.lastElementChild.onclick = () => pick(k); });
    sides.forEach((s, k) => { if (pair[k].type === 'none') $('.screen', s).onclick = () => pick(k); }); // 틀 영상이 없으면 카드를 눌러도 선택
    let locked = false;
    const pick = k => {
      if (locked) return; locked = true;
      $('.ring').classList.add('done'); sides[1 - k].classList.add('lose'); sides[k].classList.add('won');
      players.forEach(p => p.pauseVideo?.());
      const timer = setTimeout(() => {
        past.push(structuredClone(st));
        st.next.push(pair[k]); st.i += 2;
        if (st.i < st.now.length) return draw();
        const up = [...st.next, ...st.bye];
        if (up.length === 1) return finish(c, size, up[0]);
        st = round(up); draw();
      }, 550);
      $('#quit').onclick = () => { clearTimeout(timer); home(); };
      $('#undo').disabled = true;
    };
    $('#quit').onclick = home;
    $('#undo').onclick = () => { st = past.pop(); draw(); };
    onKey = e => { if (e.key === 'ArrowLeft') pick(0); if (e.key === 'ArrowRight') pick(1); };
  };
  draw();
}

function finish(c, size, w) {
  const tweet = 'https://twitter.com/intent/tweet?' + new URLSearchParams({ text: `올해의 얭헹은 "${w.name}"`, url: SHARE ? `${SHARE}/${w.id}` : LINK });
  show(`<section class="result"><div><h1>올해의 얭헹</h1>${w.type === 'none' ? '' : '<div class="screen"></div>'}${sourceOf(w) ? `<p class="from">${sourceOf(w)}</p>` : ''}<h2${w.type === 'none' ? ' class="big"' : ''}>${esc(w.name)}</h2>
    <div class="row"><a class="main" id="share" target="_blank" rel="noopener" href="${esc(tweet)}">트위터에 공유하기</a><button id="again">다시 하기</button><button class="quiet" id="home">처음으로</button></div><p class="bye">2026년도 한 해 수고하셨습니다!</p></div><footer>${credits}</footer></section>`);
  if (w.type !== 'none') mountScreen($('.screen'), w);
  $('#again').onclick = () => play(c, size); $('#home').onclick = home;
}

// 업데이트 소식. 사람마다 한 번만 뜨고, id를 바꾸면 새 소식으로 다시 한 번 뜸. list를 비우면 안 뜸
const NEWS = { id: '2026-12-31', list: ['출처 링크 기재', '추가 클립 제보 페이지', '써방', '문의함 추가'], note: ['문의함에 출처가 남겨지지 않은 클립 출처 남겨주시면 올려드릴게요!', '그 이외에 문의들은 남겨주시면 답변 드리겠습니다'] };
function showNews() {
  let seen; try { seen = localStorage.getItem('news'); } catch {}
  if (!NEWS.list.length || seen === NEWS.id || document.querySelector('dialog')) return;
  const d = document.createElement('dialog'); d.className = 'news';
  d.innerHTML = `<h2>업데이트 내용</h2><ul>${NEWS.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${NEWS.note.map(x => `<p>${esc(x)}</p>`).join('')}<button class="main">확인</button>`;
  try { localStorage.setItem('news', NEWS.id); } catch {}
  d.querySelector('button').onclick = () => d.close();
  d.onclick = e => { const r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); };
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
const showSite = d => { cups = d.cups.filter(c => c.clips.length > 1); home(); if (location.hash === '#login') { history.replaceState(null, '', '/'); openSettings(() => players); } showNews(); };
const inPage = document.getElementById('wc-data'); // 온라인에서는 내용이 페이지 안에 들어 있음
(inPage ? Promise.resolve(JSON.parse(inPage.textContent)) : fetch('data.json', { cache: 'no-cache' }).then(r => r.json())).then(showSite)
  .catch(() => { app.innerHTML = '<section class="wrap page"><h1>월드컵을 불러오지 못했어요. 새로고침해 주세요.</h1></section>'; });
