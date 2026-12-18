(function () {
  'use strict';

  var Data = window.NovaSkillData;
  if (!Data) return;

  var SOURCE = Data.SOURCE_DATA;

  // Three strictly independent UI states
  var state = {
    monthId: SOURCE.flow.defaultMonthId,
    cohortId: SOURCE.funnel.defaultCohortId,
    shiftSize: Data.getBaselineShiftSize()
  };

  var lastFlowPanelWidth = 0;

  function setTextByBind(bindKey, text) {
    var nodes = document.querySelectorAll('[data-bind="' + bindKey + '"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = text;
    }
  }

  function renderHeroDonut() {
    var share = SOURCE.response.eveningContactsSharePct;
    var radius = 52;
    var circumference = 2 * Math.PI * radius;
    var arcLen = (share / 100) * circumference;

    var arcEl = document.getElementById('hero-donut-arc');
    if (arcEl) {
      arcEl.setAttribute('stroke-dasharray', arcLen.toFixed(2) + ' ' + circumference.toFixed(2));
    }

    var donutEl = document.getElementById('hero-donut');
    if (donutEl) {
      donutEl.setAttribute(
        'aria-label',
        share + ' % контактов приходят с ' + SOURCE.response.eveningWindow
      );
    }

    setTextByBind('hero-donut-share', share + '\u00A0%');
  }

  function renderResponseDotMatrix() {
    var container = document.getElementById('resp-dot-matrix');
    if (!container) return;

    var fast = SOURCE.response.cumulativeWithin15MinPct;
    var within3h = SOURCE.response.cumulativeWithin3WorkHoursPct;

    container.setAttribute(
      'aria-label',
      'Из 100 клиентов ' + fast + ' получают ответ за 15 минут, ' + within3h + ' — за 3 рабочих часа, включая этих ' + fast
    );

    var parts = [
      '<svg class="dot-matrix__svg" viewBox="0 0 200 200" aria-hidden="true" focusable="false">'
    ];
    for (var i = 0; i < 100; i++) {
      var col = i % 10;
      var row = Math.floor(i / 10);
      var cx = col * 20 + 10;
      var cy = row * 20 + 10;
      var fill = '#DFDCD1';
      if (i < fast) {
        fill = '#FF5126';
      } else if (i < within3h) {
        fill = '#191B1A';
      }
      parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="6.8" fill="' + fill + '"/>');
    }
    parts.push('</svg>');
    container.innerHTML = parts.join('');
  }

  function hydrateStaticAndBaseline() {
    var baseline = Data.getBaselineKpis();
    var flow = Data.calculateFlowMetrics(state.monthId);
    var funnel = Data.calculateFunnelMetrics(state.cohortId);

    // Header & Footer metadata
    setTextByBind('period-label', SOURCE.meta.periodLabel);
    setTextByBind('footer-note', SOURCE.meta.footerNote);

    // Hero copy, donut & fixed baseline KPIs (never mutated by interactive states)
    setTextByBind('hero-evening-share', SOURCE.response.eveningContactsSharePct + '\u00A0%');
    setTextByBind('pilot-weeks', String(SOURCE.recommendation.pilotWeeks));
    setTextByBind('kpi-warm-growth', baseline.warmGrowthFormatted);
    setTextByBind('kpi-median-touch', baseline.medianFirstTouchFormatted);
    setTextByBind('kpi-baseline-shift', String(baseline.baselineShiftSize));
    setTextByBind('kpi-baseline-headcount', String(baseline.baselineHeadcountWithReserve));
    renderHeroDonut();

    // Flow summer growth badges
    setTextByBind('flow-warm-growth', '+' + flow.warmGrowthSummerPct + '\u00A0% за\u00A0лето');
    setTextByBind('flow-hot-growth', '+' + flow.hotGrowthSummerPct + '\u00A0% за\u00A0лето');

    // Launches (separate from daily averages)
    setTextByBind('launch-avg', String(SOURCE.flow.launches.avgContactsPerDay));
    setTextByBind('launch-max', String(SOURCE.flow.launches.maxContactsPerDay));
    setTextByBind('launch-max-hot', String(SOURCE.flow.launches.maxHotPerDay));

    // Response dot matrix & contractor
    setTextByBind('resp-auto-share', SOURCE.response.autoReplyFirstPct + '\u00A0%');
    setTextByBind('resp-median', baseline.medianFirstTouchFormatted);
    setTextByBind('resp-15m', SOURCE.response.cumulativeWithin15MinPct + '\u00A0%');
    setTextByBind('resp-3h', SOURCE.response.cumulativeWithin3WorkHoursPct + '\u00A0%');
    renderResponseDotMatrix();

    var c = SOURCE.response.contractor;
    setTextByBind('contractor-headcount', c.headcount + '\u00A0чел.');
    setTextByBind('contractor-shift', Data.formatRuNumber(c.avgOnShift, 1) + '\u00A0чел.');
    setTextByBind('contractor-calls', String(c.callAttemptsPerPersonPerDay));
    setTextByBind('contractor-messages', String(c.messagesPerPersonPerDay));
    setTextByBind('contractor-phone', c.phoneMinutesWithRingsPerDay + '\u00A0мин');
    setTextByBind('contractor-activity', Data.formatRuNumber(c.loggedActivityHoursPerDay, 1) + '\u00A0ч');

    // Funnel derived multiplier
    setTextByBind('funnel-multiplier', funnel.paymentMultiplierFormatted + '×');

    // Recommendation timeline labels
    var pilotLabel = document.getElementById('timeline-pilot-label');
    var waitLabel = document.getElementById('timeline-wait-label');
    if (pilotLabel) pilotLabel.textContent = SOURCE.recommendation.pilotWeeks + '\u00A0недели пилота';
    if (waitLabel) waitLabel.textContent = SOURCE.recommendation.maturationDays + '\u00A0дней';
  }

  function buildFlowPanelSvg(config) {
    var months = config.months;
    var width = config.width;
    var yMax = config.yMax;
    var ticks = config.ticks;
    var seriesKey = config.seriesKey;
    var isHot = seriesKey === 'hot';

    var isCompact = width < 320;
    var height = isCompact ? 186 : 198;
    var tickFontSize = 12;
    var valueFontSize = isCompact ? 14 : 15;
    var monthFontSize = isCompact ? 13 : 14;
    var padLeft = isHot ? 30 : 38;
    var padRight = 10;
    var padTop = 26;
    var padBottom = 38;
    var plotWidth = width - padLeft - padRight;
    var plotHeight = height - padTop - padBottom;
    var baselineY = padTop + plotHeight;

    var parts = [];
    parts.push(
      '<svg class="flow-chart" viewBox="0 0 ' + width + ' ' + height +
      '" role="group" aria-label="' + config.ariaLabel + '">'
    );

    // Subtle Y ticks from common zero
    for (var t = 0; t < ticks.length; t++) {
      var tickVal = ticks[t];
      var y = baselineY - (tickVal / yMax) * plotHeight;
      var stroke = tickVal === 0 ? '#191B1A' : '#E3DFD4';
      var strokeWidth = tickVal === 0 ? '1.25' : '1';
      parts.push(
        '<line x1="' + padLeft + '" y1="' + y.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + y.toFixed(1) +
        '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '" />'
      );
      parts.push(
        '<text x="' + (padLeft - 8) + '" y="' + (y + 4).toFixed(1) +
        '" text-anchor="end" font-size="' + tickFontSize + '" fill="#595D5A" font-family="Golos Text, sans-serif">' +
        tickVal + '</text>'
      );
    }

    var groupWidth = plotWidth / months.length;
    var barWidth = Math.max(36, Math.min(68, Math.round(groupWidth * 0.56)));
    var underlineWidth = Math.max(34, Math.min(48, Math.round(barWidth * 0.82)));

    for (var m = 0; m < months.length; m++) {
      var item = months[m];
      var val = isHot ? item.hotPerDay : item.warmPerDay;
      var centerX = padLeft + groupWidth * (m + 0.5);
      var barX = centerX - barWidth / 2;
      var barH = (val / yMax) * plotHeight;
      var barY = baselineY - barH;

      var fill = item.isSelected
        ? (isHot ? '#FF5126' : '#3D423F')
        : '#D6D2C6';
      var valueColor = item.isSelected
        ? (isHot ? '#8F2F16' : '#191B1A')
        : '#595D5A';
      var monthColor = item.isSelected ? '#191B1A' : '#595D5A';
      var weight = item.isSelected ? '700' : '600';
      var tabIndex = item.isSelected ? '0' : '-1';
      var unitLabel = isHot ? 'горячих заявок' : 'тёплых контактов';
      var ariaLabel = item.label + ': ' + val + ' ' + unitLabel + ' в день';

      parts.push(
        '<g class="flow-chart__group" data-chart-month="' + item.id +
        '" data-chart-panel="' + seriesKey +
        '" role="button" tabindex="' + tabIndex +
        '" aria-pressed="' + (item.isSelected ? 'true' : 'false') +
        '" aria-label="' + ariaLabel + '">'
      );

      // Transparent full-column hit target (>= 44px)
      parts.push(
        '<rect x="' + (padLeft + groupWidth * m + 2).toFixed(1) + '" y="' + (padTop - 16) +
        '" width="' + Math.max(44, groupWidth - 4).toFixed(1) + '" height="' + (plotHeight + padBottom + 14) +
        '" fill="transparent" />'
      );

      // Bar
      parts.push(
        '<rect x="' + barX.toFixed(1) + '" y="' + barY.toFixed(1) +
        '" width="' + barWidth + '" height="' + barH.toFixed(1) +
        '" fill="' + fill + '" />'
      );

      // Direct value label above bar
      parts.push(
        '<text x="' + centerX.toFixed(1) + '" y="' + (barY - 8).toFixed(1) +
        '" text-anchor="middle" font-size="' + valueFontSize + '" font-weight="' + weight +
        '" fill="' + valueColor + '" font-family="Golos Text, sans-serif">' +
        val + '</text>'
      );

      // Month label
      parts.push(
        '<text x="' + centerX.toFixed(1) + '" y="' + (baselineY + 21).toFixed(1) +
        '" text-anchor="middle" font-size="' + monthFontSize + '" font-weight="' + (item.isSelected ? '700' : '500') +
        '" fill="' + monthColor + '" font-family="Golos Text, sans-serif">' +
        item.label + '</text>'
      );

      // Active underline
      if (item.isSelected) {
        parts.push(
          '<rect x="' + (centerX - underlineWidth / 2).toFixed(1) + '" y="' + (baselineY + 29).toFixed(1) +
          '" width="' + underlineWidth + '" height="2.5" fill="' + (isHot ? '#FF5126' : '#191B1A') + '" />'
        );
      }

      parts.push('</g>');
    }

    parts.push('</svg>');
    return parts.join('');
  }

  function renderFlow(options) {
    var opts = options || {};
    var metrics = Data.calculateFlowMetrics(state.monthId);
    var selected = metrics.selectedMonth;

    // Update switcher buttons
    var buttons = document.querySelectorAll('#month-switcher [data-month]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var active = btn.getAttribute('data-month') === selected.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    // Update visible panel numbers & ratio
    var warmEl = document.getElementById('flow-warm-value');
    var hotEl = document.getElementById('flow-hot-value');
    var ratioEl = document.getElementById('flow-ratio-value');
    var warmMonthEl = document.getElementById('flow-warm-month');
    var hotMonthEl = document.getElementById('flow-hot-month');
    var ratioMonthEl = document.getElementById('flow-ratio-month');
    var liveEl = document.getElementById('flow-live');

    if (warmEl) warmEl.textContent = String(selected.warmPerDay);
    if (hotEl) hotEl.textContent = String(selected.hotPerDay);
    if (ratioEl) ratioEl.textContent = metrics.warmToHotRatioFormatted;
    if (warmMonthEl) warmMonthEl.textContent = selected.prepositional;
    if (hotMonthEl) hotMonthEl.textContent = selected.prepositional;
    if (ratioMonthEl) ratioMonthEl.textContent = selected.prepositional;
    if (liveEl) {
      liveEl.textContent =
        selected.label + ': ' + selected.warmPerDay + ' тёплых контактов и ' +
        selected.hotPerDay + ' горячих заявок в день';
    }

    var warmWrap = document.getElementById('flow-chart-warm');
    var hotWrap = document.getElementById('flow-chart-hot');
    var outerWrap = document.getElementById('flow-chart-container');
    if (!warmWrap || !hotWrap || !outerWrap) return;

    var prevActive = document.activeElement;
    var preserveMonth = opts.focusChartMonth || (
      prevActive &&
      outerWrap.contains(prevActive) &&
      prevActive.getAttribute
        ? prevActive.getAttribute('data-chart-month')
        : null
    );
    var preservePanel = opts.focusChartPanel || (
      prevActive &&
      outerWrap.contains(prevActive) &&
      prevActive.getAttribute
        ? prevActive.getAttribute('data-chart-panel')
        : null
    );

    var rawWidth = warmWrap.getBoundingClientRect().width || warmWrap.clientWidth || 0;
    var panelWidth = rawWidth > 0 ? Math.max(240, Math.round(rawWidth)) : 340;
    lastFlowPanelWidth = panelWidth;

    var maxHot = metrics.monthsWithDerived.reduce(function (acc, item) {
      return Math.max(acc, item.hotPerDay);
    }, 0);
    var hotMax = Math.ceil(maxHot / 5) * 5; // 18 -> 20

    warmWrap.innerHTML = buildFlowPanelSvg({
      months: metrics.monthsWithDerived,
      width: panelWidth,
      yMax: metrics.yAxisMax,
      ticks: [0, Math.round(metrics.yAxisMax / 2), metrics.yAxisMax],
      seriesKey: 'warm',
      ariaLabel: 'Тёплые контакты в день по месяцам, шкала 0–' + metrics.yAxisMax
    });

    hotWrap.innerHTML = buildFlowPanelSvg({
      months: metrics.monthsWithDerived,
      width: panelWidth,
      yMax: hotMax,
      ticks: [0, Math.round(hotMax / 2), hotMax],
      seriesKey: 'hot',
      ariaLabel: 'Горячие заявки в день по месяцам, шкала 0–' + hotMax
    });

    if (preserveMonth) {
      var selector = preservePanel
        ? '[data-chart-panel="' + preservePanel + '"][data-chart-month="' + preserveMonth + '"]'
        : '[data-chart-month="' + preserveMonth + '"]';
      var focusTarget = outerWrap.querySelector(selector);
      if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus({ preventScroll: true });
      }
    }
  }

  function renderFunnel() {
    var metrics = Data.calculateFunnelMetrics(state.cohortId);
    var active = metrics.activeCohort;

    var buttons = document.querySelectorAll('#cohort-switcher [data-cohort]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var isActive = btn.getAttribute('data-cohort') === active.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }

    var barsRoot = document.getElementById('funnel-bars');
    if (barsRoot) {
      barsRoot.setAttribute('data-cohort', active.id);
    }

    for (var s = 0; s < metrics.stages.length; s++) {
      var stage = metrics.stages[s];
      var valEl = document.getElementById('funnel-val-' + stage.id);
      if (valEl) valEl.textContent = stage.value + ' из ' + metrics.baseCount;

      var warmBar = document.getElementById('funnel-bar-warm-' + stage.id);
      var warmNum = document.getElementById('funnel-num-warm-' + stage.id);
      var hotBar = document.getElementById('funnel-bar-hot-' + stage.id);
      var hotNum = document.getElementById('funnel-num-hot-' + stage.id);

      if (warmBar) warmBar.style.setProperty('--w', ((stage.warmValue / metrics.baseCount) * 100) + '%');
      if (warmNum) warmNum.textContent = String(stage.warmValue);
      if (hotBar) hotBar.style.setProperty('--w', ((stage.hotValue / metrics.baseCount) * 100) + '%');
      if (hotNum) hotNum.textContent = String(stage.hotValue);
    }
  }

  function renderStaffing() {
    var calc = Data.calculateStaffing(state.shiftSize);
    var limits = SOURCE.staffing;
    var maxHeadcount = Data.calculateStaffing(limits.maxShiftSize).headcountWithReserve;

    var slider = document.getElementById('staffing-slider');
    var sliderWrap = document.getElementById('slider-wrap');
    var selectedValueEl = document.getElementById('staffing-selected-value');
    var minusBtn = document.getElementById('staffing-minus');
    var plusBtn = document.getElementById('staffing-plus');
    var resetBtn = document.getElementById('staffing-reset');
    var statusEl = document.getElementById('staffing-status');
    var summaryEl = document.getElementById('staffing-summary');

    var progress = (calc.shiftSize - limits.minShiftSize) / (limits.maxShiftSize - limits.minShiftSize);
    if (sliderWrap) {
      sliderWrap.style.setProperty('--slider-progress', progress.toFixed(6));
    }
    if (selectedValueEl) {
      selectedValueEl.textContent = String(calc.shiftSize);
    }

    if (slider) {
      slider.value = String(calc.shiftSize);
      slider.setAttribute('aria-valuenow', String(calc.shiftSize));
      slider.setAttribute('aria-valuetext', calc.shiftSize + ' менеджеров в смене — ' + calc.statusLabel);
    }

    var shouldMoveFocusToSlider =
      (minusBtn && document.activeElement === minusBtn && calc.shiftSize <= limits.minShiftSize) ||
      (plusBtn && document.activeElement === plusBtn && calc.shiftSize >= limits.maxShiftSize) ||
      (resetBtn && document.activeElement === resetBtn && calc.isBaseline);

    if (minusBtn) minusBtn.disabled = calc.shiftSize <= limits.minShiftSize;
    if (plusBtn) plusBtn.disabled = calc.shiftSize >= limits.maxShiftSize;
    if (resetBtn) {
      resetBtn.disabled = calc.isBaseline;
      resetBtn.textContent = calc.isBaseline
        ? 'База (' + calc.baselineShiftSize + ')'
        : 'Сбросить к\u00A0' + calc.baselineShiftSize;
    }

    if (shouldMoveFocusToSlider && slider && typeof slider.focus === 'function') {
      slider.focus({ preventScroll: true });
    }

    if (statusEl) {
      statusEl.textContent = calc.statusLabel;
      statusEl.setAttribute('data-status', calc.statusKey);
    }
    if (summaryEl) {
      summaryEl.textContent = calc.statusSummary;
    }

    // Highlight active tick
    var ticks = document.querySelectorAll('#slider-ticks [data-tick]');
    for (var i = 0; i < ticks.length; i++) {
      var tVal = Number(ticks[i].getAttribute('data-tick'));
      ticks[i].classList.toggle('is-current', tVal === calc.shiftSize);
    }

    // Result summary card (shift -> headcount + load per person)
    var shiftSizeEl = document.getElementById('st-shift-size');
    var resultHcEl = document.getElementById('st-result-headcount');
    var hoursEl = document.getElementById('st-hours-per-person');
    var hoursFormulaEl = document.getElementById('st-hours-formula');

    if (shiftSizeEl) {
      shiftSizeEl.innerHTML = calc.shiftSize + '<span class="result-num__unit">\u00A0чел.</span>';
    }
    if (resultHcEl) {
      resultHcEl.innerHTML = calc.headcountWithReserve + '<span class="result-num__unit">\u00A0чел.</span>';
    }
    if (hoursEl) hoursEl.textContent = calc.hoursPerManagerHM;
    if (hoursFormulaEl) {
      hoursFormulaEl.textContent =
        calc.hoursPerManagerFormatted + ' = ' + calc.dailyUsefulHoursRequired + ' / ' + calc.shiftSize;
    }

    // Segmented capacity hours bar (0..84 with 48h need marker + n bricks of 7h)
    var capChart = document.getElementById('capacity-chart');
    var capResult = document.getElementById('capacity-chart-result');
    var capBar = document.getElementById('capacity-bar');
    var capCovered = document.getElementById('cap-seg-covered');
    var capDeficit = document.getElementById('cap-seg-deficit');
    var capReserve = document.getElementById('cap-seg-reserve');
    var capTarget = document.getElementById('cap-target-marker');
    var capNeedLabel = document.getElementById('cap-need-label');
    var capDividers = document.getElementById('cap-dividers');
    var capacityEl = document.getElementById('st-capacity');
    var balanceLabelEl = document.getElementById('st-balance-label');
    var balanceEl = document.getElementById('st-balance');

    if (capChart) capChart.setAttribute('data-status', calc.statusKey);
    if (capResult) capResult.textContent = calc.capacityBarResult;
    if (capBar) {
      capBar.setAttribute(
        'aria-label',
        'Часов за смену: ' + calc.capacityBarResult + ' по шкале 0–' + calc.maxCapacityHours
      );
    }
    if (capCovered) capCovered.style.width = calc.capacityBarCoveredPct.toFixed(4) + '%';
    if (capDeficit) {
      capDeficit.style.left = calc.capacityBarCoveredPct.toFixed(4) + '%';
      capDeficit.style.width = calc.capacityBarDeficitPct.toFixed(4) + '%';
    }
    if (capReserve) {
      capReserve.style.left = calc.capacityBarTargetPct.toFixed(4) + '%';
      capReserve.style.width = calc.capacityBarReservePct.toFixed(4) + '%';
    }
    if (capTarget) capTarget.style.left = calc.capacityBarTargetPct.toFixed(4) + '%';
    if (capNeedLabel) capNeedLabel.style.left = calc.capacityBarTargetPct.toFixed(4) + '%';

    if (capDividers) {
      var divParts = [];
      for (var k = 1; k < calc.shiftSize; k++) {
        var leftPct = ((k * calc.usefulHoursPerShift) / calc.maxCapacityHours) * 100;
        divParts.push('<span class="capacity-bar__divider" style="left:' + leftPct.toFixed(4) + '%;"></span>');
      }
      capDividers.innerHTML = divParts.join('');
    }

    if (capacityEl) capacityEl.textContent = calc.capacityHours + '\u00A0ч';
    if (balanceLabelEl) balanceLabelEl.textContent = calc.balanceLabel;
    if (balanceEl) {
      balanceEl.textContent = calc.balanceHoursFormatted;
      balanceEl.classList.toggle('is-deficit', calc.statusKey === 'deficit');
      balanceEl.classList.toggle('is-reserve', calc.statusKey === 'reserve');
    }

    // Headcount breakdown bars (common scale 0..21)
    var weeklyEl = document.getElementById('st-weekly-shifts');
    var hc6El = document.getElementById('st-headcount-6x1');
    var hc5El = document.getElementById('st-headcount-5x2');
    var hcResEl = document.getElementById('st-headcount-reserve');
    var hc6Fill = document.getElementById('hc-fill-6x1');
    var hc5Fill = document.getElementById('hc-fill-5x2');
    var hcResFill = document.getElementById('hc-fill-reserve');

    if (weeklyEl) {
      weeklyEl.innerHTML =
        calc.weeklyPersonShifts +
        ' <span class="hc-formula">(' + calc.shiftSize + ' × 7)</span>';
    }
    if (hc6El) {
      hc6El.innerHTML =
        calc.headcount6x1 + '\u00A0чел.' +
        ' <span class="hc-formula">⌈' + calc.weeklyPersonShifts + ' / 6⌉</span>';
    }
    if (hc5El) {
      hc5El.innerHTML =
        calc.headcount5x2 + '\u00A0чел.' +
        ' <span class="hc-formula">⌈' + calc.weeklyPersonShifts + ' / 5⌉</span>';
    }
    if (hcResEl) {
      hcResEl.innerHTML =
        calc.headcountWithReserve + '\u00A0чел.' +
        ' <span class="hc-formula">⌈' + calc.headcount5x2 + ' × 1,2⌉</span>';
    }

    if (hc6Fill) hc6Fill.style.width = ((calc.headcount6x1 / maxHeadcount) * 100).toFixed(4) + '%';
    if (hc5Fill) hc5Fill.style.width = ((calc.headcount5x2 / maxHeadcount) * 100).toFixed(4) + '%';
    if (hcResFill) hcResFill.style.width = ((calc.headcountWithReserve / maxHeadcount) * 100).toFixed(4) + '%';
  }

  function bindEvents() {
    // 1. Month switcher (click + arrow-key navigation)
    var monthSwitcher = document.getElementById('month-switcher');
    if (monthSwitcher) {
      monthSwitcher.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-month]');
        if (!btn) return;
        state.monthId = btn.getAttribute('data-month');
        renderFlow();
      });

      monthSwitcher.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var buttons = Array.prototype.slice.call(monthSwitcher.querySelectorAll('[data-month]'));
        var idx = buttons.indexOf(document.activeElement);
        if (idx === -1) return;
        e.preventDefault();
        var nextIdx = e.key === 'ArrowRight'
          ? (idx + 1) % buttons.length
          : (idx - 1 + buttons.length) % buttons.length;
        state.monthId = buttons[nextIdx].getAttribute('data-month');
        renderFlow();
        buttons[nextIdx].focus();
      });
    }

    // Click & keyboard navigation on both small-multiple flow charts
    var flowChartContainer = document.getElementById('flow-chart-container');
    if (flowChartContainer) {
      flowChartContainer.addEventListener('click', function (e) {
        var group = e.target.closest('[data-chart-month]');
        if (!group) return;
        state.monthId = group.getAttribute('data-chart-month');
        renderFlow({
          focusChartMonth: state.monthId,
          focusChartPanel: group.getAttribute('data-chart-panel')
        });
      });

      flowChartContainer.addEventListener('keydown', function (e) {
        var group = e.target.closest('[data-chart-month]');
        if (!group) return;
        var panel = group.getAttribute('data-chart-panel');
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          state.monthId = group.getAttribute('data-chart-month');
          renderFlow({ focusChartMonth: state.monthId, focusChartPanel: panel });
          return;
        }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var panelSvg = group.closest('svg');
        if (!panelSvg) return;
        var groups = Array.prototype.slice.call(panelSvg.querySelectorAll('[data-chart-month]'));
        var idx = groups.indexOf(group);
        if (idx === -1) return;
        e.preventDefault();
        var nextIdx = e.key === 'ArrowRight'
          ? (idx + 1) % groups.length
          : (idx - 1 + groups.length) % groups.length;
        state.monthId = groups[nextIdx].getAttribute('data-chart-month');
        renderFlow({ focusChartMonth: state.monthId, focusChartPanel: panel });
      });

      var handleFlowResize = function () {
        var warmWrap = document.getElementById('flow-chart-warm');
        if (!warmWrap) return;
        var rawW = warmWrap.getBoundingClientRect().width || warmWrap.clientWidth || 0;
        if (rawW <= 0) return;
        var nextW = Math.max(240, Math.round(rawW));
        if (nextW !== lastFlowPanelWidth) {
          renderFlow();
        }
      };

      if (typeof window.ResizeObserver === 'function') {
        var flowResizeObserver = new window.ResizeObserver(handleFlowResize);
        flowResizeObserver.observe(flowChartContainer);
      } else {
        window.addEventListener('resize', handleFlowResize);
      }
    }

    // 2. Funnel cohort switcher (click + arrow-key navigation)
    var cohortSwitcher = document.getElementById('cohort-switcher');
    if (cohortSwitcher) {
      cohortSwitcher.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-cohort]');
        if (!btn) return;
        state.cohortId = btn.getAttribute('data-cohort');
        renderFunnel();
      });

      cohortSwitcher.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var buttons = Array.prototype.slice.call(cohortSwitcher.querySelectorAll('[data-cohort]'));
        var idx = buttons.indexOf(document.activeElement);
        if (idx === -1) return;
        e.preventDefault();
        var nextIdx = (idx + 1) % buttons.length;
        state.cohortId = buttons[nextIdx].getAttribute('data-cohort');
        renderFunnel();
        buttons[nextIdx].focus();
      });
    }

    // 3. Staffing slider, stepper buttons, reset button
    var slider = document.getElementById('staffing-slider');
    var minusBtn = document.getElementById('staffing-minus');
    var plusBtn = document.getElementById('staffing-plus');
    var resetBtn = document.getElementById('staffing-reset');

    if (slider) {
      slider.addEventListener('input', function () {
        state.shiftSize = Number(slider.value);
        renderStaffing();
      });
    }

    if (minusBtn) {
      minusBtn.addEventListener('click', function () {
        state.shiftSize = Math.max(SOURCE.staffing.minShiftSize, state.shiftSize - 1);
        renderStaffing();
      });
    }

    if (plusBtn) {
      plusBtn.addEventListener('click', function () {
        state.shiftSize = Math.min(SOURCE.staffing.maxShiftSize, state.shiftSize + 1);
        renderStaffing();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.shiftSize = Data.getBaselineShiftSize();
        renderStaffing();
      });
    }
  }

  function init() {
    hydrateStaticAndBaseline();
    renderFlow();
    renderFunnel();
    renderStaffing();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
