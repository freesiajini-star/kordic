const TOTAL = 5771;
const $ = id => document.getElementById(id);
const pages = [];
const pending = new Map();
let requestId = 0;
let p = 0;
let target = null;
let missionMode = false;

function getIndex(name) {
  if (!pending.has(name)) {
    pending.set(name, fetch('data/' + name + '.json', { cache: 'force-cache' })
      .then(response => {
        if (!response.ok) throw Error(response.status);
        return response.json();
      }).catch(error => {
        pending.delete(name);
        throw error;
      }));
  }
  return pending.get(name);
}

async function loadChunk(chunk) {
  const rows = await getIndex(String(chunk).padStart(3, '0'));
  rows.forEach((page, index) => { pages[chunk * 50 + index] = page; });
}

// Zero-based page and entry offsets of the first headword in each section.
const sectionStarts = [
  ['', 0, 0], ['ㄱ', 27, 265], ['ㄴ', 944, 9349], ['ㄷ', 1215, 11937],
  ['ㄹ', 1683, 16292], ['ㅁ', 1729, 16666], ['ㅂ', 2104, 20430],
  ['ㅅ', 2643, 25638], ['ㅇ', 3278, 32078], ['ㅈ', 4133, 40501],
  ['ㅊ', 4775, 46867], ['ㅋ', 5026, 49468], ['ㅌ', 5087, 50035],
  ['ㅍ', 5226, 51275], ['ㅎ', 5403, 52922]
];
const totalWords = 56555;
const secondTrackStart = 9;
const rulerHint = $('rulerPreview').textContent;
const showRulerPage = (label, start, end = start) => {
  $('rulerPreview').textContent = label + ' · ' + (start + 1) +
    (start === end ? '' : '–' + (end + 1)) + '쪽';
};
for (const [index, [letter, start, wordOffset]] of sectionStarts.entries()) {
  const [, nextPage, nextWord] = sectionStarts[index + 1] ?? ['', TOTAL, totalWords];
  const end = index === sectionStarts.length - 1 ? TOTAL - 1 : nextPage;
  const wordCount = nextWord - wordOffset;
  const label = letter || '앞부분';
  const segment = document.createElement('div');
  segment.className = 'seg';
  segment.style.left = (wordOffset / totalWords * 100) + '%';
  segment.style.width = (wordCount / totalWords * 100) + '%';
  if (letter) {
    const marker = document.createElement('span');
    marker.textContent = letter;
    marker.className = 'rulerLetter';
    segment.append(marker);
  }
  const pageAt = event => {
    const bounds = segment.getBoundingClientRect();
    const offset = Math.floor((event.clientX - bounds.left) / bounds.width * (end - start + 1));
    return Math.max(start, Math.min(end, start + offset));
  };
  segment.onclick = event => openAt(pageAt(event));
  segment.addEventListener('pointermove', event => showRulerPage(label, pageAt(event)));
  segment.addEventListener('pointerleave', () => { $('rulerPreview').textContent = rulerHint; });
  $('edge').append(segment);
  if (letter) {
    const bookBand = document.createElement('div');
    bookBand.className = 'bookBand';
    bookBand.style.left = segment.style.left;
    bookBand.style.width = segment.style.width;
    $('bookBands').append(bookBand);
    const button = document.createElement('button');
    const glyph = document.createElement('span');
    glyph.textContent = letter;
    button.append(glyph);
    button.setAttribute('aria-label', letter + ' 구간');
    const secondTrack = index >= secondTrackStart;
    const firstIndex = secondTrack ? secondTrackStart : 1;
    const trackLength = secondTrack ? sectionStarts.length - secondTrackStart : secondTrackStart - 1;
    button.style.top = ((index - firstIndex) / trackLength * 100) + '%';
    button.style.left = ((wordOffset + wordCount / 2) / totalWords * 100) + '%';
    button.onclick = () => openAt(start);
    $('letterIndex').append(button);
    segment.addEventListener('pointerenter', () => button.classList.add('highlight'));
    segment.addEventListener('pointerleave', () => button.classList.remove('highlight'));
    for (const [enter, leave, state] of [['pointerenter', 'pointerleave', 'highlight'], ['focus', 'blur', 'focused']]) {
      button.addEventListener(enter, () => {
        segment.classList.add(state);
        bookBand.classList.add(state);
        showRulerPage(label, start, end);
      });
      button.addEventListener(leave, () => {
        segment.classList.remove(state);
        bookBand.classList.remove(state);
        $('rulerPreview').textContent = rulerHint;
      });
    }
  }
}

