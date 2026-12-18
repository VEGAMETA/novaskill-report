(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NovaSkillData = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SOURCE_DATA = Object.freeze({
    meta: Object.freeze({
      brand: 'NovaSkill',
      periodLabel: 'Июнь — август 2026',
      sources: 'CRM, телефония, платформа курса',
      footerNote: 'Июнь — август 2026. Данные CRM, телефонии и\u00A0платформы курса смоделированы для\u00A0NovaSkill'
    }),

    flow: Object.freeze({
      defaultMonthId: 'august',
      months: Object.freeze([
        Object.freeze({
          id: 'june',
          label: 'Июнь',
          shortLabel: 'Июн',
          prepositional: 'в июне',
          warmPerDay: 92,
          hotPerDay: 9
        }),
        Object.freeze({
          id: 'july',
          label: 'Июль',
          shortLabel: 'Июл',
          prepositional: 'в июле',
          warmPerDay: 127,
          hotPerDay: 14
        }),
        Object.freeze({
          id: 'august',
          label: 'Август',
          shortLabel: 'Авг',
          prepositional: 'в августе',
          warmPerDay: 176,
          hotPerDay: 18
        })
      ]),
      launches: Object.freeze({
        avgContactsPerDay: 420,
        maxContactsPerDay: 690,
        maxHotPerDay: 86,
        typicalPeakDays: 2
      })
    }),

    response: Object.freeze({
      eveningWindow: '18:30–22:30',
      eveningContactsSharePct: 64,
      medianFirstTouch: Object.freeze({
        hours: 8,
        minutes: 40
      }),
      cumulativeWithin15MinPct: 6,
      cumulativeWithin3WorkHoursPct: 34,
      autoReplyFirstPct: 65,
      contractor: Object.freeze({
        headcount: 12,
        avgOnShift: 9.2,
        callAttemptsPerPersonPerDay: 96,
        messagesPerPersonPerDay: 118,
        phoneMinutesWithRingsPerDay: 128,
        loggedActivityHoursPerDay: 6.2
      })
    }),

    funnel: Object.freeze({
      baseCount: 100,
      defaultCohortId: 'warm',
      stages: Object.freeze([
        Object.freeze({ id: 'dialog', label: 'Начали диалог' }),
        Object.freeze({ id: 'orderOrDeposit', label: 'Заказ или взнос' }),
        Object.freeze({ id: 'fullPayment14d', label: 'Полная оплата за 14 дней' })
      ]),
      cohorts: Object.freeze({
        warm: Object.freeze({
          id: 'warm',
          label: 'Тёплые контакты',
          values: Object.freeze({
            dialog: 64,
            orderOrDeposit: 18,
            fullPayment14d: 7
          })
        }),
        hot: Object.freeze({
          id: 'hot',
          label: 'Горячие заявки',
          values: Object.freeze({
            dialog: 82,
            orderOrDeposit: 61,
            fullPayment14d: 43
          })
        })
      })
    }),

    staffing: Object.freeze({
      dailyUsefulHoursRequired: 48,
      usefulHoursPerShift: 7,
      daysPerWeek: 7,
      shiftsPerWeek6x1: 6,
      shiftsPerWeek5x2: 5,
      reserveRatePct: 20,
      minShiftSize: 4,
      maxShiftSize: 12
    }),

    recommendation: Object.freeze({
      pilotWeeks: 4,
      maturationDays: 14,
      eveningWindow: '18:30–22:30'
    })
  });

  function formatRuNumber(value, decimals) {
    const fixed = typeof decimals === 'number' ? value.toFixed(decimals) : String(value);
    return fixed.replace('.', ',');
  }

  function formatSignedHours(hours) {
    if (hours > 0) return '+' + hours + '\u00A0ч';
    if (hours < 0) return '\u2212' + Math.abs(hours) + '\u00A0ч';
    return '0\u00A0ч';
  }

  function formatMedianTouch(median) {
    return median.hours + '\u00A0ч ' + median.minutes + '\u00A0мин';
  }

  function formatHoursMinutes(hoursDecimal) {
    const totalMinutes = Math.round(hoursDecimal * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (minutes === 0) {
      return hours + '\u00A0ч';
    }
    return hours + '\u00A0ч ' + minutes + '\u00A0мин';
  }

  function pluralizeRuHours(value) {
    const abs = Math.abs(Math.round(value));
    const mod100 = abs % 100;
    const mod10 = abs % 10;
    if (mod100 >= 11 && mod100 <= 14) return 'часов';
    if (mod10 === 1) return 'час';
    if (mod10 >= 2 && mod10 <= 4) return 'часа';
    return 'часов';
  }

  function getMonthById(monthId) {
    const found = SOURCE_DATA.flow.months.find(function (m) {
      return m.id === monthId;
    });
    return found || SOURCE_DATA.flow.months[SOURCE_DATA.flow.months.length - 1];
  }

  function calculateFlowMetrics(monthId) {
    const months = SOURCE_DATA.flow.months;
    const first = months[0];
    const last = months[months.length - 1];
    const selected = getMonthById(monthId);

    const warmGrowthSummerPct = Math.round(
      ((last.warmPerDay - first.warmPerDay) / first.warmPerDay) * 100
    );
    const hotGrowthSummerPct = Math.round(
      ((last.hotPerDay - first.hotPerDay) / first.hotPerDay) * 100
    );

    const warmToHotRatio = selected.warmPerDay / selected.hotPerDay;

    const maxWarm = months.reduce(function (acc, m) {
      return Math.max(acc, m.warmPerDay);
    }, 0);
    const chartMax = Math.ceil(maxWarm / 20) * 20; // 180 -> give headroom 200
    const yAxisMax = chartMax === maxWarm ? chartMax + 20 : Math.max(200, chartMax);

    return {
      selectedMonth: selected,
      warmToHotRatio: warmToHotRatio,
      warmToHotRatioFormatted: formatRuNumber(warmToHotRatio, 1) + '\u00A0:\u00A01',
      warmGrowthSummerPct: warmGrowthSummerPct,
      hotGrowthSummerPct: hotGrowthSummerPct,
      yAxisMax: yAxisMax,
      monthsWithDerived: months.map(function (m) {
        const ratio = m.warmPerDay / m.hotPerDay;
        return {
          id: m.id,
          label: m.label,
          shortLabel: m.shortLabel,
          prepositional: m.prepositional,
          warmPerDay: m.warmPerDay,
          hotPerDay: m.hotPerDay,
          warmToHotRatio: ratio,
          warmToHotRatioFormatted: formatRuNumber(ratio, 1) + '\u00A0:\u00A01',
          isSelected: m.id === selected.id
        };
      })
    };
  }

  function calculateFunnelMetrics(cohortId) {
    const cohorts = SOURCE_DATA.funnel.cohorts;
    const active = cohorts[cohortId] || cohorts[SOURCE_DATA.funnel.defaultCohortId];
    const warm = cohorts.warm;
    const hot = cohorts.hot;

    const paymentMultiplier = hot.values.fullPayment14d / warm.values.fullPayment14d;
    const paymentDiff = hot.values.fullPayment14d - warm.values.fullPayment14d;

    const stages = SOURCE_DATA.funnel.stages.map(function (stage) {
      const value = active.values[stage.id];
      return {
        id: stage.id,
        label: stage.label,
        value: value,
        pctOfBase: (value / SOURCE_DATA.funnel.baseCount) * 100,
        warmValue: warm.values[stage.id],
        hotValue: hot.values[stage.id]
      };
    });

    return {
      activeCohort: active,
      baseCount: SOURCE_DATA.funnel.baseCount,
      stages: stages,
      paymentMultiplier: paymentMultiplier,
      paymentMultiplierFormatted: formatRuNumber(paymentMultiplier, 1),
      paymentDiff: paymentDiff
    };
  }

  function getBaselineShiftSize() {
    const s = SOURCE_DATA.staffing;
    return Math.ceil(s.dailyUsefulHoursRequired / s.usefulHoursPerShift);
  }

  function calculateStaffing(rawShiftSize) {
    const s = SOURCE_DATA.staffing;
    const baselineShiftSize = getBaselineShiftSize();
    const parsed = Number.isFinite(Number(rawShiftSize)) ? Math.round(Number(rawShiftSize)) : baselineShiftSize;
    const shiftSize = Math.min(s.maxShiftSize, Math.max(s.minShiftSize, parsed));

    const exactRequiredManagers = s.dailyUsefulHoursRequired / s.usefulHoursPerShift;
    const hoursPerManager = s.dailyUsefulHoursRequired / shiftSize;
    const capacityHours = s.usefulHoursPerShift * shiftSize;
    const maxCapacityHours = s.usefulHoursPerShift * s.maxShiftSize;
    const balanceHours = capacityHours - s.dailyUsefulHoursRequired;

    let statusKey = 'balance';
    let statusLabel = 'Баланс';
    let statusSummary = 'Семь менеджеров справятся за\u00A0смену. Останется один час на\u00A0всю команду.';
    if (shiftSize < baselineShiftSize) {
      statusKey = 'deficit';
      statusLabel = 'Дефицит';
      statusSummary =
        'Не\u00A0хватает ' +
        Math.abs(balanceHours) +
        '\u00A0' +
        pluralizeRuHours(balanceHours) +
        ' за\u00A0смену\u00A0— очередь будет расти.';
    } else if (shiftSize > baselineShiftSize) {
      statusKey = 'reserve';
      statusLabel = 'Резерв';
      statusSummary =
        'Останется ' +
        balanceHours +
        '\u00A0' +
        pluralizeRuHours(balanceHours) +
        ' запаса на\u00A0всю команду.';
    }

    const capacityBarResult =
      balanceHours < 0
        ? capacityHours + ' из\u00A0' + s.dailyUsefulHoursRequired + '\u00A0ч'
        : capacityHours + '\u00A0ч при\u00A0норме ' + s.dailyUsefulHoursRequired;
    const capacityBarTargetPct = (s.dailyUsefulHoursRequired / maxCapacityHours) * 100;
    const capacityBarCoveredPct =
      (Math.min(capacityHours, s.dailyUsefulHoursRequired) / maxCapacityHours) * 100;
    const capacityBarDeficitPct =
      balanceHours < 0 ? (Math.abs(balanceHours) / maxCapacityHours) * 100 : 0;
    const capacityBarReservePct =
      balanceHours > 0 ? (balanceHours / maxCapacityHours) * 100 : 0;

    const weeklyPersonShifts = shiftSize * s.daysPerWeek;
    const headcount6x1Exact = weeklyPersonShifts / s.shiftsPerWeek6x1;
    const headcount6x1 = Math.ceil(weeklyPersonShifts / s.shiftsPerWeek6x1);
    const headcount5x2Exact = weeklyPersonShifts / s.shiftsPerWeek5x2;
    const headcount5x2 = Math.ceil(weeklyPersonShifts / s.shiftsPerWeek5x2);

    // Exact integer ceiling for +20% reserve on integer 5/2 base to avoid floating-point drift
    const reserveNumerator = headcount5x2 * (100 + s.reserveRatePct);
    const headcountWithReserveExact = reserveNumerator / 100;
    const headcountWithReserve = Math.floor((reserveNumerator + 99) / 100);
    const reserveHeadcountDelta = headcountWithReserve - headcount5x2;

    return {
      shiftSize: shiftSize,
      isBaseline: shiftSize === baselineShiftSize,
      baselineShiftSize: baselineShiftSize,
      dailyUsefulHoursRequired: s.dailyUsefulHoursRequired,
      usefulHoursPerShift: s.usefulHoursPerShift,
      exactRequiredManagers: exactRequiredManagers,
      hoursPerManager: hoursPerManager,
      hoursPerManagerHM: formatHoursMinutes(hoursPerManager),
      hoursPerManagerFormatted: formatRuNumber(hoursPerManager, 2) + '\u00A0ч',
      capacityHours: capacityHours,
      maxCapacityHours: maxCapacityHours,
      capacityBarResult: capacityBarResult,
      capacityBarTargetPct: capacityBarTargetPct,
      capacityBarCoveredPct: capacityBarCoveredPct,
      capacityBarDeficitPct: capacityBarDeficitPct,
      capacityBarReservePct: capacityBarReservePct,
      balanceHours: balanceHours,
      balanceHoursFormatted: formatSignedHours(balanceHours),
      balanceLabel: balanceHours < 0 ? 'Нехватка за\u00A0смену' : 'Запас за\u00A0смену',
      statusKey: statusKey,
      statusLabel: statusLabel,
      statusSummary: statusSummary,
      weeklyPersonShifts: weeklyPersonShifts,
      headcount6x1Exact: headcount6x1Exact,
      headcount6x1: headcount6x1,
      headcount5x2Exact: headcount5x2Exact,
      headcount5x2: headcount5x2,
      reserveRatePct: s.reserveRatePct,
      headcountWithReserveExact: headcountWithReserveExact,
      headcountWithReserve: headcountWithReserve,
      reserveHeadcountDelta: reserveHeadcountDelta
    };
  }

  function getBaselineKpis() {
    const flow = calculateFlowMetrics(SOURCE_DATA.flow.defaultMonthId);
    const baselineStaffing = calculateStaffing(getBaselineShiftSize());

    return {
      warmGrowthPct: flow.warmGrowthSummerPct,
      warmGrowthFormatted: '+' + flow.warmGrowthSummerPct + '\u00A0%',
      medianFirstTouchFormatted: formatMedianTouch(SOURCE_DATA.response.medianFirstTouch),
      baselineShiftSize: baselineStaffing.shiftSize,
      baselineHeadcountWithReserve: baselineStaffing.headcountWithReserve,
      baselineStaffing: baselineStaffing
    };
  }

  return Object.freeze({
    SOURCE_DATA: SOURCE_DATA,
    formatRuNumber: formatRuNumber,
    formatSignedHours: formatSignedHours,
    formatMedianTouch: formatMedianTouch,
    formatHoursMinutes: formatHoursMinutes,
    pluralizeRuHours: pluralizeRuHours,
    getMonthById: getMonthById,
    calculateFlowMetrics: calculateFlowMetrics,
    calculateFunnelMetrics: calculateFunnelMetrics,
    getBaselineShiftSize: getBaselineShiftSize,
    calculateStaffing: calculateStaffing,
    getBaselineKpis: getBaselineKpis
  });
});
