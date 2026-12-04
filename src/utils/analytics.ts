import { AlertSignal, PulseDataSet, TabId } from '../types/bi';
import { formatBYN, formatCompactBYN } from './formatters';

export interface ComputedSummary {
  totalCashBalance: number;
  positiveAccountsSum: number;
  negativeAccountsSum: number;
  negativeAccountsCount: number;
  positiveAccountsCount: number;
  bankBalance: number;
  cashBalance: number;
  dailyCashDelta: number;

  weOwe: number;
  theyOwe: number;
  inventoryBalance: number;
  netWorkingBalance: number;
  debtsNetSaldo: number;

  totalOverdueDebtors: number;
  criticalDebtorsOverdueSum: number;
  criticalDebtorsCount: number;
  totalOverdueCreditors: number;
  overdueCreditorsCount: number;

  bddsPlanTotal: number;
  bddsFactTotal: number;
  bddsPlannedFactTotal: number;
  bddsPlannedDeviationTotal: number;
  bddsPlannedCount: number;
  bddsUnplannedFactTotal: number;
  bddsUnplannedCount: number;
  bddsDeviationTotal: number;
  bddsOverrunCount: number;

  totalCounterpartyRevenue: number;
  deficitCount: number;
  deficitLostProfitWeek: number;
  deficitOrderSum: number;
  frozenTotalSum: number;
  frozenCount: number;
  frozenAvgDays: number;

  operationsTotalCount: number;
  signals: AlertSignal[];
}