const ruler = $('edge');
const rulerLetters = [...ruler.querySelectorAll('.rulerLetter')];
new ResizeObserver(() => {
  if (!ruler.clientWidth) return;
  const rulerLeft = ruler.getBoundingClientRect().left + ruler.clientLeft;
  const centers = rulerLetters.map(marker => {
    const segment = marker.parentElement.getBoundingClientRect();
    return segment.left + segment.width / 2 - rulerLeft;
  });
  const halfWidths = rulerLetters.map(marker => marker.offsetWidth / 2);
  const positions = [];
  for (const [index, center] of centers.entries()) {
    const min = index === 0 ? halfWidths[index] : positions[index - 1] + halfWidths[index - 1] + halfWidths[index] + 3;
    positions.push(Math.max(center, min));
  }
  let right = ruler.clientWidth;
  for (let index = positions.length - 1; index >= 0; index--) {
    const half = halfWidths[index];
    positions[index] = Math.min(positions[index], right - half);
    right = positions[index] - half - 3;
    rulerLetters[index].style.marginLeft = (positions[index] - centers[index]) + 'px';
  }
}).observe(ruler);

const rulerLink = $('rulerLink');
const standingBook = document.querySelector('.bookPhoto');

function drawRulerLink() {
  const frame = rulerLink.getBoundingClientRect();
  if (!frame.width || !frame.height) return;
  const book = standingBook.getBoundingClientRect();
  const strip = ruler.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1, 2);
  rulerLink.width = Math.round(frame.width * ratio);
  rulerLink.height = Math.round(frame.height * ratio);
  const pen = rulerLink.getContext('2d');
  if (!pen || strip.left <= book.right - 1) return;
  pen.scale(ratio, ratio);

  const lensX = book.left - frame.left + book.width * 0.74;
  const lensY = book.top - frame.top + Math.min(68, book.height * 0.16);
  if (lensY < 17) return;
  const tipX = strip.left - frame.left + 7;
  const tipY = strip.top - frame.top + strip.height / 2;
  const radius = 15;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.strokeStyle = '#71502e';
  pen.lineWidth = 2.5;
  pen.fillStyle = '#fff8dc40';
  pen.beginPath();
  pen.arc(lensX, lensY, radius, 0, Math.PI * 2);
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(lensX - 11, lensY + 11);
  pen.lineTo(lensX - 21, lensY + 21);
  pen.moveTo(lensX + radius, lensY);
  pen.bezierCurveTo(lensX + 35, lensY, tipX - 20, tipY, tipX, tipY);
  pen.moveTo(tipX - 8, tipY - 5);
  pen.lineTo(tipX, tipY);
  pen.lineTo(tipX - 8, tipY + 5);
  pen.stroke();
}

const rulerLinkResize = new ResizeObserver(drawRulerLink);
for (const element of [rulerLink, standingBook, ruler]) rulerLinkResize.observe(element);
standingBook.closest('.standing').addEventListener('scroll', drawRulerLink, { passive: true });

const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const readingView = $('view');
const landscapeReading = matchMedia('(orientation: landscape) and (min-width: 740px)');

function fitReadingSpread() {
  const book = readingView.querySelector('.book');
  if (!book || !landscapeReading.matches || !readingView.clientHeight) return;
  const style = getComputedStyle(readingView);
  const maxHeight = readingView.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) + 1;
  const fits = scale => {
    book.style.setProperty('--reading-scale', scale);
    return book.getBoundingClientRect().height <= maxHeight;
  };
  if (fits(1)) return;
  let low = 0.2;
  let high = 1;
  for (let attempt = 0; attempt < 8; attempt++) {
    const midpoint = (low + high) / 2;
    if (fits(midpoint)) low = midpoint;
    else high = midpoint;
  }
  fits(low);
}

