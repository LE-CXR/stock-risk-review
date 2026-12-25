/* 股票市场风险与分析 · 复习站点逻辑（无依赖） */
(function () {
  const D = window.REVIEW_DATA;
  const L = D.lectures;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem("sra_" + k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("sra_" + k, JSON.stringify(v)); } catch (e) {} },
  };
  let done = new Set(store.get("done", []));
  let weak = new Set(store.get("weak", []));

  const state = { view: "home", cur: 0, search: "", quiz: null };

  // theme: ?theme=light|dark > localStorage > system
  (function initTheme(){
    const qp = new URLSearchParams(location.search).get("theme");
    const saved = store.get("theme", "");
    const t = qp || saved;
    if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
  })();
  function toggleTheme(){
    const cur = document.documentElement.dataset.theme ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    store.set("theme", next);
  }

  /* ---------- sidebar ---------- */
  function renderNav() {
    const q = state.search.trim().toLowerCase();
    const nav = $("#nav");
    nav.innerHTML = L.map((l, i) => {
      const hit = !q || matchLecture(l, q);
      const cls = ["nav-item", state.view === "lec" && state.cur === i ? "active" : "", done.has(l.n) ? "done" : "", hit ? "" : "hide"].join(" ");
      return `<div class="${cls}" data-i="${i}" style="${hit ? "" : "display:none"}">
        <span class="num">${l.n}</span><span class="t">${esc(l.title)}</span><span class="dot" title="已复习"></span></div>`;
    }).join("");
    nav.querySelectorAll(".nav-item").forEach((el) => el.addEventListener("click", () => go("lec", +el.dataset.i)));
  }
  function matchLecture(l, q) {
    const hay = [l.title, l.subtitle, ...(l.points || []), ...(l.terms || []).flatMap((t) => [t.t, t.d]),
      ...(l.formulas || []).flatMap((f) => [f.k, f.v, f.d || ""]), ...(l.traps || []), ...(l.quiz || []).flatMap((x) => [x.q, x.a])]
      .join(" ").toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  }

  /* ---------- progress ---------- */
  function renderProgress() {
    const n = [...done].length;
    $("#progLabel").textContent = `已复习 ${n} / ${L.length}`;
    $("#progBar").style.width = (n / L.length * 100) + "%";
    $("#pillStat").innerHTML = `<b>${L.length}</b> 讲 · <b>${L.reduce((a, b) => a + (b.quiz || []).length, 0)}</b> 道自测题 · <b>${L.reduce((a, b) => a + (b.points || []).length, 0)}</b> 条考点`;
  }

  /* ---------- views ---------- */
  function go(view, arg) {
    state.view = view;
    if (view === "lec") state.cur = Math.max(0, Math.min(L.length - 1, arg | 0));
    location.hash = view === "lec" ? `#l${state.cur + 1}` : (view === "home" ? "#" : "#" + view);
    render();
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  function render() {
    renderNav();
    renderProgress();
    const v = $("#view");
    if (state.view === "lec") { $("#viewTitle").textContent = `第 ${L[state.cur].n} 讲`; v.innerHTML = lecHTML(L[state.cur]); bindLec(); }
    else if (state.view === "cheat") { $("#viewTitle").textContent = "考前速查表"; v.innerHTML = cheatHTML(); }
    else if (state.view === "quiz") { $("#viewTitle").textContent = "随机自测"; v.innerHTML = quizHTML(); bindQuiz(); }
    else { $("#viewTitle").textContent = "总览"; v.innerHTML = homeHTML(); bindHome(); }
  }

  function homeHTML() {
    const q = state.search.trim().toLowerCase();
    const list = L.filter((l) => !q || matchLecture(l, q));
    const cards = list.map((l) => {
      const i = L.indexOf(l);
      return `<div class="card ${done.has(l.n) ? "done" : ""}" data-i="${i}">
        <div class="n">LECTURE ${String(l.n).padStart(2, "0")}</div>
        <h3>${esc(l.title)}</h3>
        <p>${esc(l.subtitle)}</p>
        <div class="tags"><span class="tag t-${esc(l.tag)}">${esc(l.tag)}</span>
          <span class="tag">${(l.points || []).length} 考点</span><span class="tag">${(l.quiz || []).length} 题</span>
          ${done.has(l.n) ? '<span class="chk">✓ 已复习</span>' : ""}</div></div>`;
    }).join("");
    const ex = (D.exam && !q) ? `<div style="background:var(--warn-soft);border:1px solid var(--line);border-radius:12px;padding:9px 14px;margin-bottom:14px;font-size:13px;line-height:1.7">
      <b>📝 考试信息</b>　${esc(D.exam.when)}　·　${esc(D.exam.open)}　·　${esc(D.exam.parts)}
      <span style="color:var(--muted)">　·　${esc(D.exam.note)}</span></div>` : "";
    return ex + `<div class="grid">${cards || '<p>没有匹配的内容。</p>'}</div>
      ${q ? "" : `<p style="margin-top:18px;color:var(--muted);font-size:12.5px">${esc(D.note)}　·　快捷键：← / → 切换讲，按 / 搜索。</p>`}`;
  }
  function bindHome() {
    document.querySelectorAll(".card").forEach((el) => el.addEventListener("click", () => go("lec", +el.dataset.i)));
  }

  function lecHTML(l) {
    const idx = L.indexOf(l);
    const formulas = (l.formulas || []).length ? `<div class="sec"><h4>公式</h4>${l.formulas.map((f) =>
      `<div class="formula"><span class="k">${esc(f.k)}</span><span class="v">${esc(f.v)}</span>${f.d ? `<span class="d">${esc(f.d)}</span>` : ""}</div>`).join("")}</div>` : "";
    const defs = (l.terms || []).length ? `<div class="sec"><h4>名词解释</h4><div class="defs">${l.terms.map((t) =>
      `<div class="def"><b>${esc(t.t)}</b><span>${esc(t.d)}</span></div>`).join("")}</div></div>` : "";
    const traps = (l.traps || []).length ? `<div class="sec"><h4>易错点</h4><ul class="traps">${l.traps.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : "";
    const quiz = (l.quiz || []).length ? `<div class="sec"><h4>自测（点击看答案）</h4>${l.quiz.map((x) =>
      `<details class="q"><summary>${esc(x.q)}</summary><div class="a">${esc(x.a)}</div></details>`).join("")}</div>` : "";
    return `<div class="lec">
      <div class="lec-head"><div class="badge">${l.n}</div>
        <div><h2>${esc(l.title)}</h2><div class="s">${esc(l.subtitle)} · <span class="tag t-${esc(l.tag)}">${esc(l.tag)}</span></div></div>
        <div class="lec-actions">
          <button class="btn ${done.has(l.n) ? "primary" : ""}" id="markDone">${done.has(l.n) ? "✓ 已复习" : "标记为已复习"}</button>
        </div></div>
      <div class="sec"><h4>核心考点</h4><ul class="points">${(l.points || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>
      ${formulas}${defs}${traps}${quiz}
      <div class="lec-foot">
        <button class="btn" id="prevLec" ${idx === 0 ? "disabled" : ""}>← 上一讲</button>
        <button class="btn" id="toQuizFromLec">自测这讲</button>
        <button class="btn" id="nextLec" ${idx === L.length - 1 ? "disabled" : ""}>下一讲 →</button>
      </div></div>`;
  }
  function bindLec() {
    const l = L[state.cur];
    $("#markDone").addEventListener("click", () => {
      if (done.has(l.n)) done.delete(l.n); else done.add(l.n);
      store.set("done", [...done]); render();
    });
    $("#prevLec")?.addEventListener("click", () => go("lec", state.cur - 1));
    $("#nextLec")?.addEventListener("click", () => go("lec", state.cur + 1));
    $("#toQuizFromLec").addEventListener("click", () => { state.quiz = buildQuiz([l]); go("quiz"); });
  }

  function cheatHTML() {
    const c = D.cheatsheet;
    const rows = (arr, fn) => arr.map(fn).join("");
    return `<div class="cheat">
      <h3>🔢 必记数字</h3>
      <table><thead><tr><th style="width:160px">时间 / 数字</th><th>事件 / 含义</th></tr></thead><tbody>
        ${rows(c.numbers, (x) => `<tr><td class="k">${esc(x.k)}</td><td>${esc(x.d)}</td></tr>`)}</tbody></table>
      <h3>📐 制度与规则</h3>
      <table><thead><tr><th style="width:130px">项目</th><th>规则</th></tr></thead><tbody>
        ${rows(c.rules, (x) => `<tr><td class="k">${esc(x.k)}</td><td>${esc(x.d)}</td></tr>`)}</tbody></table>
      <h3>🧮 公式总表</h3>
      <table><thead><tr><th style="width:130px">名称</th><th>公式</th></tr></thead><tbody>
        ${rows(c.formulas, (x) => `<tr><td class="k">${esc(x.k)}</td><td class="v">${esc(x.v)}</td></tr>`)}</tbody></table>
      <h3>⚠️ 最容易错</h3>
      <ul class="traps">${c.traps.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    </div>`;
  }

  /* ---------- quiz mode ---------- */
  function buildQuiz(lecs) {
    const pool = [];
    lecs.forEach((l) => (l.quiz || []).forEach((q) => pool.push({ lec: l.n, title: l.title, q: q.q, a: q.a, id: l.n + ":" + q.q })));
    // shuffle
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return { pool, i: 0, shown: false, correct: 0, wrong: 0 };
  }
  function quizHTML() {
    if (!state.quiz) state.quiz = buildQuiz(L);
    const qz = state.quiz;
    if (!qz.pool.length) return "<p>没有题目。</p>";
    const item = qz.pool[qz.i];
    return `<div class="quizbox">
      <div class="meta"><span>第 ${qz.i + 1} / ${qz.pool.length} 题 · 来自第 ${item.lec} 讲 ${esc(item.title)}</span><span>会 ${qz.correct} · 不会 ${qz.wrong}</span></div>
      <div class="qtext">${esc(item.q)}</div>
      <div class="atext ${qz.shown ? "show" : ""}">${esc(item.a)}</div>
      <div class="actions">
        <button class="btn primary" id="reveal">${qz.shown ? "收起答案" : "显示答案"}</button>
        <button class="btn" id="knew">我会了</button>
        <button class="btn" id="nope">不熟，收回题库</button>
        <button class="btn" id="nextQ">下一题 →</button>
      </div>
      <div class="quizfoot">不熟的题会记在浏览器里，下次打开仍在。题库共 ${qz.pool.length} 题。</div>
    </div>`;
  }
  function bindQuiz() {
    const qz = state.quiz;
    $("#reveal").addEventListener("click", () => { qz.shown = !qz.shown; $("#view").innerHTML = quizHTML(); bindQuiz(); });
    $("#knew").addEventListener("click", () => { qz.correct++; weak.delete(qz.pool[qz.i].id); store.set("weak", [...weak]); next(); });
    $("#nope").addEventListener("click", () => { qz.wrong++; weak.add(qz.pool[qz.i].id); store.set("weak", [...weak]); qz.shown = true; $("#view").innerHTML = quizHTML(); bindQuiz(); });
    $("#nextQ").addEventListener("click", next);
    function next() { qz.i = (qz.i + 1) % qz.pool.length; qz.shown = false; $("#view").innerHTML = quizHTML(); bindQuiz(); }
  }

  /* ---------- events ---------- */
  $("#q").addEventListener("input", (e) => {
    state.search = e.target.value;
    if (state.view !== "home") { state.view = "home"; }
    render();
  });
  $("#toCheat").addEventListener("click", () => go("cheat"));
  $("#toQuiz").addEventListener("click", () => { state.quiz = buildQuiz(L); go("quiz"); });
  $("#printBtn").addEventListener("click", () => window.print());
  $("#themeBtn").addEventListener("click", toggleTheme);

  document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) { if (e.key === "Escape") t.blur(); return; }
    if (e.key === "/") { e.preventDefault(); $("#q").focus(); return; }
    if (state.view === "lec") {
      if (e.key === "ArrowRight") go("lec", state.cur + 1);
      if (e.key === "ArrowLeft") go("lec", state.cur - 1);
    }
  });

  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (/^l\d+$/.test(h)) { state.view = "lec"; state.cur = Math.min(L.length - 1, Math.max(0, +h.slice(1) - 1)); }
    else if (h === "cheat") state.view = "cheat";
    else if (h === "quiz") state.view = "quiz";
    else state.view = "home";
    render();
  });

  // init from hash
  (function init() {
    const h = location.hash.slice(1);
    if (/^l\d+$/.test(h)) { state.view = "lec"; state.cur = Math.min(L.length - 1, Math.max(0, +h.slice(1) - 1)); }
    else if (h === "cheat") state.view = "cheat";
    else if (h === "quiz") state.view = "quiz";
    render();
  })();
})();