export function computeAnalytics(data: PulseDataSet): ComputedSummary {
  const accounts = data.Деньги_и_Кассы;
  const totalCashBalance = accounts.reduce((acc, a) => acc + a.Остаток_BYN, 0);
  const positiveAccounts = accounts.filter((a) => a.Остаток_BYN >= 0);
  const negativeAccounts = accounts.filter((a) => a.Остаток_BYN < 0);
  const positiveAccountsSum = positiveAccounts.reduce((acc, a) => acc + a.Остаток_BYN, 0);
  const negativeAccountsSum = negativeAccounts.reduce((acc, a) => acc + a.Остаток_BYN, 0);
  const bankBalance = accounts
    .filter((a) => a.Тип_Счета === 'bank')
    .reduce((acc, a) => acc + a.Остаток_BYN, 0);
  const cashBalance = accounts
    .filter((a) => a.Тип_Счета === 'cash')
    .reduce((acc, a) => acc + a.Остаток_BYN, 0);
  const dailyCashDelta = accounts.reduce((acc, a) => acc + a.Изменение_За_День_BYN, 0);

  const summaryRow = data.Сводка_Баланс[0];
  const theyOwe =
    summaryRow?.Нам_Должны_BYN ??
    data.Дебиторы.reduce((acc, d) => acc + d.Общая_Задолженность_BYN, 0);
  const weOwe =
    summaryRow?.Мы_Должны_BYN ??
    data.Кредиторы.reduce((acc, c) => acc + c.Сумма_к_Оплате_BYN, 0);
  const inventoryBalance =
    summaryRow?.Запасы_BYN ??
    data.Склады_и_Остатки.reduce((acc, w) => acc + w.Себестоимость_Запасов_BYN, 0);
  const netWorkingBalance = theyOwe + inventoryBalance - weOwe;
  const debtsNetSaldo = theyOwe - weOwe;

  const totalOverdueDebtors = data.Дебиторы.reduce(
    (acc, d) => acc + d.В_том_числе_Просрочено_BYN,
    0
  );
  const criticalDebtors = data.Дебиторы.filter(
    (d) => String(d.Статус ?? '').trim().toLowerCase() === 'critical'
  );
  const criticalDebtorsOverdueSum = criticalDebtors.reduce(
    (acc, d) => acc + d.В_том_числе_Просрочено_BYN,
    0
  );
  const totalOverdueCreditors = data.Кредиторы.reduce(
    (acc, c) => acc + c.Просрочено_Нами_BYN,
    0
  );
  const overdueCreditors = data.Кредиторы.filter((c) => {
    const st = c.Статус_Оплаты.trim().toLowerCase();
    return st === 'overdue' || st.includes('просроч') || c.Просрочено_Нами_BYN > 0;
  });

  const plannedBddsRows = data.БДДС.filter((b) => b.План_BYN > 0);
  const unplannedBddsRows = data.БДДС.filter((b) => b.План_BYN === 0 && b.Факт_BYN > 0);

  const bddsPlanTotal = plannedBddsRows.reduce((acc, b) => acc + b.План_BYN, 0);
  const bddsFactTotal = data.БДДС.reduce((acc, b) => acc + b.Факт_BYN, 0);
  const bddsPlannedFactTotal = plannedBddsRows.reduce((acc, b) => acc + b.Факт_BYN, 0);
  const bddsPlannedDeviationTotal = plannedBddsRows.reduce((acc, b) => acc + b.Отклонение_BYN, 0);
  const bddsUnplannedFactTotal = unplannedBddsRows.reduce((acc, b) => acc + b.Факт_BYN, 0);
  const bddsDeviationTotal = bddsPlannedDeviationTotal;
  const bddsOverruns = plannedBddsRows.filter((b) => b.Отклонение_BYN > 0);

  const totalCounterpartyRevenue = data.Выручка_Контрагенты.reduce(
    (acc, r) => acc + r.Сумма_Выручки_BYN,
    0
  );

  const deficitCount = data.Дефицит_Товаров.length;
  const deficitLostProfitWeek = data.Дефицит_Товаров.reduce(
    (acc, d) => acc + d.Упущенная_Выгода_Нед_BYN,
    0
  );
  const deficitOrderSum = data.Дефицит_Товаров.reduce(
    (acc, d) => acc + d.Рекомендован_Заказ_BYN,
    0
  );

  const frozenCount = data.Замороженные_Деньги.length;
  const frozenTotalSum = data.Замороженные_Деньги.reduce(
    (acc, f) => acc + f.Заморожено_В_Закупке_BYN,
    0
  );
  const frozenAvgDays =
    frozenCount > 0
      ? Math.round(
          data.Замороженные_Деньги.reduce((acc, f) => acc + f.Дней_Без_Движения, 0) /
            frozenCount
        )
      : 0;

  const operationsTotalCount =
    data.КП_Выставлено.length +
    data.Заказы_Резерв.length +
    data.Заказы_Не_Отгружено.length +
    data.Заказы_Отгружено.length +
    data.Возвраты_Покупателей.length +
    data.Возвраты_Поставщику.length +
    data.Списание_Хоз_Расходы.length;

  const signals: AlertSignal[] = [];

  if (totalCashBalance < 0) {
    signals.push({
      id: 'sig-cash-total-neg',
      severity: 'critical',
      title: 'Отрицательное общее сальдо счетов',
      detail: 'Суммарный остаток по банкам и кассам ушёл в минус.',
      metric: formatBYN(totalCashBalance),
      targetTab: 'money',
    });
  } else if (negativeAccounts.length > 0) {
    signals.push({
      id: 'sig-overdraft',
      severity: 'critical',
      title: `Овердрафт на счетах (${negativeAccounts.length})`,
      detail: negativeAccounts.map((a) => a.Наименование_Счета).join(', '),
      metric: formatBYN(negativeAccountsSum),
      targetTab: 'money',
    });
  }

  if (bddsDeviationTotal > 0 || bddsOverruns.length > 0) {
    const topOverrun = [...bddsOverruns].sort((a, b) => b.Отклонение_BYN - a.Отклонение_BYN)[0];
    signals.push({
      id: 'sig-bdds-overrun',
      severity: bddsDeviationTotal > 0 ? 'critical' : 'warning',
      title: `Перерасход БДДС (${bddsOverruns.length} ст.)`,
      detail: topOverrun
        ? `Лидер: ${topOverrun.Статья_Расходов} (+${formatCompactBYN(topOverrun.Отклонение_BYN)})`
        : 'Превышение планового бюджета расходов',
      metric:
        bddsDeviationTotal > 0
          ? `+${formatCompactBYN(bddsDeviationTotal)}`
          : `${bddsOverruns.length} ст.`,
      targetTab: 'money',
    });
  }

  if (criticalDebtors.length > 0) {
    signals.push({
      id: 'sig-debtors-crit',
      severity: 'critical',
      title: `Критическая просрочка ДЗ (${criticalDebtors.length})`,
      detail: `Просрочено критическими дебиторами: ${formatBYN(criticalDebtorsOverdueSum)}`,
      metric: formatCompactBYN(criticalDebtorsOverdueSum),
      targetTab: 'debts',
    });
  }

  if (overdueCreditors.length > 0 || totalOverdueCreditors > 0) {
    signals.push({
      id: 'sig-creditors-overdue',
      severity: 'critical',
      title: `Просроченная кредиторка (${overdueCreditors.length})`,
      detail: `Просрочено нами поставщикам: ${formatBYN(totalOverdueCreditors)}`,
      metric: formatCompactBYN(totalOverdueCreditors),
      targetTab: 'debts',
    });
  }

  if (deficitCount > 0) {
    signals.push({
      id: 'sig-deficit',
      severity: 'warning',
      title: `Дефицит товаров (${deficitCount} поз.)`,
      detail: `Упущенная выгода: ${formatBYN(deficitLostProfitWeek)}/нед`,
      metric: `-${formatCompactBYN(deficitLostProfitWeek)}/нед`,
      targetTab: 'warehouse',
      subTab: 'deficit',
    });
  }

  if (frozenTotalSum > 0) {
    signals.push({
      id: 'sig-frozen',
      severity: 'warning',
      title: `Заморожено в неликвидах (${frozenCount})`,
      detail: `Средний простой: ${frozenAvgDays} дн.`,
      metric: formatCompactBYN(frozenTotalSum),
      targetTab: 'warehouse',
      subTab: 'frozen',
    });
  }

  return {
    totalCashBalance,
    positiveAccountsSum,
    negativeAccountsSum,
    negativeAccountsCount: negativeAccounts.length,
    positiveAccountsCount: positiveAccounts.length,
    bankBalance,
    cashBalance,
    dailyCashDelta,
    weOwe,
    theyOwe,
    inventoryBalance,
    netWorkingBalance,
    debtsNetSaldo,
    totalOverdueDebtors,
    criticalDebtorsOverdueSum,
    criticalDebtorsCount: criticalDebtors.length,
    totalOverdueCreditors,
    overdueCreditorsCount: overdueCreditors.length,
    bddsPlanTotal,
    bddsFactTotal,
    bddsPlannedFactTotal,
    bddsPlannedDeviationTotal,
    bddsPlannedCount: plannedBddsRows.length,
    bddsUnplannedFactTotal,
    bddsUnplannedCount: unplannedBddsRows.length,
    bddsDeviationTotal,
    bddsOverrunCount: bddsOverruns.length,
    totalCounterpartyRevenue,
    deficitCount,
    deficitLostProfitWeek,
    deficitOrderSum,
    frozenTotalSum,
    frozenCount,
    frozenAvgDays,
    operationsTotalCount,
    signals,
  };
}