new ResizeObserver(fitReadingSpread).observe(readingView);

function closed() {
  requestId++;
  $('view').setAttribute('aria-busy', 'false');
  $('view').innerHTML = '<div class="waiting"><h2>국어사전을 펼쳐 보세요</h2><p>가로 탐색 띠나 왼쪽 책의 반달 색인을 눌러 보세요.</p></div>';
  $('num').textContent = '사전 닫힘';
}

function render(page, index) {
  if (!page) return '<section class="page"></section>';
  const entries = page.map((row, entry) =>
    '<article class="entry"><button class="entryWord" data-entry="' + index + ',' + entry + '">' +
    escapeHTML(row[0]) + (row[2] === '0' ? '' : '<sup>' + escapeHTML(row[2]) + '</sup>') +
    '</button> <small>' + escapeHTML(row[1]) + '</small>' +
    row[3].map((sense, number) =>
      '<div>' + (row[3].length > 1 ? (number + 1) + '. ' : '') + escapeHTML(sense[0]) + '</div>' +
      sense[1].map(example => '<div class="ex">' + escapeHTML(example) + '</div>').join('')
    ).join('') + '</article>'
  ).join('');
  return '<section class="page"><div class="guide"><b>' + escapeHTML(page[0][0]) +
    '</b><b>' + escapeHTML(page.at(-1)[0]) + '</b></div><div class="entries">' + entries +
    '</div><div class="pageNumber">' + (index + 1) + '</div></section>';
}

async function openAt(index) {
  const token = ++requestId;
  p = Math.max(0, Math.min(TOTAL - 1, index));
  p -= p % 2;
  const position = p;
  const chunk = Math.floor(position / 50);
  $('view').setAttribute('aria-busy', 'true');
  $('num').textContent = '불러오는 중…';
  try {
    await loadChunk(chunk);
    if (token !== requestId) return false;
    $('view').innerHTML = '<div class="book">' + render(pages[position], position) +
      render(pages[position + 1], position + 1) + '</div>';
    fitReadingSpread();
    $('num').textContent = (position + 1) + '–' + Math.min(position + 2, TOTAL) + ' / ' + TOTAL + '쪽';
    for (const next of [chunk - 1, chunk + 1]) {
      if (next >= 0 && next < Math.ceil(TOTAL / 50)) loadChunk(next).catch(() => {});
    }
    return true;
  } catch {
    if (token === requestId) $('num').textContent = '불러오기 실패. 다시 페이지를 선택하세요.';
    return false;
  } finally {
    if (token === requestId) $('view').setAttribute('aria-busy', 'false');
  }
}

function localDate() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
}

const wordbookKey = 'kordic.wordbook';
const koreanWordOrder = new Intl.Collator('ko');
let wordbookAlphabetical = false;
let wordbook = { date: '', words: [] };
try {
  const saved = JSON.parse(localStorage.getItem(wordbookKey));
  if (saved && Array.isArray(saved.words)) wordbook = saved;
} catch {}

function todayWords() {
  const date = localDate();
  if (wordbook.date !== date) wordbook = { date, words: [] };
  return wordbook.words;
}

function renderWordbook() {
  const words = todayWords();
  $('wordbookEmpty').hidden = words.length > 0;
  $('clearWordbook').hidden = words.length === 0;
  $('wordbookSort').hidden = words.length === 0;
  $('wordbookRecent').setAttribute('aria-pressed', !wordbookAlphabetical);
  $('wordbookAlphabetical').setAttribute('aria-pressed', wordbookAlphabetical);
  $('wordbookList').replaceChildren();
  const orderedWords = wordbookAlphabetical
    ? words.slice().sort((a, b) => koreanWordOrder.compare(a.word, b.word))
    : words;
  for (const { word, page, entry } of orderedWords) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'savedWord';
    button.textContent = word;
    button.onclick = async () => {
      if (!await openAt(page)) return;
      const rows = pages[page];
      const match = rows?.[entry]?.[0] === word ? entry : rows?.findIndex(row => row[0] === word);
      if (match === undefined || match < 0) return;
      const headword = $('view').querySelector('[data-entry="' + page + ',' + match + '"]');
      const article = headword?.closest('.entry');
      if (!article) return;
      article.classList.add('softHit');
      article.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'removeWord';
    remove.setAttribute('aria-label', word + ' 삭제');
    remove.textContent = '×';
    remove.onclick = () => {
      const current = todayWords();
      const index = current.findIndex(saved => saved.word === word);
      if (index >= 0) current.splice(index, 1);
      saveWordbook();
    };
    item.append(button, remove);
    $('wordbookList').append(item);
  }
}

