/* 每日校招信息网站版 · 公共脚本
 * 首页与每日独立页面共用：ECharts 渲染、岗位筛选/搜索、截止天数徽章、导航/日期切换。
 * 图表数据来源优先 <script id="site-data" type="application/json">，独立页使用 data.js（window.SITE_DATA）；
 * 岗位列表数据来源 jobs-data.js（window.JOBS_DATA，jobs.html 由 JS 渲染表格）。
 */
(function () {
  "use strict";
  /* 数据源：模板静态化后无内嵌 site-data，统一从 data.js（window.SITE_DATA）消费。
   * home：SITE_DATA（stats/chart）；daily：SITE_DATA.date_stats[date]；
   * jobs：window.JOBS_DATA；recdata/daily 推荐：window.REC_DATA。 */
  var DATA = window.SITE_DATA || {};
  var PAGE = window.PAGE || {};
  if (!PAGE.type) {
    /* 每日独立页为静态模板副本，日期从 URL（daily/YYYY-MM-DD.html）推断 */
    var _pm = (window.location.pathname || "").match(/daily\/(20\d\d-\d\d-\d\d)\.html$/);
    if (_pm) PAGE = { type: "daily", date: _pm[1] };
    else PAGE = { type: "home" };
  }

  /* ---------- 工具 ---------- */
  function escH(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function parseYMD(s) {
    var p = String(s).split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function today0() {
    var t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }
  function daysUntil(s) {
    var d = parseYMD(s), t = today0();
    return Math.ceil((d.getTime() - t.getTime()) / 86400000);
  }

  /* ---------- 岗位表格 JS 渲染（jobs.html / 每日页共用 jobs-data.js） ---------- */
  function renderJobsFromData(date) {
    var tb = document.getElementById("jobs");
    if (!tb || !window.JOBS_DATA) return;
    var tbody = tb.querySelector("tbody");
    if (!tbody) return;
    var data = window.JOBS_DATA || [];
    if (date) {
      var tmp = [];
      for (var _k = 0; _k < data.length; _k++) {
        if (data[_k].fd === date) tmp.push(data[_k]);
      }
      data = tmp;
    }
    if (!data.length) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="10">当日暂无岗位数据</td></tr>';
      return;
    }
    var out = [];
    for (var i = 0; i < data.length; i++) {
      var j = data[i];
      var t = j.tu
        ? '<a href="' + escH(j.tu) + '" target="_blank" rel="noopener">' + escH(j.t) + '</a>'
        : escH(j.t);
      var src = j.su
        ? '<a href="' + escH(j.su) + '" target="_blank" rel="noopener" class="lnk">' + escH(j.src) + '</a>'
        : (j.src ? '<span class="lnk">' + escH(j.src) + '</span>' : '<span class="muted">—</span>');
      var ana = "";
      if (j.ap) {
        var ah = escH(j.ap) + (j.aa ? "#" + escH(j.aa) : "");
        if (j.sm) {
          ana = '<span class="ana-cell"><span class="ana-sum">' + escH(j.sm) + '</span>'
              + '<a href="' + ah + '" target="_blank" rel="noopener" class="lnk ana">分析</a></span>';
        } else {
          ana = '<a href="' + ah + '" target="_blank" rel="noopener" class="lnk ana">分析</a>';
        }
      } else {
        ana = '<span class="muted">—</span>';
      }
      var dl = j.dl ? escH(j.dl) : "—";
      out.push(
        '<tr data-date="' + escH(j.d) + '" data-sector="' + escH(j.s) + '" data-dir="' + escH(j.dir)
        + '" data-edu="' + escH(j.edu) + '" data-text="' + escH(j.txt) + '"'
        + (j.dlx ? ' data-deadline="' + escH(j.dlx) + '"' : "") + ">"
        + '<td class="c-date" data-label="发布时间">' + escH(j.d) + "</td>"
        + '<td data-label="板块"><span class="tag tag-' + escH(j.scls) + '">' + escH(j.s) + "</span></td>"
        + '<td class="c-company" data-label="公司名称"><a class="lnk c-co-link" href="units/unit.html?co=' + encodeURIComponent(j.co) + '">' + escH(j.co) + "</a></td>"
        + '<td class="c-title" data-label="岗位名称">' + t + "</td>"
        + '<td data-label="方向"><span class="tag tag-dir">' + escH(j.dir) + "</span></td>"
        + '<td class="c-loc" data-label="工作地点">' + escH(j.loc) + "</td>"
        + '<td data-label="学历要求">' + escH(j.edu) + "</td>"
        + '<td class="c-ddl" data-label="网申截止">' + dl + "</td>"
        + '<td class="c-src" data-label="信息来源">' + src + "</td>"
        + '<td data-label="适配分析">' + ana + "</td></tr>"
      );
    }
    tbody.innerHTML = out.join("");
  }

  /* ---------- 模板静态化后的数据驱动渲染：KPI / 日期导航 / 筛选 / 推荐 / 页脚 ---------- */
  function pct2(n, total) {
    return total ? (n / total * 100).toFixed(2) + "%" : "0.00%";
  }
  function kpiCards(st) {
    var total = st.total || 0;
    var soe = (st.sector_dist && st.sector_dist["央国企"]) || 0;
    var big = (st.sector_dist && st.sector_dist["大厂"]) || 0;
    var algo = (st.dir_dist && st.dir_dist["算法/AI/大模型"]) || 0;
    var master = (st.edu_dist && st.edu_dist["硕士及以上"]) || 0;
    var link = function (href, inner) {
      return '<a class="kpi-link" href="' + href + '">' + inner + "</a>";
    };
    var cards = [
      ["累计岗位", link("units/index.html", '<span class="kpi-val">' + total + "</span>"), "全部日期岗位记录合计，点击查看单位汇总"],
      ["覆盖单位", link("units/index.html", '<span class="kpi-val">' + (st.companies || 0) + "</span>"), "按公司名称去重，点击查看单位汇总"],
      ["央国企岗位", link("units/index.html?sec=" + encodeURIComponent("央国企"), '<span class="kpi-val">' + soe + "</span>") + '<span class="kpi-pct">' + pct2(soe, total) + "</span>", "央企/国企/银行系，点击按性质筛选"],
      ["大厂岗位", link("units/index.html?sec=" + encodeURIComponent("大厂"), '<span class="kpi-val">' + big + "</span>") + '<span class="kpi-pct">' + pct2(big, total) + "</span>", "头部互联网大厂，点击按性质筛选"],
      ["算法/AI方向", '<span class="kpi-val">' + algo + "</span><span class='kpi-pct'>" + pct2(algo, total) + "</span>", "算法/AI/大模型岗位"],
      ["硕士及以上", '<span class="kpi-val">' + master + "</span><span class='kpi-pct'>" + pct2(master, total) + "</span>", "学历要求硕士及以上"],
    ];
    var out = [];
    for (var i = 0; i < cards.length; i++) {
      out.push('<div class="kpi-card"><div class="kpi-num">' + cards[i][1] + "</div>"
        + '<div class="kpi-label">' + cards[i][0] + '</div><div class="kpi-sub">' + cards[i][2] + "</div></div>");
    }
    return out.join("");
  }
  function renderKPI(st) {
    var el = document.getElementById("kpi");
    if (!el || !st) return;
    el.innerHTML = kpiCards(st);
  }
  function renderDateOptions(selId, current, prefix) {
    var sel = document.getElementById(selId);
    if (!sel || !DATA.date_options) return;
    var h = '<option value="">— 跳转每日汇总 —</option>';
    for (var i = 0; i < DATA.date_options.length; i++) {
      var d = DATA.date_options[i];
      h += '<option value="' + (prefix || "daily/") + d + '.html"' + (d === current ? " selected" : "") + ">" + d + "</option>";
    }
    sel.innerHTML = h;
  }
  function renderMeta() {
    var el = document.getElementById("site-meta");
    var sd = window.SITE_DATA || {};
    if (!el || !sd.build_time) return;
    var total = (sd.stats && sd.stats.total) || 0;
    var co = (sd.stats && sd.stats.companies) || 0;
    el.textContent = "构建时间：" + sd.build_time + " ｜ 数据：" + total + " 条岗位 / " + co + " 家单位 ｜ 来源：每日校招信息推送方案 V13";
  }
  function renderFiltersFromData(showDate, date) {
    var bar = document.getElementById("filter-bar");
    if (!bar || !window.JOBS_DATA) return;
    var data = window.JOBS_DATA || [];
    if (date) {
      var tmp = [];
      for (var _x = 0; _x < data.length; _x++) {
        if (data[_x].fd === date) tmp.push(data[_x]);
      }
      data = tmp;
    }
    var years = [], months = [], days = [], dirs = [], edus = [], i;
    var dkey = showDate ? "d" : "fd";
    for (i = 0; i < data.length; i++) {
      var ds = data[i][dkey] || data[i]["d"];
      if (showDate) {
        if (years.indexOf(ds.slice(0, 4)) < 0) years.push(ds.slice(0, 4));
        if (months.indexOf(ds.slice(5, 7)) < 0) months.push(ds.slice(5, 7));
        if (days.indexOf(ds.slice(8, 10)) < 0) days.push(ds.slice(8, 10));
      }
      if (dirs.indexOf(data[i].dir) < 0) dirs.push(data[i].dir);
      if (edus.indexOf(data[i].edu) < 0) edus.push(data[i].edu);
    }
    years.sort(); months.sort(); days.sort();
    var opts = function (vals, label) {
      var h = '<option value="">' + label + "</option>";
      for (var k = 0; k < vals.length; k++) h += '<option value="' + escH(vals[k]) + '">' + escH(vals[k]) + "</option>";
      return h;
    };
    var secs = ["央国企", "大厂", "外企", "地方名企", "其他"];
    var h = "";
    if (showDate) {
      h += '<select id="f-year" class="f f-date-w">' + opts(years, "年份") + "</select>";
      h += '<select id="f-month" class="f f-date-w">' + opts(months, "月份") + "</select>";
      h += '<select id="f-day" class="f f-date-w">' + opts(days, "日期") + "</select>";
    }
    h += '<select id="f-sector" class="f">' + opts(secs, "全部板块") + "</select>";
    h += '<select id="f-dir" class="f">' + opts(dirs, "全部方向") + "</select>";
    h += '<select id="f-edu" class="f">' + opts(edus, "全部学历") + "</select>";
    h += '<input id="f-q" class="f f-q" type="search" placeholder="搜索公司 / 岗位关键词">';
    h += '<button id="f-reset" class="btn-ghost" type="button">重置</button>';
    h += '<span id="f-count" class="f-count"></span>';
    bar.innerHTML = h;
  }
  function renderRecRoot() {
    var el = document.getElementById("rec-root");
    if (!el || !window.REC_DATA) return;
    var rd = window.REC_DATA;
    if (PAGE.type === "recdata") {
      el.innerHTML = (rd.merged && rd.merged.html)
        ? rd.merged.html
        : '<div class="empty-banner"><div class="eb-title">暂无推荐数据（上游推荐文件生成后重建网站自动展示）</div></div>';
    } else if (PAGE.type === "daily") {
      var found = null;
      if (rd.raw) for (var i = 0; i < rd.raw.length; i++) {
        if (rd.raw[i].date === PAGE.date) { found = rd.raw[i]; break; }
      }
      el.innerHTML = (found && found.html)
        ? found.html
        : '<div class="empty-banner"><div class="eb-title">暂无当日推荐数据（当日推荐文件生成后重建网站自动展示）</div></div>';
    }
  }
  function renderAll() {
    if (PAGE.type === "daily") {
      DATA = (DATA.date_stats && DATA.date_stats[PAGE.date]) || { total: 0, companies: 0, sector_dist: {}, dir_dist: {}, edu_dist: {} };
      var pds = document.querySelectorAll(".page-date");
      for (var pi = 0; pi < pds.length; pi++) pds[pi].textContent = PAGE.date;
      document.title = PAGE.date + " 校招信息 · 每日汇总 - 2027届计算机校招信息站";
      renderKPI(DATA);
      renderDateOptions("date-select", PAGE.date, "../daily/");
      renderFiltersFromData(false, PAGE.date);
      renderJobsFromData(PAGE.date);
      renderRecRoot();
      var eb = document.getElementById("empty-banner");
      if (eb) eb.innerHTML = (DATA.total > 0)
        ? ""
        : '<div class="empty-banner"><div class="eb-title">📭 当日暂无数据</div></div>';
      renderMeta();
      return;
    }
    renderKPI(DATA.stats || {});
    renderDateOptions("date-select", "", "daily/");
    var ld = document.getElementById("latest-date");
    if (ld) ld.textContent = DATA.latest_date || "";
    var rdl = document.getElementById("rec-date-label");
    if (rdl) rdl.textContent = DATA.rec_date_label || "";
    renderMeta();
    if (PAGE.type === "recdata") renderRecRoot();
    if (PAGE.type === "jobs") {
      renderFiltersFromData(true);
      renderJobsFromData();
    }
  }
  renderAll();

  /* ---------- 岗位列表模块吸顶（PC）：筛选栏 + 表头固定，数据滚动；模块结束整体滚动 ---------- */
  function setupStickyJobs() {
    if (!window.matchMedia || !window.matchMedia("(min-width:768px)").matches) return;
    var inFrame = false;
    try { inFrame = window.self !== window.top; } catch (e) {}
    if (inFrame) return;   /* iframe 嵌入态由 flex 满高布局固定筛选栏/表头/分页，无需 JS 偏移 */
    var sec = document.getElementById("daily");
    if (!sec) return;
    var bar = sec.querySelector(".filter-bar");
    var ths = document.querySelectorAll("#jobs thead th");
    if (!bar || !ths.length) return;
    var top = 56;                                    // 独立页：顶栏高度
    var h2 = sec.querySelector("h2");
    if (h2) top += (h2.offsetHeight || 0);           // 模块标题吸顶占位（每日页）
    bar.style.top = top + "px";
    var bt = top + (bar.offsetHeight || 0);
    for (var i = 0; i < ths.length; i++) ths[i].style.top = bt + "px";
  }
  if (document.getElementById("daily")) {
    setupStickyJobs();
    window.addEventListener("load", setupStickyJobs);
    window.addEventListener("resize", setupStickyJobs);
  }

  /* ---------- 回到首行浮动按钮：岗位数据列表滚动时显示，点击回到第一行 ---------- */
  (function () {
    function ensureBtn() {
      var b = document.getElementById("goTopBtn");
      if (b) return b;
      if (!document.getElementById("jobs")) return null;
      b = document.createElement("button");
      b.id = "goTopBtn";
      b.type = "button";
      b.className = "go-top";
      b.setAttribute("aria-label", "回到首行");
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l8 8h-5v8h-6v-8H4z" fill="currentColor"/></svg>';
      b.addEventListener("click", function () {
        /* 优先：可滚动的表格区（flex 满高布局）直接回其顶部；否则回模块标题 */
        var tw = document.querySelector(".table-wrap");
        if (tw && tw.scrollHeight > tw.clientHeight + 2) { tw.scrollTop = 0; return; }
        var sec = document.getElementById("daily");
        if (sec) {
          try { sec.scrollIntoView({ behavior: "smooth", block: "start" }); }
          catch (e) { sec.scrollIntoView(); }
        } else {
          try { window.scrollTo({ top: 0, behavior: "instant" }); } catch (e) { window.scrollTo(0, 0); }
        }
      });
      document.body.appendChild(b);
      return b;
    }
    function onScroll() {
      var b = ensureBtn();
      if (!b) return;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      if (y > 300) b.classList.add("show");
      else b.classList.remove("show");
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("load", onScroll);
    onScroll();
  })();

  /* ---------- 截止天数徽章 ---------- */
  var rows = document.querySelectorAll("#jobs tbody tr[data-deadline]");
  for (var i = 0; i < rows.length; i++) {
    var tr = rows[i], dd = tr.getAttribute("data-deadline"), cell = tr.querySelector(".c-ddl");
    if (!dd || !cell) continue;
    var d = daysUntil(dd), badge = "";
    if (d < 0) badge = '<span class="days days-done">已截止</span>';
    else if (d === 0) badge = '<span class="days days-hot">今天截止</span>';
    else if (d <= 7) badge = '<span class="days days-hot">剩 ' + d + ' 天</span>';
    else if (d <= 30) badge = '<span class="days days-warm">剩 ' + d + ' 天</span>';
    else badge = '<span class="days days-ok">剩 ' + d + ' 天</span>';
    /* 日期单行完整显示；剩余天数为独立一行小字，互不换行；
       日期后括号备注（如"（统一笔试）"）拆为独立可换行小字，避免溢出 */
    var dateTxt = (cell.textContent || "").trim();
    var dateMain = dateTxt, dateNote = "";
    var mD = dateTxt.match(/^(\d{4}-\d{2}-\d{2})(.*)$/);
    if (mD) { dateMain = mD[1]; dateNote = mD[2]; }
    var badgeHtml = badge ? '<span class="ddl-left">' + badge + '</span>' : "";
    cell.innerHTML = '<span class="ddl-date"><span class="ddl-d">' + dateMain + '</span>'
      + (dateNote ? '<span class="ddl-note">' + dateNote + '</span>' : '')
      + '</span>' + badgeHtml;
  }

  /* ---------- 筛选 / 搜索 / 分页（首页与每日页统一分页） ---------- */
  var fYear = document.getElementById("f-year"),
      fMonth = document.getElementById("f-month"),
      fDay = document.getElementById("f-day"),
      fSector = document.getElementById("f-sector"),
      fDir = document.getElementById("f-dir"),
      fEdu = document.getElementById("f-edu"),
      fQ = document.getElementById("f-q"),
      fReset = document.getElementById("f-reset"),
      fCount = document.getElementById("f-count"),
      pagerEl = document.getElementById("pager"),
      allRows = document.querySelectorAll("#jobs tbody tr");
  var pageSize = 10;   // 默认每页 10 条；可选 10 / 20 / 50 / 全部（-1）
  var curPage = 1;

  /* 日期三级联动：从行 data-date 提取日期集合，年份/月份/日期下拉相互过滤 */
  var dateList = [];
  for (var di = 0; di < allRows.length; di++) {
    var dd = allRows[di].getAttribute("data-date");
    if (dd && dateList.indexOf(dd) < 0) dateList.push(dd);
  }
  dateList.sort();
  function fillSel(sel, vals, label) {
    if (!sel) return;
    var cur = sel.value, h = '<option value="">' + label + '</option>', i;
    for (i = 0; i < vals.length; i++) h += '<option value="' + vals[i] + '">' + vals[i] + '</option>';
    sel.innerHTML = h;
    if (vals.indexOf(cur) >= 0) sel.value = cur;
  }
  function syncDateSels() {
    if (!fYear) return;
    var y = fYear.value, m = fMonth.value, months = [], days = [], i, d;
    for (i = 0; i < dateList.length; i++) {
      d = dateList[i];
      if (!y || d.slice(0, 4) === y) {
        if (months.indexOf(d.slice(5, 7)) < 0) months.push(d.slice(5, 7));
      }
      if (y && m && d.slice(0, 4) === y && d.slice(5, 7) === m && days.indexOf(d.slice(8, 10)) < 0) {
        days.push(d.slice(8, 10));
      }
    }
    fillSel(fMonth, months, "月份");
    fillSel(fDay, days, "日期");
  }
  function dateMatch(r, y, m, d) {
    var ds = r.getAttribute("data-date") || "";
    if (y && ds.slice(0, 4) !== y) return false;
    if (m && ds.slice(5, 7) !== m) return false;
    if (d && ds.slice(8, 10) !== d) return false;
    return true;
  }

  function applyFilter() {
    var vYear = fYear ? fYear.value : "",
        vMonth = fMonth ? fMonth.value : "",
        vDay = fDay ? fDay.value : "",
        vSector = fSector ? fSector.value : "",
        vDir = fDir ? fDir.value : "",
        vEdu = fEdu ? fEdu.value : "",
        q = (fQ ? fQ.value : "").toLowerCase().trim();
    var matched = [], totalRows = 0;
    for (var i = 0; i < allRows.length; i++) {
      var r = allRows[i];
      if (r.classList.contains("empty-row")) { r.className = ""; continue; }
      totalRows++;
      var ok = dateMatch(r, vYear, vMonth, vDay) &&
               (!vSector || r.getAttribute("data-sector") === vSector) &&
               (!vDir || r.getAttribute("data-dir") === vDir) &&
               (!vEdu || r.getAttribute("data-edu") === vEdu) &&
               (!q || r.getAttribute("data-text").indexOf(q) >= 0);
      if (ok) matched.push(r);
    }
    if (fCount) fCount.textContent = "共 " + matched.length + " / " + totalRows + " 条";
    renderPager(matched);
  }

  function buildPager(total, totalPages) {
    var labels = { 10: "10", 20: "20", 50: "50", "-1": "全部" };
    var opts = [10, 20, 50, -1].map(function (s) {
      return '<option value="' + s + '"' + (s === pageSize ? " selected" : "") + ">" + labels[s] + "</option>";
    }).join("");
    var nav = "";
    if (totalPages > 1) {
      nav = '<button type="button" class="pg-btn" data-pg="prev"' + (curPage <= 1 ? " disabled" : "") + '>上一页</button>'
          + '<span class="p-pages">' + curPage + " / " + totalPages + "</span>"
          + '<button type="button" class="pg-btn" data-pg="next"' + (curPage >= totalPages ? " disabled" : "") + '>下一页</button>';
    }
    return '<span class="p-total">共 ' + total + " 条</span>"
         + '<span class="p-size">每页 <select id="p-size" class="p-sel">' + opts + "</select> 条</span>"
         + nav;
  }

  function bindPager() {
    var backToFirst = function () {
      /* iframe flex 满高布局：仅回滚动区顶部，筛选栏/表头位置完全不动 */
      var tw = document.querySelector(".table-wrap");
      if (tw && tw.scrollHeight > tw.clientHeight + 2) { tw.scrollTop = 0; return; }
      /* iframe 内无滚动区（移动端内容自适应）：滚动父页到岗位列表模块顶部 */
      try {
        var p = window.parent;
        if (p && p !== window && p.document && p.document.getElementById("daily")) {
          var ps = p.document.getElementById("daily");
          ps.scrollIntoView({ behavior: "instant", block: "start" });
          return;
        }
      } catch (e) {}
      /* 独立页/每日页：滚到模块顶部（scroll-margin 补偿吸顶栏），sticky 筛选栏/表头位置不变 */
      var sec = document.getElementById("daily");
      if (!sec) return;
      try { sec.scrollIntoView({ behavior: "instant", block: "start" }); }
      catch (e) { sec.scrollIntoView(); }
    };
    var sel = document.getElementById("p-size");
    if (sel) sel.addEventListener("change", function () {
      pageSize = sel.value === "-1" ? -1 : (+sel.value || 20);
      curPage = 1;
      applyFilter();
      backToFirst();
    });
    var btns = pagerEl.querySelectorAll(".pg-btn");
    for (var i = 0; i < btns.length; i++) {
      (function (b) {
        b.addEventListener("click", function () {
          var moved = false;
          if (b.getAttribute("data-pg") === "prev" && curPage > 1) { curPage--; moved = true; }
          if (b.getAttribute("data-pg") === "next") { curPage++; moved = true; }
          if (moved) { applyFilter(); backToFirst(); }
        });
      })(btns[i]);
    }
  }

  function renderPager(matched) {
    if (!pagerEl) {                 /* 无分页容器（理论不出现）：全部显示 */
      for (var i = 0; i < allRows.length; i++) {
        if (!allRows[i].classList.contains("empty-row")) {
          allRows[i].className = matched.indexOf(allRows[i]) >= 0 ? "" : "hide";
        }
      }
      return;
    }
    var size = pageSize === -1 ? matched.length : pageSize;
    var totalPages = size === 0 ? 1 : Math.max(1, Math.ceil(matched.length / size));
    if (curPage > totalPages) curPage = totalPages;
    if (curPage < 1) curPage = 1;
    var start = (curPage - 1) * size;
    var end = Math.min(start + size, matched.length);
    for (var j = 0; j < allRows.length; j++) {
      if (allRows[j].classList.contains("empty-row")) continue;
      var idx = matched.indexOf(allRows[j]);
      allRows[j].className = (idx >= 0 && idx >= start && idx < end) ? "" : "hide";
    }
    pagerEl.innerHTML = buildPager(matched.length, totalPages);
    bindPager();
  }

  [fYear, fMonth, fDay, fSector, fDir, fEdu].forEach(function (el) {
    if (el) el.addEventListener("change", function () { syncDateSels(); applyFilter(); });
  });
  /* 默认筛选：年份=当前年（无当前年回退最新）、月份=当前月、学历=本科及以上（数据中无对应值则保持全部） */
  function applyDefaultFilters() {
    if (fYear && !fYear.value) {
      var nowY = String(new Date().getFullYear()), ys = [], yi;
      for (yi = 0; yi < fYear.options.length; yi++) {
        if (fYear.options[yi].value) ys.push(fYear.options[yi].value);
      }
      var defY = ys.indexOf(nowY) >= 0 ? nowY : ys[ys.length - 1];
      if (defY) fYear.value = defY;
    }
    if (fMonth && !fMonth.value) {
      var nowM = String(new Date().getMonth() + 1);
      if (nowM.length === 1) nowM = "0" + nowM;
      for (var mi = 0; mi < fMonth.options.length; mi++) {
        if (fMonth.options[mi].value === nowM) { fMonth.value = nowM; break; }
      }
    }
    if (fEdu && !fEdu.value) {
      for (var ei = 0; ei < fEdu.options.length; ei++) {
        if (fEdu.options[ei].value === "本科及以上") { fEdu.value = "本科及以上"; break; }
      }
    }
  }
  syncDateSels();
  applyDefaultFilters();
  if (fMonth && fMonth.value) syncDateSels();   /* 月份选定后刷新日期选项 */
  applyFilter();
  if (fQ) fQ.addEventListener("input", applyFilter);
  if (fReset) fReset.addEventListener("click", function () {
    [fYear, fMonth, fDay, fSector, fDir, fEdu].forEach(function (el) { if (el) el.value = ""; });
    if (fQ) fQ.value = "";
    curPage = 1;
    syncDateSels();
    applyDefaultFilters();
    if (fMonth && fMonth.value) syncDateSels();
    applyFilter();
  });

  /* ---------- 移动端卡片折叠「更多」：默认仅显示核心字段（日期/板块/方向/公司/岗位），
   * 其余详情（地点/学历/截止/来源/分析/推荐理由/投递）收起，点击展开按钮显示完整；
   * 仅 <768px 生效；分页/筛选只改 tr.className，不影响 td 折叠状态 ---------- */
  var FOLD_LABELS = { "工作地点": 1, "学历要求": 1, "网申截止": 1, "信息来源": 1, "适配分析": 1, "推荐理由": 1, "投递": 1 };
  function setupCardFold(root) {
    if (!window.matchMedia || !window.matchMedia("(max-width:767px)").matches) return;
    var tables = (root || document).querySelectorAll("#jobs, .rec-table");
    for (var t = 0; t < tables.length; t++) {
      var rows = tables[t].querySelectorAll("tbody tr");
      for (var r = 0; r < rows.length; r++) {
        var tr = rows[r];
        if (tr.querySelector(".more-toggle")) continue;       /* 已初始化过，跳过 */
        var tds = tr.querySelectorAll("td"), hasFold = false;
        for (var c = 0; c < tds.length; c++) {
          var lab = (tds[c].getAttribute("data-label") || "").trim();
          if (FOLD_LABELS[lab]) { tds[c].classList.add("fold"); hasFold = true; }
        }
        if (!hasFold) continue;                                 /* 无折叠字段（汇总/合计/空态行） */
        var more = document.createElement("td");
        more.className = "more-toggle";
        more.textContent = "展开 ▾";
        (function (curTr) {                 /* 闭包捕获当前行，避免共享循环变量 */
          more.addEventListener("click", function (ev) {
            var ex = curTr.classList.toggle("exp");
            ev.target.textContent = ex ? "收起 ▴" : "展开 ▾";
          });
        })(tr);
        tr.appendChild(more);
      }
    }
  }
  setupCardFold(document);
  if (window.matchMedia) {
    var mq = window.matchMedia("(max-width:767px)");
    var onMq = function () { setupCardFold(document); };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
    else if (mq.addListener) mq.addListener(onMq);
  }

  /* ---------- 卡片模式标记：岗位列表以卡片展示（移动端/微信端）时，给 body 加 card-mode，
   * 使截止日期与剩余天数同行显示（不依赖宽度断点，微信兼容视口下同样生效） ---------- */
  function markCardMode() {
    try {
      var jt = document.getElementById("jobs");
      if (jt && getComputedStyle(jt).display === "block") document.body.classList.add("card-mode");
      else document.body.classList.remove("card-mode");
    } catch (e) {}
  }
  markCardMode();
  if (window.matchMedia) {
    var mqCard = window.matchMedia("(max-width:767px)");
    var onCard = function () { markCardMode(); };
    if (mqCard.addEventListener) mqCard.addEventListener("change", onCard);
    else if (mqCard.addListener) mqCard.addListener(onCard);
  }

  /* ---------- 移动端小程序风格底部导航（图标 + 文字，底部固定） ---------- */
  var I = {
    gauge: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 12l4-4"/><path d="M12 16a4 4 0 100-8"/></svg>',
    cal:   '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M5 19V9M12 19V5M19 19v-7"/></svg>',
    list:  '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    star:  '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.3.8-4.6 4.3 1.2 6.1L12 16.9 6.4 19.8l1.2-6.1L3 9.4l6.3-.8z"/></svg>',
    home:  '<svg viewBox="0 0 24 24"><path d="M12 3l8 6v10a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1V9z"/></svg>',
    doc:   '<svg viewBox="0 0 24 24"><path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>'
  };
  function tabIcon(txt) {
    if (txt.indexOf("数据概览") >= 0) return I.gauge;
    if (txt.indexOf("每日汇总") >= 0 || txt.indexOf("日汇总") >= 0 || txt.indexOf("当日页面") >= 0) return I.cal;
    if (txt.indexOf("可视化") >= 0) return I.chart;
    if (txt.indexOf("岗位明细") >= 0 || txt.indexOf("岗位列表") >= 0 || txt.indexOf("信息汇总") >= 0) return I.list;
    if (txt.indexOf("推荐") >= 0) return I.star;
    if (txt.indexOf("返回") >= 0) return I.home;
    return I.doc;
  }
  function setupBottomNav() {
    if (!window.matchMedia || !window.matchMedia("(max-width:767px)").matches) return;
    if (document.getElementById("tabbar")) return;
    var nav = document.getElementById("nav");
    if (!nav) return;
    /* 日期选择器挪到顶栏右侧（顶部菜单整体由底部导航承接） */
    var navDate = nav.querySelector(".nav-date");
    var topbar = document.querySelector(".topbar");
    if (navDate && topbar) topbar.appendChild(navDate);
    var html = "", curIdx = -1;
    if (PAGE && PAGE.type === "analysis") {
      /* 适配分析页：底部导航 = 首页 + 本页核心区块（概况 / 岗位分析 / 综合结论） */
      var base = "../../";
      var atabs = [
        ["首页", "home", base + "index.html"],
        ["单位概况", "doc", "#单位概况"],
        ["岗位分析", "list", "#岗位适配分析"],
        ["综合结论", "star", "#综合结论"]
      ];
      for (var ai = 0; ai < atabs.length; ai++) {
        var at = atabs[ai];
        html += '<a class="tab' + (ai === 2 ? " cur" : "") + '" href="' + at[2] + '">'
              + I[at[1]] + "<span>" + at[0] + "</span></a>";
      }
      curIdx = 2;
    } else {
      var links = nav.querySelectorAll("a");
      var firstAnchor = -1, anchorCur = -1;
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        var href = a.getAttribute("href") || "";
        var txt = (a.textContent || "").trim();
        var isAnchor = href.indexOf("#") === 0;
        if (isAnchor && firstAnchor < 0) firstAnchor = i;
        if (isAnchor && a.classList.contains("cur")) anchorCur = i;
        html += '<a class="tab" href="' + href.replace(/"/g, "&quot;") + '">'
              + tabIcon(txt) + "<span>" + txt + "</span></a>";
      }
      /* 高亮：优先「页内锚点且原导航标记当前」的；否则第一个页内锚点 */
      curIdx = anchorCur >= 0 ? anchorCur : firstAnchor;
    }
    var bar = document.createElement("nav");
    bar.className = "tabbar";
    bar.id = "tabbar";
    bar.setAttribute("aria-label", "底部导航");
    bar.innerHTML = html;
    document.body.appendChild(bar);
    if (curIdx >= 0) {
      var tabs = bar.querySelectorAll(".tab");
      if (tabs[curIdx]) tabs[curIdx].classList.add("cur");
    }
    /* 页内锚点：JS 精确滚动到模块标题（顶栏下方 56px），避免浏览器锚点偏移 */
    var tbs = bar.querySelectorAll(".tab");
    for (var ti = 0; ti < tbs.length; ti++) {
      (function (a) {
        var href = a.getAttribute("href") || "";
        if (href.indexOf("#") === 0) {
          a.addEventListener("click", function (ev) {
            var el = document.getElementById(href.slice(1));
            if (!el) return;
            ev.preventDefault();
            window.scrollTo({ top: el.offsetTop - 56, behavior: "smooth" });
          });
        }
      })(tbs[ti]);
    }
  }
  function refreshBottomNav() {
    var old = document.getElementById("tabbar");
    if (old) old.parentNode.removeChild(old);
    var nav = document.getElementById("nav"), navDate = document.querySelector(".nav-date");
    var topbar = document.querySelector(".topbar");
    if (nav && navDate && navDate.parentNode !== nav) nav.appendChild(navDate);
    if (window.matchMedia && window.matchMedia("(max-width:767px)").matches) setupBottomNav();
  }
  if (window.matchMedia) {
    var mqNav = window.matchMedia("(max-width:767px)");
    refreshBottomNav();
    if (mqNav.addEventListener) mqNav.addEventListener("change", refreshBottomNav);
    else if (mqNav.addListener) mqNav.addListener(refreshBottomNav);
  }

  /* ---------- 移动端底部导航滚动高亮（scrollspy）：滚动时按当前可见模块高亮对应 tab ---------- */
  function setupTabbarSpy() {
    function sync() {
      var bar = document.getElementById("tabbar");
      if (!bar) return;
      var tabs = bar.querySelectorAll(".tab");
      if (!tabs.length) return;
      var off = 90;                       // 顶栏 + 模块标题余量
      var cur = -1, i, j;
      for (i = 0; i < tabs.length; i++) {
        var href = tabs[i].getAttribute("href") || "";
        if (href.indexOf("#") !== 0) continue;      // 外链（首页跳转）不参与高亮
        var el = document.getElementById(href.slice(1));
        if (el && el.getBoundingClientRect().top <= off) cur = i;
      }
      /* 已滚到页面底部：保持最后一个锚点模块高亮 */
      var maxY = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
                 - window.innerHeight - 4;
      if ((window.scrollY || 0) >= maxY) {
        for (j = tabs.length - 1; j >= 0; j--) {
          var h2 = tabs[j].getAttribute("href") || "";
          if (h2.indexOf("#") === 0 && document.getElementById(h2.slice(1))) { cur = j; break; }
        }
      }
      if (cur < 0) cur = 0;
      for (i = 0; i < tabs.length; i++) tabs[i].classList.toggle("cur", i === cur);
    }
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("load", sync);
    sync();
  }
  if (window.matchMedia && window.matchMedia("(max-width:767px)").matches) setupTabbarSpy();

  /* ---------- PC 导航滚动高亮（scrollspy） ---------- */
  function setupScrollSpy() {
    var navEl = document.getElementById("nav");
    if (!navEl) return;
    var links = [];
    var as = navEl.querySelectorAll('a[href^="#"]');
    for (var li = 0; li < as.length; li++) links.push(as[li]);
    if (!links.length) return;
    var secs = [];
    for (var si = 0; si < links.length; si++) {
      var el = document.getElementById(links[si].getAttribute("href").slice(1));
      if (el) secs.push(el);
    }
    if (!secs.length) return;
    function updateSpy() {
      var pos = window.scrollY + 110;
      var cur = null;
      for (var j = 0; j < secs.length; j++) {
        if (secs[j].offsetTop <= pos) cur = secs[j];
      }
      var curId = cur ? cur.id : "";
      for (var k = 0; k < links.length; k++) {
        if (links[k].getAttribute("href").slice(1) === curId) links[k].classList.add("active");
        else links[k].classList.remove("active");
      }
    }
    window.addEventListener("scroll", updateSpy, { passive: true });
    window.addEventListener("resize", updateSpy);
    updateSpy();
  }
  setupScrollSpy();

  /* ---------- 导航 / 日期切换 ---------- */
  var navToggle = document.getElementById("nav-toggle"), nav = document.getElementById("nav");
  if (navToggle) navToggle.addEventListener("click", function () {
    nav.classList.toggle("open");
  });
  var dateSel = document.getElementById("date-select");
  if (dateSel) dateSel.addEventListener("change", function () {
    var v = dateSel.value;
    if (v) window.location.href = v;
  });

  /* ---------- ECharts 图表 ---------- */
  var charts = [];
  function makeChart(id) {
    var el = document.getElementById(id);
    if (!el || typeof window.echarts === "undefined") return null;
    var c = window.echarts.init(el);
    charts.push(c);
    return c;
  }
  function baseTip(trigger) {
    return { trigger: trigger, triggerOn: "click", renderMode: "richText", confine: true,
             textStyle: { fontSize: 11, lineHeight: 15 }, padding: [6, 8] };
  }
  function setFallback(id, text) {
    var el = document.getElementById(id), fb = document.getElementById(id + "-fb");
    if (el) el.style.display = "none";
    if (fb) { fb.style.display = "block"; fb.textContent = text; }
  }

  function renderCharts() {
    /* home：SITE_DATA.chart；daily：date_stats[date]（renderAll 已把 DATA 指向当日数据） */
    var d = (DATA && DATA.chart) || DATA || {};
    var hasEcharts = typeof window.echarts !== "undefined";

    /* 空数据日期：全部图表显示「暂无数据」，不渲染空图表 */
    if (d.total === 0) {
      var emptyIds = ["chart-dir", "chart-sector", "chart-date", "chart-edu", "chart-ddl", "chart-city"];
      for (var ei = 0; ei < emptyIds.length; ei++) {
        setFallback(emptyIds[ei], "当日暂无数据（上游尚未生成数据文件）");
      }
      return;
    }

    if (!hasEcharts) {
      var fbMap = {
        "chart-dir": "技术方向分布：\n" + (d.dirDist || []).map(function (x) { return x[0] + " " + x[1] + " 条"; }).join("\n"),
        "chart-sector": "板块占比：\n" + (d.sectorDist || []).map(function (x) { return x[0] + " " + x[1] + " 条"; }).join("\n"),
        "chart-date": "每日岗位数：\n" + (d.dateDist || []).map(function (x) { return x[0] + " " + x[1] + " 条"; }).join("\n"),
        "chart-edu": "学历要求分布：\n" + (d.eduDist || []).map(function (x) { return x[0] + " " + x[1] + " 条"; }).join("\n"),
        "chart-ddl": "网申截止紧迫度：图表需加载 ECharts（本地 assets/echarts.min.js）。有明确截止日期的岗位 " + (d.deadlineJobs || []).length + " 条。",
        "chart-city": "热门城市 Top10：\n" + (d.cityTop || []).map(function (x) { return x[0] + " " + x[1] + " 次"; }).join("\n")
      };
      Object.keys(fbMap).forEach(function (k) { setFallback(k, fbMap[k]); });
      return;
    }

    /* 1. 技术方向分布 */
    var c1 = makeChart("chart-dir");
    if (c1) c1.setOption({
      backgroundColor: "transparent",
      tooltip: Object.assign(baseTip("axis"), { axisPointer: { type: "shadow" } }),
      grid: { left: 8, right: 32, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: "value", minInterval: 1, axisLabel: { color: "#646a73", fontSize: 11 } },
      yAxis: { type: "category", inverse: true, data: d.dirDist.map(function (x) { return x[0]; }),
               axisLabel: { color: "#1f2329", fontSize: 11 } },
      series: [{ type: "bar", data: d.dirDist.map(function (x) { return x[1]; }),
                 barWidth: 14, itemStyle: { color: "#1677ff", borderRadius: [0, 7, 7, 0] },
                 label: { show: true, position: "right", color: "#646a73", fontSize: 11 } }]
    });

    /* 2. 板块占比 */
    var c2 = makeChart("chart-sector");
    if (c2) c2.setOption({
      backgroundColor: "transparent",
      tooltip: Object.assign(baseTip("item"), {
        formatter: function (p) {
          return (p && p.name ? p.name : "") + "<br/>"
            + (p && typeof p.value === "number" ? p.value : 0) + " 条 · "
            + (p && typeof p.percent === "number" ? p.percent.toFixed(2) : "0") + "%";
        }
      }),
      legend: { bottom: 0, type: "scroll", itemWidth: 14, itemHeight: 8, textStyle: { color: "#646a73", fontSize: 11 } },
      color: ["#1677ff", "#00b96b", "#fa8c16", "#722ed1", "#8c8c8c"],
      series: [{ type: "pie", radius: ["40%", "66%"], center: ["50%", "48%"], avoidLabelOverlap: true,
                 label: {
                   formatter: function (p) {
                     return (p && p.name ? p.name : "") + "\n"
                       + (p && typeof p.percent === "number" ? p.percent.toFixed(2) : "0") + "%";
                   },
                   color: "#1f2329", fontSize: 11, lineHeight: 15
                 },
                 data: (d.sectorDist || []).map(function (x) { return { name: x[0], value: x[1] }; }) }]
    });

    /* 3. 每日岗位数（仅首页） */
    var c3 = makeChart("chart-date");
    if (c3) c3.setOption({
      backgroundColor: "transparent",
      tooltip: Object.assign(baseTip("axis"), { axisPointer: { type: "shadow" } }),
      grid: { left: 8, right: 24, top: 12, bottom: 8, containLabel: true },
      xAxis: { type: "category", data: d.dateDist.map(function (x) { return x[0]; }),
               axisLabel: { color: "#646a73", fontSize: 11 } },
      yAxis: { type: "value", minInterval: 1, axisLabel: { color: "#646a73", fontSize: 11 } },
      series: [{ type: "bar", data: d.dateDist.map(function (x) { return x[1]; }),
                 barWidth: 36, itemStyle: { color: "#36cfc9", borderRadius: [7, 7, 0, 0] },
                 label: { show: true, position: "top", color: "#1f2329", fontSize: 11 } }]
    });

    /* 4. 学历要求分布 */
    var c4 = makeChart("chart-edu");
    if (c4) c4.setOption({
      backgroundColor: "transparent",
      tooltip: Object.assign(baseTip("axis"), { axisPointer: { type: "shadow" } }),
      grid: { left: 8, right: 32, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: "value", minInterval: 1, axisLabel: { color: "#646a73", fontSize: 11 } },
      yAxis: { type: "category", inverse: true, data: d.eduDist.map(function (x) { return x[0]; }),
               axisLabel: { color: "#1f2329", fontSize: 11 } },
      series: [{ type: "bar", data: d.eduDist.map(function (x) { return x[1]; }),
                 barWidth: 14, itemStyle: { color: "#597ef7", borderRadius: [0, 7, 7, 0] },
                 label: { show: true, position: "right", color: "#646a73", fontSize: 11 } }]
    });

    /* 5. 网申截止紧迫度（动态分桶） */
    var c5 = makeChart("chart-ddl");
    if (c5) {
      var buckets = [["已截止", 0], ["7 天内", 0], ["8–30 天", 0], ["31–90 天", 0], ["90 天以上", 0]];
      (d.deadlineJobs || []).forEach(function (j) {
        var dd = daysUntil(j.date);
        if (dd < 0) buckets[0][1]++;
        else if (dd <= 7) buckets[1][1]++;
        else if (dd <= 30) buckets[2][1]++;
        else if (dd <= 90) buckets[3][1]++;
        else buckets[4][1]++;
      });
      c5.setOption({
        backgroundColor: "transparent",
        tooltip: Object.assign(baseTip("axis"), { axisPointer: { type: "shadow" } }),
        grid: { left: 8, right: 32, top: 8, bottom: 8, containLabel: true },
        xAxis: { type: "value", minInterval: 1, axisLabel: { color: "#646a73", fontSize: 11 } },
        yAxis: { type: "category", inverse: true, data: buckets.map(function (b) { return b[0]; }),
                 axisLabel: { color: "#1f2329", fontSize: 11 } },
        series: [{ type: "bar", data: buckets.map(function (b, bi) {
                    return { value: b[1], itemStyle: { color: ["#c9cdd4", "#f53f3f", "#fa8c16", "#1677ff", "#36cfc9"][bi] } };
                  }), barWidth: 14,
                  label: { show: true, position: "right", color: "#646a73", fontSize: 11 } }]
      });
    }

    /* 6. 热门城市 Top10 */
    var c6 = makeChart("chart-city");
    if (c6) c6.setOption({
      backgroundColor: "transparent",
      tooltip: Object.assign(baseTip("axis"), { axisPointer: { type: "shadow" } }),
      grid: { left: 8, right: 32, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: "value", minInterval: 1, axisLabel: { color: "#646a73", fontSize: 11 } },
      yAxis: { type: "category", inverse: true, data: d.cityTop.map(function (x) { return x[0]; }),
               axisLabel: { color: "#1f2329", fontSize: 11 } },
      series: [{ type: "bar", data: d.cityTop.map(function (x) { return x[1]; }),
                 barWidth: 14, itemStyle: { color: "#13c2c2", borderRadius: [0, 7, 7, 0] },
                 label: { show: true, position: "right", color: "#646a73", fontSize: 11 } }]
    });
  }

  function resizeAll() {
    for (var i = 0; i < charts.length; i++) {
      try { charts[i].resize(); } catch (e) {}
    }
  }
  if (window.addEventListener) {
    window.addEventListener("resize", resizeAll);
    window.addEventListener("load", renderCharts);
  }
  setTimeout(renderCharts, 0);
})();

/* ---------- iframe 高度自适应（jobs.html / recommend-data.html 独立页嵌入首页） ----------
 * 子页（body[data-frame-id] 且在 iframe 内）：定期向父页 postMessage 上报内容高度；
 * 父页：监听 message 调整对应 iframe 高度，并在 load 时读取 contentDocument 兜底。 */
(function () {
  var fId = document.body ? document.body.getAttribute("data-frame-id") : null;
  function inIframe() { try { return window.self !== window.top; } catch (e) { return false; } }
  function pageH() { return Math.max(document.documentElement.scrollHeight, document.body.scrollHeight); }
  if (inIframe() && fId) {
    /* 嵌入父页时隐藏子页自身的顶栏、底部菜单与页脚（父页已有全站顶栏与底部 tab），避免重复 */
    var tb = document.querySelector(".topbar");
    if (tb) tb.style.display = "none";
    var tt = document.querySelector(".tabbar");
    if (tt) tt.style.display = "none";
    var ft = document.querySelector("footer");
    if (ft) ft.style.display = "none";
    /* 滚动边界转发：内部滚动到顶/底后，滚轮继续驱动父页，避免光标卡在 iframe 内 */
    try {
      window.addEventListener("wheel", function (e) {
        var dy = e.deltaY || 0;
        if (!dy) return;
        var maxY = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight;
        var y = window.scrollY || document.documentElement.scrollTop || 0;
        if ((dy > 0 && y >= maxY - 1) || (dy < 0 && y <= 1)) {
          try { window.parent.scrollBy(0, dy); } catch (err) {}
        }
      }, { passive: true });
    } catch (e) {}
    function report() {
      try { window.parent.postMessage({ type: "site-frame-h", id: fId, height: pageH() }, "*"); } catch (e) {}
    }
    window.addEventListener("load", function () { setTimeout(report, 60); });
    window.addEventListener("resize", report);
    setInterval(report, 900);
  } else {
    var frames = document.querySelectorAll("iframe[data-auto-height]");
    function isPc() { return !window.matchMedia || window.matchMedia("(min-width:768px)").matches; }
    /* PC 端岗位列表 iframe 固定视口高度（内部滚动 + 表头吸顶）；其余场景保持内容高度自适应 */
    function frameJobsH() {
      var sec = document.getElementById("daily");
      var h2 = sec ? sec.querySelector("h2") : null;
      var desc = sec ? sec.querySelector(".h2-desc") : null;
      var headH = 56 + (h2 ? h2.offsetHeight : 0) + (desc ? desc.offsetHeight : 0) + 40;
      return Math.max(420, (window.innerHeight || 900) - headH);
    }
    function setFrameH(f) {
      if (!f) return;
      if (f.id === "frame-jobs" && isPc()) { f.style.height = frameJobsH() + "px"; return; }
      try {
        var doc = f.contentDocument || (f.contentWindow && f.contentWindow.document);
        if (!doc) return;
        var nh = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
        if (nh > 80) f.style.height = nh + "px";
      } catch (e) {}
    }
    for (var i = 0; i < frames.length; i++) {
      (function (f) {
        f.addEventListener("load", function () { setFrameH(f); });
        setTimeout(function () { setFrameH(f); }, 100);
      })(frames[i]);
    }
    if (window.addEventListener) {
      window.addEventListener("message", function (ev) {
        if (ev && ev.data && ev.data.type === "site-frame-h") {
          setFrameH(document.getElementById(ev.data.id));
        }
      });
      window.addEventListener("resize", function () {
        for (var k = 0; k < frames.length; k++) setFrameH(frames[k]);
      });
    }
  }
})();