export interface SearchHit {
  id: string;
  categoryLabel: string;
  title: string;
  subtitle: string;
  metric?: string;
  targetTab: TabId;
  subTab?: string;
}

export function searchAcrossDataset(data: PulseDataSet, query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];

  for (const item of data.Дефицит_Товаров) {
    if (
      item.Артикул.toLowerCase().includes(q) ||
      item.Наименование.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `hit-def-${item.ID}`,
        categoryLabel: 'Дефицит склада',
        title: item.Наименование,
        subtitle: `Арт. ${item.Артикул} · Остаток: ${item.Текущий_Остаток} ${item.Ед_Изм}`,
        metric: `-${formatBYN(item.Упущенная_Выгода_Нед_BYN)}/нед`,
        targetTab: 'warehouse',
        subTab: 'deficit',
      });
    }
    if (hits.length >= 20) break;
  }

  for (const item of data.Анализ_Номенклатуры) {
    if (item.Номенклатура.toLowerCase().includes(q) || item.Категория.toLowerCase().includes(q)) {
      hits.push({
        id: `hit-nom-${item.ID}`,
        categoryLabel: 'Номенклатура',
        title: item.Номенклатура,
        subtitle: `${item.Категория} · Кол-во: ${item.Количество}`,
        metric: formatBYN(item.Выручка_Без_НДС_BYN),
        targetTab: 'sales',
        subTab: 'nomenclature',
      });
    }
    if (hits.length >= 25) break;
  }

  for (const item of data.Замороженные_Деньги) {
    if (
      item.Артикул.toLowerCase().includes(q) ||
      item.Наименование.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `hit-frz-${item.ID}`,
        categoryLabel: 'Заморожено',
        title: item.Наименование,
        subtitle: `${item.Артикул} · ${item.Дней_Без_Движения} дн. без движения`,
        metric: formatBYN(item.Заморожено_В_Закупке_BYN),
        targetTab: 'warehouse',
        subTab: 'frozen',
      });
    }
    if (hits.length >= 30) break;
  }

  for (const d of data.Дебиторы) {
    if (d.Контрагент_Должник.toLowerCase().includes(q) || d.УНП.toLowerCase().includes(q)) {
      hits.push({
        id: `hit-deb-${d.ID}`,
        categoryLabel: 'Дебитор',
        title: d.Контрагент_Должник,
        subtitle: `УНП ${d.УНП} · Менеджер: ${d.Ответственный_Менеджер}`,
        metric: formatBYN(d.Общая_Задолженность_BYN),
        targetTab: 'debts',
      });
    }
  }

  for (const c of data.Кредиторы) {
    if (c.Поставщик_Кредитор.toLowerCase().includes(q)) {
      hits.push({
        id: `hit-crd-${c.ID}`,
        categoryLabel: 'Кредитор',
        title: c.Поставщик_Кредитор,
        subtitle: `Срок: ${c.Срок_Оплаты}`,
        metric: formatBYN(c.Сумма_к_Оплате_BYN),
        targetTab: 'debts',
      });
    }
  }

  for (const m of data.Оптовые_Менеджеры) {
    if (m.ФИО_Менеджера.toLowerCase().includes(q) || m.Отдел.toLowerCase().includes(q)) {
      hits.push({
        id: `hit-mgr-${m.ID}`,
        categoryLabel: 'Менеджер',
        title: m.ФИО_Менеджера,
        subtitle: m.Отдел,
        metric: formatBYN(m.Выручка_BYN),
        targetTab: 'sales',
        subTab: 'managers',
      });
    }
  }

  for (const b of data.БДДС) {
    if (b.Статья_Расходов.toLowerCase().includes(q)) {
      hits.push({
        id: `hit-bdds-${b.ID}`,
        categoryLabel: 'Статья БДДС',
        title: b.Статья_Расходов,
        subtitle: `План: ${formatBYN(b.План_BYN)}`,
        metric: formatBYN(b.Факт_BYN),
        targetTab: 'money',
      });
    }
  }

  return hits.slice(0, 14);
}