function saveWordbook() {
  try { localStorage.setItem(wordbookKey, JSON.stringify(wordbook)); } catch {}
  renderWordbook();
}

$('clearWordbook').addEventListener('click', () => {
  todayWords().length = 0;
  saveWordbook();
});

$('wordbookRecent').addEventListener('click', () => {
  wordbookAlphabetical = false;
  renderWordbook();
});
$('wordbookAlphabetical').addEventListener('click', () => {
  wordbookAlphabetical = true;
  renderWordbook();
});

function remember(word, page, entry) {
  const words = todayWords();
  if (words.some(entry => entry.word === word)) return;
  words.unshift({ word, page, entry });
  saveWordbook();
}

$('view').addEventListener('click', event => {
  const button = event.target.closest('[data-entry]');
  if (!button) return;
  const [page, entry] = button.dataset.entry.split(',').map(Number);
  const word = pages[page][entry][0];
  if (!missionMode || word === target) {
    remember(word, page, entry);
    button.closest('.entry').classList.add(missionMode ? 'hit' : 'softHit');
    if (missionMode) $('task').textContent = '찾았습니다! ' + target;
  } else if (target) {
    $('task').textContent = '다시 찾아보세요: ' + target;
  }
});

function setMissionMode(active) {
  missionMode = active;
  target = null;
  $('missionMenu').setAttribute('aria-pressed', active);
  $('freeMenu').setAttribute('aria-pressed', !active);
  $('search').hidden = active;
  closed();
}

let missionRequest = 0;
async function mission() {
  setMissionMode(true);
  const token = ++missionRequest;
  $('task').textContent = '미션을 불러오는 중…';
  try {
    const words = await getIndex('missions');
    if (token !== missionRequest) return;
    target = words[Math.floor(Math.random() * words.length)];
    $('task').textContent = '찾을 낱말: ' + target;
  } catch {
    if (token === missionRequest) $('task').textContent = '미션을 불러오지 못했습니다. 다시 시도하세요.';
  }
}

function free() {
  missionRequest++;
  setMissionMode(false);
  $('task').textContent = '';
}

let searchRequest = 0;
$('search').addEventListener('submit', async event => {
  event.preventDefault();
  const query = $('q').value.trim();
  if (!query) return;
  const token = ++searchRequest;
  const pageRequest = requestId;
  try {
    const list = await getIndex('search');
    if (token !== searchRequest || pageRequest !== requestId) return;
    const result = list.find(row => row[0] === query) || list.find(row => row[0].startsWith(query));
    if (!result) {
      $('task').textContent = '수록된 낱말을 찾지 못했습니다.';
      return;
    }
    if (await openAt(result[1])) {
      remember(result[0], result[1]);
      $('task').textContent = '검색 결과: ' + result[0];
    }
  } catch {
    if (token === searchRequest && pageRequest === requestId) {
      $('task').textContent = '검색 색인을 불러오지 못했습니다. 다시 시도하세요.';
    }
  }
});

const orderSets = [
  Array.from('ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'),
  Array.from('ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'),
  ['받침 없음', ...Array.from('ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ')]
];
const modeNames = ['자음 순서', '모음 순서', '받침 순서'];
let orderMode = 0;
let orderCards = [];
let orderSelected = -1;
let orderDrag = null;
let orderStarted = null;
let orderElapsed = null;
let timer = null;
let orderFeedback = '';

