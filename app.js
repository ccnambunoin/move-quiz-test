/* 1분 움직이고 문제 풀기 (시험판)
   기록은 이 휴대폰 안에만 저장하고, 밖으로 보내는 정보는 없습니다. */
(function () {
  'use strict';

  var S = SETTINGS;
  var app = document.getElementById('app');
  var live = document.getElementById('live');
  var asked = new URLSearchParams(location.search).get('e');
  var eventKey = Object.prototype.hasOwnProperty.call(S.행사, asked) ? asked : S.기본행사;
  var event = S.행사[eventKey];
  var cleanup = null;      // 화면을 떠날 때 멈출 것(타이머, 센서)
  var shownAt = 0;         // 화면이 바뀐 때. 두 번 누름을 막는 데 쓴다
  var leftHome = false;    // 뒤로 가기 단추로 첫 화면에 돌아오게 하는 표시

  /* ---------- 화면 만들기 ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function button(text, cls, onClick) {
    var b = el('button', 'btn ' + (cls || ''), text);
    b.type = 'button';
    // 화면이 바뀌고 0.7초 안에 누른 것은 앞 화면에서 두 번 누른 것으로 보고 넘긴다.
    b.addEventListener('click', function () {
      if (performance.now() - shownAt > 700) onClick();
    });
    return b;
  }
  function screen(moving) {
    if (cleanup) { cleanup(); cleanup = null; }
    document.body.className = moving ? 'moving' : '';
    app.textContent = '';
    shownAt = performance.now();
    window.scrollTo(0, 0);
    if (!leftHome) { history.pushState({ inside: true }, ''); leftHome = true; }
  }
  function title(text, cls) {
    var h = el('h1', cls || '', text);
    h.tabIndex = -1;
    app.appendChild(h);
    h.focus({ preventScroll: true });
    return h;
  }
  function say(text) { live.textContent = text; }

  window.addEventListener('popstate', function () { leftHome = false; showHome(); });
  function goHome() { if (leftHome) history.back(); else showHome(); }

  /* ---------- 날짜와 참여 기록 ---------- */
  var KEY = 'move-quiz-days';
  var memory = [];
  var canSave = true;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function readDays() {
    if (!canSave) return memory;
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(v) ? v.filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }) : [];
    } catch (err) { return memory; }
  }
  function writeDays(days) {
    memory = days;
    try { localStorage.setItem(KEY, JSON.stringify(days)); } catch (err) { canSave = false; }
  }
  function recordToday() {
    var days = readDays().slice();
    if (days.indexOf(today()) < 0) { days.push(today()); days.sort(); writeDays(days); }
    return days;
  }
  function dayBoxes(days) {
    var ul = el('ul', 'days');
    var recent = days.slice(-S.목표일수);
    for (var i = 0; i < S.목표일수; i++) {
      var li = el('li');
      if (recent[i]) {
        li.className = 'done';
        li.textContent = Number(recent[i].slice(5, 7)) + '/' + Number(recent[i].slice(8, 10));
      } else {
        li.textContent = (i + 1) + '일';
      }
      ul.appendChild(li);
    }
    return ul;
  }

  /* ---------- 그림 ---------- */
  var SVG = 'http://www.w3.org/2000/svg';
  function clock() {
    var box = el('div', 'clock');
    var svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'ticks');
    svg.setAttribute('viewBox', '0 0 300 300');
    svg.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 60; i++) {
      var a = (i * 6 - 90) * Math.PI / 180;
      var inner = i % 5 === 0 ? 118 : 128;
      var l = document.createElementNS(SVG, 'line');
      l.setAttribute('x1', 150 + inner * Math.cos(a));
      l.setAttribute('y1', 150 + inner * Math.sin(a));
      l.setAttribute('x2', 150 + 144 * Math.cos(a));
      l.setAttribute('y2', 150 + 144 * Math.sin(a));
      svg.appendChild(l);
    }
    box.appendChild(svg);
    var face = el('div', 'face');
    box.appendChild(face);
    return {
      box: box,
      face: face,
      fill: function (ratio) {
        var n = Math.round(ratio * 60);
        for (var k = 0; k < 60; k++) svg.children[k].setAttribute('class', k < n ? 'on' : '');
      }
    };
  }

  // 의자에 앉은 옆모습. 움직임 이름에 따라 팔이나 다리만 움직인다.
  function figure(name) {
    var arm = name === 'phone'
      ? '<g class="arm"><path class="limb" d="M84 76 L108 98 L134 86"/><rect class="phone" x="130" y="62" width="15" height="29" rx="3"/></g>'
      : name === 'arm'
        ? '<g class="arm"><path class="limb" d="M84 76 L142 76"/></g>'
        : '<path class="limb" d="M84 76 L92 104 L114 108"/>';
    var backLeg = name === 'knee'
      ? '<g class="leg-back"><path class="limb back-limb" d="M84 118 L128 118 L128 164 L146 164"/></g>' : '';
    var box = el('div', 'figure fig-' + name);
    box.innerHTML =
      '<svg viewBox="30 14 140 172" width="100%" height="100%" aria-hidden="true">' +
      '<path class="chair" d="M60 74 L60 176 M60 134 L108 134 L108 176"/>' +
      backLeg +
      '<g class="leg"><path class="limb" d="M84 118 L128 118"/><g class="lower">' +
      '<g class="shin"><path class="limb" d="M128 118 L128 162"/></g>' +
      '<g class="foot"><path class="limb" d="M128 166 L148 166"/></g></g></g>' +
      '<path class="body-line" d="M84 76 L84 116"/><circle class="head" cx="86" cy="42" r="17"/>' +
      arm + '</svg>';
    return box;
  }

  /* ---------- 움직임 세기 ----------
     중력은 천천히 따라가는 평균으로 빼고, 가장 크게 움직이는 방향을 찾아
     그 방향으로 한 번 갔다 오면 1회로 센다.
     3초에 한 번 정도의 느린 움직임까지 세고, 손떨림은 세지 않도록 맞춘 값이다. */
  function makeCounter(onHit) {
    var slow = null, half = [0, 0, 0], quick = [0, 0, 0];
    var dir = [0.577, 0.577, 0.577];                 // 움직이는 방향
    var cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    var ready = true, lastHit = -1000, lastTime = 0;
    return function (e) {
      var a = e.accelerationIncludingGravity;
      if (!a || typeof a.x !== 'number' || typeof a.y !== 'number' || typeof a.z !== 'number') return false;
      var now = performance.now();
      var v = [a.x, a.y, a.z], i, j;
      if (!slow) { slow = v; lastTime = now; return true; }
      var dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.2);
      lastTime = now;
      var kSlow = dt / (1 + dt), kQuick = dt / (0.08 + dt), kCov = dt / (1.5 + dt);
      for (i = 0; i < 3; i++) {
        slow[i] += kSlow * (v[i] - slow[i]);
        half[i] += kQuick * (v[i] - slow[i] - half[i]);   // 떨림을 두 번 걸러낸다
        quick[i] += kQuick * (half[i] - quick[i]);
      }
      var next = [0, 0, 0], size = 0;
      for (i = 0; i < 3; i++) {
        for (j = 0; j < 3; j++) {
          cov[i][j] += kCov * (quick[i] * quick[j] - cov[i][j]);
          next[i] += cov[i][j] * dir[j];
        }
        size += next[i] * next[i];
      }
      size = Math.sqrt(size);
      if (size > 1e-6) for (i = 0; i < 3; i++) dir[i] = next[i] / size;
      var along = quick[0] * dir[0] + quick[1] * dir[1] + quick[2] * dir[2];
      if (along < -0.15) ready = true;
      if (ready && along > 0.4 && now - lastHit > 350) {
        ready = false;
        lastHit = now;
        onHit();
      }
      return true;
    };
  }
  function mustAsk() {
    return typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
  }
  // 아이폰은 단추를 누른 바로 그때 허용을 물어야 한다.
  function askSensor() {
    if (typeof DeviceMotionEvent === 'undefined') return Promise.resolve('없음');
    if (!mustAsk()) return Promise.resolve('허용');
    return DeviceMotionEvent.requestPermission().then(
      function (r) { return r === 'granted' ? '허용' : '거부'; },
      function () { return '거부'; });
  }

  /* ---------- 첫 화면 ---------- */
  function showHome() {
    if (cleanup) { cleanup(); cleanup = null; }
    document.body.className = '';
    app.textContent = '';
    window.scrollTo(0, 0);
    var days = readDays();

    var cover = el('div', 'cover');
    var c = clock();
    c.fill(0.25);
    c.face.appendChild(figure('phone'));
    cover.appendChild(c.box);
    var h = el('h1', '', '1분 움직이고');
    h.appendChild(document.createElement('br'));
    h.appendChild(document.createTextNode('문제 3개 풀기'));
    cover.appendChild(h);
    app.appendChild(cover);

    app.appendChild(button('시작하기', 'btn-main', showReady));
    app.appendChild(el('p', '', '이름과 전화번호는 묻지 않습니다.'));
    app.appendChild(el('h2', '', days.length ? '지금까지 ' + days.length + '일 참여했습니다' : '참여한 날이 여기에 표시됩니다'));
    app.appendChild(dayBoxes(days));
    var foot = el('div', 'push');
    foot.appendChild(el('p', 'small', '이번 문제: ' + event.주제));
    foot.appendChild(el('p', 'small', '후원 업종 예시: ' + event.업종));
    var staff = el('button', 'text-link', '직원용 설정');
    staff.type = 'button';
    staff.addEventListener('click', showStaff);
    foot.appendChild(staff);
    app.appendChild(foot);
  }

  /* ---------- 준비 화면 ---------- */
  function showReady() {
    screen();
    title('의자에 앉아 주세요');
    var pic = el('div');
    pic.appendChild(figure('phone'));
    pic.className = 'ready-pic';
    app.appendChild(pic);
    app.appendChild(el('p', 'lead', '바퀴 없는 의자에 앉아 휴대폰을 두 손으로 잡고 위아래로 천천히 움직입니다.'));
    app.appendChild(el('p', '', '가슴이나 어깨가 아프거나 어지러우면 바로 멈추세요.'));
    if (mustAsk()) app.appendChild(el('p', '', '휴대폰이 물어보면 「허용」을 누르세요.'));
    var box = el('div', 'stack push');
    var start = button('1분 움직이기', 'btn-main', function () {
      start.disabled = true;
      askSensor().then(function (r) { if (r === '허용') showMove();
        else showGym(r === '거부' ? '움직임 허용이 꺼져 있어 체조로 합니다. ' + PUT_DOWN : NO_SENSOR);
      });
    });
    box.appendChild(start);
    box.appendChild(button('휴대폰 없이 체조하기', '', function () { showGym(PUT_DOWN); }));
    app.appendChild(box);
  }

  // 화면이 보이는 동안만 시간이 간다.
  function runTimer(seconds, onTick, onEnd) {
    var passed = 0, last = performance.now(), lock = null, stopped = false;
    // 화면이 저절로 꺼지지 않게 한다. 다른 앱에 다녀오면 다시 건다.
    function keepOn() {
      if (!navigator.wakeLock || document.hidden) return;
      navigator.wakeLock.request('screen').then(function (l) {
        if (stopped) l.release(); else lock = l;
      }, function () {});
    }
    keepOn();
    document.addEventListener('visibilitychange', keepOn);
    var id = setInterval(function () {
      var now = performance.now();
      if (!document.hidden) passed += Math.min(now - last, 300) / 1000;
      last = now;
      onTick(Math.min(passed, seconds));
      if (passed >= seconds) onEnd();
    }, 100);
    return function () {
      stopped = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', keepOn);
      if (lock) lock.release().catch(function () {});
    };
  }

  /* ---------- 1분 움직이기 ---------- */
  function showMove() {
    screen(true);
    title('위아래로 천천히 움직이세요', 'question');
    var c = clock();
    var number = el('div', 'count', '0');
    c.face.appendChild(number);
    c.face.appendChild(el('div', 'count-unit', '회'));
    app.appendChild(c.box);
    var remain = el('p', 'remain', '준비 중입니다');
    var hint = el('p', '', '');
    app.appendChild(remain);
    app.appendChild(hint);
    var foot = el('div', 'push');
    foot.appendChild(button('그만하기', '', finish));
    app.appendChild(foot);

    var count = 0, lastMove = 0, ratio = 0, stopTimer = null, waiting;
    var feed = makeCounter(function () {
      if (!stopTimer || count >= S.최대횟수) return;
      count++;
      lastMove = performance.now();
      number.textContent = count;
      number.classList.remove('bump');
      void number.offsetWidth;
      number.classList.add('bump');
    });
    function onMotion(e) {
      if (!feed(e)) return;
      if (!stopTimer) begin();
    }
    function begin() {
      clearTimeout(waiting);
      lastMove = performance.now();
      stopTimer = runTimer(S.움직이는시간, function (t) {
        ratio = t / S.움직이는시간;
        c.fill(ratio);
        remain.textContent = '남은 시간 ' + Math.ceil(S.움직이는시간 - t) + '초';
        hint.textContent = count >= S.최대횟수 ? '충분히 움직였습니다. 이제 쉬셔도 됩니다.'
          : performance.now() - lastMove > 8000 ? '조금 더 빨리 움직여 보세요.' : '';
      }, finish);
    }
    function finish() {
      showResult('움직이기를 마쳤습니다', count, ratio);
    }
    window.addEventListener('devicemotion', onMotion);
    // 4초 안에 센서 신호가 없으면 체조로 바꾼다.
    waiting = setTimeout(function () { showGym(NO_SENSOR); }, 4000);
    cleanup = function () {
      clearTimeout(waiting);
      window.removeEventListener('devicemotion', onMotion);
      if (stopTimer) stopTimer();
    };
  }

  /* ---------- 체조 ---------- */
  var MOVES = [
    ['arm', '팔을 앞으로 올렸다 내리세요'],
    ['knee', '무릎을 번갈아 올리세요'],
    ['heel', '발뒤꿈치를 들었다 내리세요'],
    ['kick', '다리를 앞으로 폈다 내리세요']
  ];
  var PUT_DOWN = '휴대폰을 내려놓고 그림을 따라 하세요.';
  var NO_SENSOR = '이 휴대폰은 움직임을 셀 수 없어 체조로 합니다. ' + PUT_DOWN;
  function showGym(note) {
    screen(true);
    var h = title(MOVES[0][1], 'question gym-title');
    var c = clock();
    app.appendChild(c.box);
    var remain = el('p', 'remain', '');
    app.appendChild(remain);
    app.appendChild(el('p', '', note));
    var foot = el('div', 'push');
    foot.appendChild(button('그만하기', '', finish));
    app.appendChild(foot);
    var shown = -1;
    function tick(t) {
      var i = Math.min(MOVES.length - 1, Math.floor(t / (S.움직이는시간 / MOVES.length)));
      if (i !== shown) {
        if (shown >= 0) say(MOVES[i][1]);
        shown = i;
        h.textContent = MOVES[i][1];
        c.face.textContent = '';
        c.face.appendChild(figure(MOVES[i][0]));
      }
      c.fill(t / S.움직이는시간);
      remain.textContent = '남은 시간 ' + Math.ceil(S.움직이는시간 - t) + '초';
    }
    function finish() { showResult('체조를 마쳤습니다'); }
    tick(0);
    // 휴대폰을 내려놓을 시간을 준 뒤 시작한다.
    var stop = runTimer(S.체조준비시간, function (t) {
      remain.textContent = Math.max(1, Math.ceil(S.체조준비시간 - t)) + '초 뒤에 시작합니다';
    }, function () {
      stop();
      stop = runTimer(S.움직이는시간, tick, finish);
    });
    cleanup = function () { stop(); };
  }

  /* ---------- 움직이기 결과 ---------- */
  function showResult(text, count, ratio) {
    screen();
    if (navigator.vibrate) { try { navigator.vibrate(200); } catch (err) { /* 진동 없는 기기 */ } }
    title(text);
    if (count !== undefined) {
      var c = clock();
      c.fill(ratio);
      c.face.appendChild(el('div', 'count', String(count)));
      c.face.appendChild(el('div', 'count-unit', '회'));
      c.box.classList.add('clock-small');
      app.appendChild(c.box);
    }
    app.appendChild(el('p', 'lead', '잠시 숨을 고르고 문제를 풀어 보세요.'));
    if (count !== undefined) app.appendChild(el('p', 'small', '횟수는 휴대폰마다 조금씩 다를 수 있습니다.'));
    var foot = el('div', 'push');
    foot.appendChild(button('문제 풀기', 'btn-main', function () { showQuestion(todayQuestions(), 0); }));
    app.appendChild(foot);
  }

  /* ---------- 문제 ---------- */
  function todayQuestions() {
    // 오늘을 뺀 참여 일수로 골라, 참여할 때마다 다른 문제가 나오게 한다.
    var n = readDays().filter(function (d) { return d !== today(); }).length, list = event.문제;
    return [
      list[(n * 2) % list.length],
      list[(n * 2 + 1) % list.length],
      S.공통문제[n % S.공통문제.length]
    ];
  }
  function showQuestion(list, i) {
    var q = list[i];
    screen();
    app.appendChild(el('p', 'small', '문제 ' + list.length + '개 중 ' + (i + 1) + '번째'));
    title(q.질문, 'question');
    var box = el('div', 'stack');
    q.보기.forEach(function (text, k) {
      box.appendChild(button(text, 'choice', function () { answer(k); }));
    });
    app.appendChild(box);

    function answer(k) {
      Array.prototype.forEach.call(box.children, function (b, n) {
        b.disabled = true;
        b.classList.add(n === q.정답 ? 'is-answer' : 'is-rest');
      });
      var note = el('div', 'answer-note');
      note.tabIndex = -1;
      note.appendChild(el('p', 'verdict', k === q.정답 ? '맞았습니다' : '정답은 「' + q.보기[q.정답] + '」입니다'));
      note.appendChild(el('p', 'lead', q.설명));
      app.appendChild(note);
      var last = i === list.length - 1;
      var next = button(last ? '마치기' : '다음 문제', 'btn-main', function () {
        if (last) showEnd(); else showQuestion(list, i + 1);
      });
      app.appendChild(next);
      shownAt = performance.now();
      note.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'end' });
    }
  }

  /* ---------- 마침 ---------- */
  function showEnd() {
    var days = recordToday();
    screen();
    title('오늘 참여를 마쳤습니다');
    app.appendChild(el('p', 'lead', '지금까지 ' + days.length + '일 참여했습니다.'));
    app.appendChild(dayBoxes(days));
    app.appendChild(el('p', '', days.length >= S.목표일수
      ? '목표한 ' + S.목표일수 + '일을 채웠습니다.'
      : S.목표일수 + '일 참여가 목표입니다. 하루에 한 번만 기록됩니다.'));
    if (!canSave) app.appendChild(el('p', '', '이 휴대폰에는 기록이 저장되지 않습니다. 직원에게 말씀해 주세요.'));
    var foot = el('div', 'push');
    foot.appendChild(button('처음 화면으로', 'btn-main', goHome));
    app.appendChild(foot);
  }

  /* ---------- 직원용 설정 ---------- */
  function browserName() {
    var u = navigator.userAgent;
    var os = /Android ([\d.]+)/.exec(u) ? '안드로이드 ' + /Android ([\d.]+)/.exec(u)[1]
      : /(iPhone|iPad).*OS (\d+)/.exec(u) ? '아이폰 iOS ' + /OS (\d+)/.exec(u)[1] : '컴퓨터';
    var app = /KAKAOTALK/i.test(u) ? '카카오톡 안' : /SamsungBrowser/.test(u) ? '삼성 인터넷'
      : /NAVER/.test(u) ? '네이버 앱 안' : /Edg/.test(u) ? '엣지' : /CriOS|Chrome/.test(u) ? '크롬'
      : /Safari/.test(u) ? '사파리' : '기타';
    return os + ', ' + app;
  }
  function staffBlock(heading, note) {
    var s = el('section', 'staff-block');
    s.appendChild(el('h2', '', heading));
    if (note) s.appendChild(el('p', 'small', note));
    app.appendChild(s);
    return s;
  }
  function showStaff() {
    screen();
    title('직원용 설정');

    var s1 = staffBlock('후원 업종 바꾸기', '업종을 바꾸면 문제와 주소가 함께 바뀝니다. 바뀐 주소로 큐알을 만들면 그 업종으로 열립니다.');
    Object.keys(S.행사).forEach(function (k) {
      var a = el('a', 'btn', S.행사[k].업종 + ': ' + S.행사[k].주제);
      a.href = '?e=' + encodeURIComponent(k);
      if (k === eventKey) a.setAttribute('aria-current', 'true');
      s1.appendChild(a);
    });

    var s2 = staffBlock('움직임 센서 확인', '단추를 누르고 5초 동안 휴대폰을 위아래로 움직이세요.');
    var report = el('p', 'report');
    report.setAttribute('role', 'status');
    report.hidden = true;
    var copy = button('확인 결과 복사', '', function () {
      copyText(report.textContent).then(function (ok) { copy.textContent = ok ? '복사했습니다' : '글을 길게 눌러 복사하세요'; });
    });
    copy.hidden = true;
    var check = button('5초 확인 시작', '', function () {
      check.disabled = true;
      copy.hidden = true;
      copy.textContent = '확인 결과 복사';
      askSensor().then(function (permission) {
        var signals = 0, moves = 0;
        var feed = makeCounter(function () { moves++; });
        function on(e) { if (feed(e)) signals++; }
        window.addEventListener('devicemotion', on);
        report.hidden = false;
        report.textContent = '확인하고 있습니다. 휴대폰을 움직이세요.';
        var t = setTimeout(function () {
          window.removeEventListener('devicemotion', on);
          cleanup = null;
          report.textContent = (signals ? '센서가 작동합니다' : '센서가 작동하지 않습니다') + '\n' + browserName() +
            '\n센서 허용: ' + permission + '\n신호: 1초에 ' + Math.round(signals / 5) + '번\n움직임: ' + moves + '회';
          check.disabled = false;
          check.textContent = '다시 확인';
          copy.hidden = false;
        }, 5000);
        cleanup = function () { clearTimeout(t); window.removeEventListener('devicemotion', on); };
      });
    });
    s2.appendChild(check);
    s2.appendChild(report);
    s2.appendChild(copy);

    var s3 = staffBlock('참여 기록 지우기', '이 휴대폰에 저장된 참여 날짜만 지웁니다. 되돌릴 수 없습니다.');
    // 지우기는 처음 누른 단추와 다른 자리에 두어 잘못 누르지 않게 한다.
    var clear = button('참여 기록 지우기', '', function () { ask(true); });
    var cancel = button('지우지 않기', '', function () { ask(false); });
    var really = button('지우기', '', function () {
      writeDays([]);
      ask(false);
      clear.textContent = '지웠습니다';
      clear.disabled = true;
    });
    function ask(on) { clear.hidden = on; cancel.hidden = !on; really.hidden = !on; shownAt = performance.now(); }
    s3.appendChild(clear);
    s3.appendChild(cancel);
    s3.appendChild(really);
    ask(false);

    app.appendChild(button('처음 화면으로', 'btn-main', goHome));
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
    }
    return Promise.resolve(false);
  }

  showHome();
})();