function showActivity(activity) {
  const isOrder = activity === 'order';
  $('dictionaryArea').hidden = isOrder;
  $('dictionaryTools').hidden = isOrder;
  $('orderGame').hidden = !isOrder;
  $('dictionaryMenu').setAttribute('aria-pressed', !isOrder);
  $('orderMenu').setAttribute('aria-pressed', isOrder);
  if (isOrder && !orderCards.length) orderStart(0);
  if (!isOrder) renderWordbook();
}

function orderStart(mode) {
  clearInterval(timer);
  clearOrderDrag();
  orderMode = mode;
  orderCards = orderSets[mode].slice();
  do {
    for (let index = orderCards.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [orderCards[index], orderCards[other]] = [orderCards[other], orderCards[index]];
    }
  } while (orderCards.every((value, index) => value === orderSets[mode][index]));
  orderSelected = -1;
  orderStarted = null;
  orderElapsed = null;
  orderFeedback = '';
  orderDraw();
}

function updateTimer() {
  const elapsed = orderElapsed ?? (orderStarted === null ? 0 : performance.now() - orderStarted);
  const tenths = Math.floor(elapsed / 100);
  const minutes = String(Math.floor(tenths / 600)).padStart(2, '0');
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  $('orderTimer').textContent = minutes + ':' + seconds + '.' + tenths % 10;
}

function orderMove(from, to) {
  if (from === to || from < 0 || to < 0 || orderElapsed !== null) return;
  if (orderStarted === null) {
    orderStarted = performance.now();
    timer = setInterval(updateTimer, 100);
  }
  const [card] = orderCards.splice(from, 1);
  orderCards.splice(to, 0, card);
  orderSelected = -1;
  orderFeedback = '';
  orderDraw();
}

function orderChoose(index) {
  if (orderSelected >= 0 && orderSelected !== index) {
    orderMove(orderSelected, index);
  } else {
    orderSelected = orderSelected === index ? -1 : index;
    orderDraw();
  }
}

function clearOrderDrag() {
  if (!orderDrag) return;
  orderDrag.preview?.remove();
  orderDrag.source.classList.remove('dragSource');
  orderDrag.marker?.classList.remove('insertBefore', 'insertAfter');
  orderDrag = null;
}

function updateOrderDrag(event, drag) {
  const { clientX: x, clientY: y } = event;
  if (!drag.preview) {
    if (Math.hypot(x - drag.x, y - drag.y) <= 8) return;
    const bounds = drag.source.getBoundingClientRect();
    const preview = document.createElement('div');
    preview.className = drag.source.className + ' dragPreview';
    preview.setAttribute('aria-hidden', 'true');
    preview.append(drag.source.firstElementChild.cloneNode(true));
    preview.style.width = bounds.width + 'px';
    preview.style.height = bounds.height + 'px';
    document.body.append(preview);
    drag.preview = preview;
    drag.source.classList.add('dragSource');
  }
  drag.preview.style.left = x + 'px';
  drag.preview.style.top = y + 'px';
  drag.marker?.classList.remove('insertBefore', 'insertAfter');
  drag.marker = null;
  drag.destination = null;

  const grid = drag.source.parentElement;
  const bounds = grid.getBoundingClientRect();
  if (x < bounds.left - 12 || x > bounds.right + 12 ||
      y < bounds.top - 12 || y > bounds.bottom + 12) return;

  // Comparing the card rectangles also supports dropping directly into a gap.
  let closest = Infinity;
  let after = false;
  for (const card of grid.children) {
    const rect = card.getBoundingClientRect();
    const dx = Math.max(rect.left - x, x - rect.right, 0);
    const dy = Math.max(rect.top - y, y - rect.bottom, 0);
    const distance = dx * dx + 4 * dy * dy;
    if (distance >= closest) continue;
    closest = distance;
    drag.marker = card;
    after = x >= (rect.left + rect.right) / 2;
  }
  const boundary = Number(drag.marker.dataset.order) + Number(after);
  drag.destination = boundary - Number(drag.index < boundary);
  drag.marker.classList.add(after ? 'insertAfter' : 'insertBefore');
}

function drawGradeCircle(canvas) {
  const pen = canvas.getContext('2d');
  if (!pen) return;
  pen.scale(2, 2);
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  const circle = new Path2D('M 82 11 C 62 0 39 6 22 21 C 8 34 4 53 9 72 C 15 94 34 104 56 106 C 77 108 98 94 105 72 C 113 48 102 22 82 11 C 74 7 67 6 60 7');
  pen.strokeStyle = '#d62b24d9';
  pen.lineWidth = 4.8;
  pen.stroke(circle);
  pen.strokeStyle = '#ed533c95';
  pen.lineWidth = 1.1;
  pen.stroke(new Path2D('M 80 12 C 55 1 32 13 18 29 C 7 43 7 61 13 77 C 24 101 48 108 67 103 C 89 99 103 80 105 62 C 106 47 101 31 89 20'));
}

function orderDraw() {
  const complete = orderElapsed !== null;
  const focus = document.activeElement?.dataset.order;
  $('orderGame').innerHTML = '<div class="gameHead"><nav class="orderTabs" aria-label="문제 종류">' +
    modeNames.map((name, index) => '<button aria-pressed="' + (index === orderMode) +
      '" onclick="orderStart(' + index + ')">' + name + '</button>').join('') +
    '</nav><div class="timer"><span>' + (complete ? '완료 기록' : '경과 시간') +
    '</span><span id="orderTimer" role="timer"></span></div></div>' +
    '<p><span class="gradeAnchor">카드를' +
    (complete ? '<canvas class="gradeCircle" width="224" height="224" aria-hidden="true"></canvas>' : '') +
    '</span> 끌거나, 카드와 옮길 위치를 차례로 눌러 사전 순서로 배열하세요.</p>' +
    '<div class="ordergrid">' + orderCards.map((card, index) =>
      '<button data-order="' + index + '" class="ordercell' + (card.length > 1 ? ' emptyletter' : '') +
      '" aria-pressed="' + (index === orderSelected) + '" ' + (complete ? 'disabled' : '') +
      '><span>' + card + '</span></button>'
    ).join('') + '</div><div class="gameActions"><button id="checkOrder" onclick="orderCheck()" ' +
    (complete ? 'disabled' : '') + '>정답 확인</button><button onclick="orderStart(orderMode)">다시 섞기</button>' +
    '<p id="orderFeedback" role="status"></p></div>';
  $('orderGame').classList.toggle('complete', complete);
  $('orderFeedback').textContent = orderFeedback;
  updateTimer();
  if (complete) {
    drawGradeCircle($('orderGame').querySelector('.gradeCircle'));
    return;
  }
  if (focus !== undefined) document.querySelector('[data-order="' + focus + '"]')?.focus();
  for (const button of $('orderGame').querySelectorAll('[data-order]')) {
    const index = Number(button.dataset.order);
    button.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || orderDrag) return;
      orderDrag = { index, source: button, id: event.pointerId, x: event.clientX, y: event.clientY };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', event => {
      if (orderDrag?.id === event.pointerId) updateOrderDrag(event, orderDrag);
    });
    button.addEventListener('pointerup', event => {
      if (orderDrag?.id !== event.pointerId) return;
      const drag = orderDrag;
      updateOrderDrag(event, drag);
      clearOrderDrag();
      if (!drag.preview) orderChoose(index);
      else if (drag.destination !== null) orderMove(drag.index, drag.destination);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => {
        if (orderDrag?.id === event.pointerId) clearOrderDrag();
      });
    }
    button.addEventListener('click', event => {
      if (event.detail === 0) orderChoose(index);
    });
  }
}

function orderCheck() {
  if (orderElapsed !== null) return;
  if (!orderCards.every((card, index) => card === orderSets[orderMode][index])) {
    orderFeedback = '순서가 아직 맞지 않아요. 다시 확인해 보세요.';
    $('orderFeedback').textContent = orderFeedback;
    return;
  }
  orderElapsed = performance.now() - orderStarted;
  clearInterval(timer);
  orderSelected = -1;
  orderFeedback = modeNames[orderMode] + ' 맞히기 완료!';
  orderDraw();
}

closed();
renderWordbook();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) renderWordbook();
});
