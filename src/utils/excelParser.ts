import * as XLSX from 'xlsx';
import {
  AbcXyzRow,
  BddsRow,
  DatasetMetadata,
  FrozenMoneyRow,
  PulseDataSet,
  PurchaseRecRow,
  SHEET_SCHEMAS,
  SheetName,
  SheetValidationReport,
} from '../types/bi';
import { extractSnapshotDateFromFilename, safeNumber, safeString } from './formatters';

function formatExcelCellDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const dd = String(value.getDate()).padStart(2, '0');
    const mm = String(value.getMonth() + 1).padStart(2, '0');
    const yyyy = value.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }
  if (typeof value === 'number' && value > 25000 && value < 70000) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      const dd = String(parsed.d).padStart(2, '0');
      const mm = String(parsed.m).padStart(2, '0');
      return `${dd}.${mm}.${parsed.y}`;
    }
  }
  return safeString(value);
}

function normalizeHeaderKey(key: string): string {
  return key
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/[()]/g, '')
    .replace(/\s+/g, '_')
    .toLowerCase();
}

const COLUMN_ALIASES: Record<string, string> = {
  план: 'План_BYN',
  план_бддс: 'План_BYN',
  план_руб: 'План_BYN',
  плановый_расход: 'План_BYN',
  план_расходов: 'План_BYN',
  плановая_сумма: 'План_BYN',
  бюджет: 'План_BYN',
  бюджет_byn: 'План_BYN',
  факт: 'Факт_BYN',
  факт_бддс: 'Факт_BYN',
  фактический_расход: 'Факт_BYN',
  факт_расходов: 'Факт_BYN',
  фактическая_сумма: 'Факт_BYN',
  отклонение: 'Отклонение_BYN',
  статья: 'Статья_Расходов',
  статья_бддс: 'Статья_Расходов',
  статья_расхода: 'Статья_Расходов',
  наименование_статьи: 'Статья_Расходов',
};

function findMatchingSheetName(workbook: XLSX.WorkBook, expected: SheetName): string | null {
  if (workbook.SheetNames.includes(expected)) return expected;
  const target = expected.toLowerCase().replace(/\s+/g, '_');
  const found = workbook.SheetNames.find(
    (s) => s.trim().toLowerCase().replace(/\s+/g, '_') === target
  );
  return found ?? null;
}

function normalizeSheetRows(
  worksheet: XLSX.WorkSheet | undefined,
  expectedColumns: readonly string[]
): { rows: Record<string, unknown>[]; missingColumns: string[] } {
  if (!worksheet) {
    return { rows: [], missingColumns: [...expectedColumns] };
  }

  // Read raw 2D array first so we detect headers even when there are 0 data rows or title rows above
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (matrix.length === 0) {
    return { rows: [], missingColumns: [...expectedColumns] };
  }

  // Find the best header row in the first 10 rows
  let headerRowIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(10, matrix.length);
  for (let r = 0; r < maxScan; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;
    let score = 0;
    for (const cell of row) {
      const h = safeString(cell);
      if (!h) continue;
      const norm = normalizeHeaderKey(h);
      const aliased = COLUMN_ALIASES[norm] ? normalizeHeaderKey(COLUMN_ALIASES[norm]) : norm;
      if (
        expectedColumns.some(
          (exp) => normalizeHeaderKey(exp) === norm || normalizeHeaderKey(exp) === aliased
        )
      ) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = r;
    }
  }

  const rawHeaders = (matrix[headerRowIdx] || []).map((cell) => safeString(cell));
  if (rawHeaders.every((h) => h === '')) {
    return { rows: [], missingColumns: [...expectedColumns] };
  }

  const normalizedMap = new Map<number, string>();
  const presentNormalized = new Set<string>();

  rawHeaders.forEach((h, colIdx) => {
    if (!h) return;
    const norm = normalizeHeaderKey(h);
    const aliasTarget = COLUMN_ALIASES[norm];
    const matchedExpected =
      expectedColumns.find((exp) => normalizeHeaderKey(exp) === norm) ??
      (aliasTarget
        ? expectedColumns.find((exp) => normalizeHeaderKey(exp) === normalizeHeaderKey(aliasTarget))
        : undefined);

    if (matchedExpected) {
      presentNormalized.add(normalizeHeaderKey(matchedExpected));
      normalizedMap.set(colIdx, matchedExpected);
    } else {
      presentNormalized.add(norm);
      normalizedMap.set(colIdx, h.trim());
    }
  });

  const missingColumns = expectedColumns.filter(
    (col) => !presentNormalized.has(normalizeHeaderKey(col))
  );

  // If zero expected headers matched on the sheet, do not treat arbitrary rows as structured data
  if (bestScore <= 0 && expectedColumns.length > 0) {
    return { rows: [], missingColumns: [...expectedColumns] };
  }

  const rows: Record<string, unknown>[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const rawRow = matrix[r];
    if (!Array.isArray(rawRow)) continue;
    const hasAnyValue = rawRow.some(
      (cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''
    );
    if (!hasAnyValue) continue;

    const obj: Record<string, unknown> = {};
    let hasMappedValue = false;
    normalizedMap.forEach((colName, colIdx) => {
      const cellVal = rawRow[colIdx];
      if (cellVal !== null && cellVal !== undefined && String(cellVal).trim() !== '') {
        hasMappedValue = true;
      }
      obj[colName] = cellVal;
    });
    if (hasMappedValue) {
      rows.push(obj);
    }
  }

  return { rows, missingColumns };
}

function parseAccountType(value: unknown): string {
  const raw = safeString(value, '').toLowerCase();
  if (!raw) return '';
  if (raw === 'cash' || raw.includes('касс') || raw.includes('налич')) return 'cash';
  if (raw === 'bank' || raw.includes('банк') || raw.includes('р/с') || raw.includes('расч')) {
    return 'bank';
  }
  return safeString(value, '');
}

function parseAbcRows(rows: Record<string, unknown>[]): AbcXyzRow[] {
  return rows
    .map((r) => ({
      ID: safeString(r.ID, ''),
      SKU: safeString(r.SKU, ''),
      Товар: safeString(r.Товар, ''),
      Категория: safeString(r.Категория, ''),
      Выручка_BYN: safeNumber(r.Выручка_BYN),
      Прибыль_BYN: safeNumber(r.Прибыль_BYN),
      'Маржа_%': safeNumber(r['Маржа_%']),
      ABC_XYZ: safeString(r.ABC_XYZ, ''),
      Остаток: safeNumber(r.Остаток),
      Статус: safeString(r.Статус, ''),
    }))
    .filter(
      (r) =>
        r.ID !== '' ||
        r.SKU !== '' ||
        r.Товар !== '' ||
        r.Выручка_BYN !== 0 ||
        r.Прибыль_BYN !== 0 ||
        r.Остаток !== 0
    );
}

function convertFirmPbsBufferToXlsxArray(buffer: ArrayBuffer): Uint8Array {
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < 4) {
    throw new Error('Файл .pbs повреждён или пуст.');
  }
  // Secretly normalize .pbs container (renamed .xlsx OpenXML/OLE2 binary) into an in-memory .xlsx buffer
  const xlsxCopy = new Uint8Array(bytes.byteLength);
  xlsxCopy.set(bytes);
  return xlsxCopy;
}

export function parseExcelWorkbook(
  buffer: ArrayBuffer,
  fileName: string
): { data: PulseDataSet; metadata: DatasetMetadata } {
  let workbook: XLSX.WorkBook;
  try {
    const internalXlsxBytes = convertFirmPbsBufferToXlsxArray(buffer);
    workbook = XLSX.read(internalXlsxBytes, { type: 'array', cellDates: true });
  } catch (err) {
    throw new Error(
      err instanceof Error && err.message.includes('.pbs')
        ? err.message
        : 'Не удалось прочитать файл выгрузки .pbs. Проверьте целостность файла.'
    );
  }
  const validationReport: SheetValidationReport[] = [];

  const getRows = (sheetName: SheetName): Record<string, unknown>[] => {
    const schema = SHEET_SCHEMAS.find((s) => s.name === sheetName)!;
    const matched = findMatchingSheetName(workbook, sheetName);
    if (!matched) {
      validationReport.push({
        sheetName,
        present: false,
        rowCount: 0,
        missingColumns: [...schema.columns],
      });
      return [];
    }
    const { rows, missingColumns } = normalizeSheetRows(
      workbook.Sheets[matched],
      schema.columns
    );
    validationReport.push({
      sheetName,
      present: true,
      rowCount: rows.length,
      missingColumns,
    });
    return rows;
  };

  const data: PulseDataSet = {
    Деньги_и_Кассы: getRows('Деньги_и_Кассы').map((r) => ({
      ID: safeString(r.ID, ''),
      Наименование_Счета: safeString(r.Наименование_Счета, ''),
      Банк_или_Точка: safeString(r.Банк_или_Точка, ''),
      Тип_Счета: parseAccountType(r.Тип_Счета),
      Остаток_BYN: safeNumber(r.Остаток_BYN),
      Валюта: safeString(r.Валюта, ''),
      Изменение_За_День_BYN: safeNumber(r.Изменение_За_День_BYN),
    })),
    Дебиторы: getRows('Дебиторы').map((r) => ({
      ID: safeString(r.ID, ''),
      Контрагент_Должник: safeString(r.Контрагент_Должник, ''),
      УНП: safeString(r.УНП, ''),
      Общая_Задолженность_BYN: safeNumber(r.Общая_Задолженность_BYN),
      В_том_числе_Просрочено_BYN: safeNumber(r.В_том_числе_Просрочено_BYN),
      Срок_Просрочки_Дней: safeNumber(r.Срок_Просрочки_Дней),
      Ответственный_Менеджер: safeString(r.Ответственный_Менеджер, ''),
      Статус: safeString(r.Статус, ''),
    })),
    Кредиторы: getRows('Кредиторы').map((r) => ({
      ID: safeString(r.ID, ''),
      Поставщик_Кредитор: safeString(r.Поставщик_Кредитор, ''),
      Сумма_к_Оплате_BYN: safeNumber(r.Сумма_к_Оплате_BYN),
      Срок_Оплаты: formatExcelCellDate(r.Срок_Оплаты),
      Просрочено_Нами_BYN: safeNumber(r.Просрочено_Нами_BYN),
      Статус_Оплаты: safeString(r.Статус_Оплаты, ''),
    })),
    Склады_и_Остатки: getRows('Склады_и_Остатки').map((r) => ({
      ID: safeString(r.ID, ''),
      Склад: safeString(r.Склад, ''),
      Себестоимость_Запасов_BYN: safeNumber(r.Себестоимость_Запасов_BYN),
      Розничная_Стоимость_BYN: safeNumber(r.Розничная_Стоимость_BYN),
      Количество_SKU: safeNumber(r.Количество_SKU),
      Оборачиваемость_Дней: safeNumber(r.Оборачиваемость_Дней),
    })),
    Оптовые_Менеджеры: getRows('Оптовые_Менеджеры').map((r) => {
      const plan = safeNumber(r.План_BYN);
      const rev = safeNumber(r.Выручка_BYN);
      const hasExplicitDev =
        r.Отклонение_От_Плана_BYN !== undefined &&
        r.Отклонение_От_Плана_BYN !== null &&
        String(r.Отклонение_От_Плана_BYN).trim() !== '';
      return {
        ID: safeString(r.ID, ''),
        ФИО_Менеджера: safeString(r.ФИО_Менеджера, ''),
        Отдел: safeString(r.Отдел, ''),
        План_BYN: plan,
        Выручка_BYN: rev,
        Отклонение_От_Плана_BYN: hasExplicitDev
          ? safeNumber(r.Отклонение_От_Плана_BYN)
          : Number((rev - plan).toFixed(2)),
        Прибыль_BYN: safeNumber(r.Прибыль_BYN),
        'Маржинальность_%': safeNumber(r['Маржинальность_%']),
        Количество_Заказов: safeNumber(r.Количество_Заказов),
        Дебиторская_Задолженность_BYN: safeNumber(r.Дебиторская_Задолженность_BYN),
        Просроченная_Дебиторка_BYN: safeNumber(r.Просроченная_Дебиторка_BYN),
      };
    }),
    Календарь_ДДС: getRows('Календарь_ДДС').map((r) => ({
      День_Недели: safeString(r.День_Недели, ''),
      Дата: formatExcelCellDate(r.Дата),
      Ожидаемый_Приход_BYN: safeNumber(r.Ожидаемый_Приход_BYN),
      Плановый_Расход_BYN: safeNumber(r.Плановый_Расход_BYN),
      Ключевые_События: safeString(r.Ключевые_События, ''),
    })),
    Выручка_Контрагенты: getRows('Выручка_Контрагенты').map((r) => ({
      ID: safeString(r.ID, ''),
      Контрагент: safeString(r.Контрагент, ''),
      Сумма_Выручки_BYN: safeNumber(r.Сумма_Выручки_BYN),
    })),
    Анализ_Номенклатуры: getRows('Анализ_Номенклатуры').map((r) => ({
      ID: safeString(r.ID, ''),
      Категория: safeString(r.Категория, ''),
      Номенклатура: safeString(r.Номенклатура, ''),
      Количество: safeNumber(r.Количество),
      Выручка_Без_НДС_BYN: safeNumber(r.Выручка_Без_НДС_BYN),
      Себестоимость_BYN: safeNumber(r.Себестоимость_BYN),
      Валовая_Прибыль_BYN: safeNumber(r.Валовая_Прибыль_BYN),
      'Рентабельность_%': safeNumber(r['Рентабельность_%']),
    })),
    Заказы_Отгружено: getRows('Заказы_Отгружено').map((r) => ({
      ID: safeString(r.ID, ''),
      Дата: formatExcelCellDate(r.Дата),
      Номер_Заказа: safeString(r.Номер_Заказа, ''),
      Сумма_Заказа: safeNumber(r.Сумма_Заказа),
    })),
    Заказы_Не_Отгружено: getRows('Заказы_Не_Отгружено').map((r) => ({
      ID: safeString(r.ID, ''),
      Дата: formatExcelCellDate(r.Дата),
      Номер_Заказа: safeString(r.Номер_Заказа, ''),
      Сумма_Заказа: safeNumber(r.Сумма_Заказа),
    })),
    КП_Выставлено: getRows('КП_Выставлено').map((r) => ({
      ID: safeString(r.ID, ''),
      Дата: formatExcelCellDate(r.Дата),
      Номер_Заказа: safeString(r.Номер_Заказа, ''),
      Сумма_Заказа: safeNumber(r.Сумма_Заказа),
    })),
    Заказы_Резерв: getRows('Заказы_Резерв').map((r) => ({
      ID: safeString(r.ID, ''),
      Номер_Заказа: safeString(r.Номер_Заказа, ''),
      Клиент: safeString(r.Клиент, ''),
      Количество: safeNumber(r.Количество),
      Сумма: safeNumber(r.Сумма),
    })),
    Возвраты_Покупателей: getRows('Возвраты_Покупателей').map((r) => ({
      ID: safeString(r.ID, ''),
      Дата: formatExcelCellDate(r.Дата),
      Контрагент: safeString(r.Контрагент, ''),
      Товар: safeString(r.Товар, ''),
      Сумма: safeNumber(r.Сумма),
    })),
    Возвраты_Поставщику: getRows('Возвраты_Поставщику').map((r) => ({
      ID: safeString(r.ID, ''),
      Дата: formatExcelCellDate(r.Дата),
      Контрагент: safeString(r.Контрагент, ''),
      Товар: safeString(r.Товар, ''),
      Сумма: safeNumber(r.Сумма),
    })),
    Списание_Хоз_Расходы: getRows('Списание_Хоз_Расходы').map((r) => ({
      ID: safeString(r.ID, ''),
      Дата: formatExcelCellDate(r.Дата),
      Комментарий: safeString(r.Комментарий, ''),
      Товар: safeString(r.Товар, ''),
      Количество: safeNumber(r.Количество),
    })),
    Дефицит_Товаров: getRows('Дефицит_Товаров').map((r) => ({
      ID: safeString(r.ID, ''),
      Артикул: safeString(r.Артикул, ''),
      Наименование: safeString(r.Наименование, ''),
      Категория: safeString(r.Категория, ''),
      Ед_Изм: safeString(r.Ед_Изм, ''),
      Текущий_Остаток: safeNumber(r.Текущий_Остаток),
      Продажи_в_День: safeNumber(r.Продажи_в_День),
      Хватит_На_Дней: safeNumber(r.Хватит_На_Дней),
      Упущенная_Выгода_Нед_BYN: safeNumber(r.Упущенная_Выгода_Нед_BYN),
      Рекомендован_Заказ_Шт: safeNumber(r.Рекомендован_Заказ_Шт),
      Рекомендован_Заказ_BYN: safeNumber(r.Рекомендован_Заказ_BYN),
    })),
    Замороженные_Деньги: getRows('Замороженные_Деньги').map((r) => ({
      ID: safeString(r.ID, ''),
      Артикул: safeString(r.Артикул, ''),
      Наименование: safeString(r.Наименование, ''),
      Категория: safeString(r.Категория, ''),
      Ед_Изм: safeString(r.Ед_Изм, ''),
      Остаток_На_Складе: safeNumber(r.Остаток_На_Складе),
      Заморожено_В_Закупке_BYN: safeNumber(r.Заморожено_В_Закупке_BYN),
      Дней_Без_Движения: safeNumber(r.Дней_Без_Движения),
      Локация: safeString(r.Локация, ''),
    })),
    Рекомендации_К_Закупке: getRows('Рекомендации_К_Закупке').map((r) => {
      const rawLead = safeString(r.Срок_Поставки_Дней, '');
      const leadTime: number | string =
        rawLead === '' || rawLead === '-' || rawLead === '—'
          ? rawLead
          : Number.isFinite(Number(rawLead.replace(',', '.')))
            ? Number(rawLead.replace(',', '.'))
            : rawLead;
      return {
        ID: safeString(r.ID, ''),
        Поставщик: safeString(r.Поставщик, ''),
        Категория: safeString(r.Категория, ''),
        Ед_Изм: safeString(r.Ед_Изм, ''),
        Количество_К_Заказу: safeNumber(r.Количество_К_Заказу),
        Сумма_К_Заказу_BYN: safeNumber(r.Сумма_К_Заказу_BYN),
        Срок_Поставки_Дней: leadTime,
      };
    }),
    ABC_XYZ_Группа_A: parseAbcRows(getRows('ABC_XYZ_Группа_A')),
    ABC_XYZ_Группа_B: parseAbcRows(getRows('ABC_XYZ_Группа_B')),
    ABC_XYZ_Группа_C: parseAbcRows(getRows('ABC_XYZ_Группа_C')),
    Сводка_Баланс: getRows('Сводка_Баланс').map((r) => ({
      Мы_Должны_BYN: safeNumber(r.Мы_Должны_BYN),
      Нам_Должны_BYN: safeNumber(r.Нам_Должны_BYN),
      Запасы_BYN: safeNumber(r.Запасы_BYN),
    })),
    БДДС: (() => {
      const pickBddsVal = (r: Record<string, unknown>, keys: string[]): unknown => {
        for (const k of keys) {
          if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') return r[k];
        }
        for (const [rawKey, rawVal] of Object.entries(r)) {
          const norm = normalizeHeaderKey(rawKey);
          if (keys.some((k) => normalizeHeaderKey(k) === norm)) {
            if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') return rawVal;
          }
        }
        return undefined;
      };

      const rawBdds = getRows('БДДС');
      const mapped: BddsRow[] = rawBdds
        .map((r) => {
          const article = safeString(
            pickBddsVal(r, ['Статья_Расходов', 'Статья_расходов', 'Статья', 'Наименование_статьи']),
            ''
          );
          const plan = safeNumber(
            pickBddsVal(r, [
              'План_BYN',
              'План',
              'План_(BYN)',
              'План_руб',
              'Плановая_сумма',
              'План_Расходов',
              'Бюджет',
              'Бюджет_BYN',
            ])
          );
          const fact = safeNumber(
            pickBddsVal(r, [
              'Факт_BYN',
              'Факт',
              'Факт_(BYN)',
              'Факт_руб',
              'Фактическая_сумма',
              'Факт_Расходов',
            ])
          );
          const rawDev = pickBddsVal(r, ['Отклонение_BYN', 'Отклонение', 'Отклонение_(BYN)']);
          const hasExplicitDev =
            rawDev !== undefined && rawDev !== null && String(rawDev).trim() !== '';
          const dev = hasExplicitDev
            ? safeNumber(rawDev)
            : Number((fact - plan).toFixed(2));
          return {
            ID: safeString(pickBddsVal(r, ['ID', 'Код']), ''),
            Статья_Расходов: article,
            План_BYN: plan,
            Факт_BYN: fact,
            Отклонение_BYN: dev,
          };
        })
        .filter((row) => {
          const name = row.Статья_Расходов.trim().toLowerCase();
          if (!name && row.План_BYN === 0 && row.Факт_BYN === 0 && row.Отклонение_BYN === 0) {
            return false;
          }
          if (name === 'итого' || name === 'всего' || name.startsWith('итого ') || name.startsWith('всего ')) {
            return false;
          }
          return true;
        });

      const planSheetMatch = workbook.SheetNames.find((s) => {
        const norm = normalizeHeaderKey(s);
        return norm === 'план_бддс' || norm === 'бддс_план' || norm === 'планбддс';
      });
      if (planSheetMatch) {
        const { rows: planRows } = normalizeSheetRows(workbook.Sheets[planSheetMatch], [
          'ID',
          'Статья_Расходов',
          'План_BYN',
        ]);
        for (let i = 0; i < planRows.length; i++) {
          const pr = planRows[i];
          const art = safeString(
            pickBddsVal(pr, ['Статья_Расходов', 'Статья', 'Наименование_статьи']),
            ''
          );
          const lowArt = art.trim().toLowerCase();
          if (!art || lowArt === 'итого' || lowArt === 'всего' || lowArt.startsWith('итого ') || lowArt.startsWith('всего ')) {
            continue;
          }
          const id = safeString(pickBddsVal(pr, ['ID', 'Код']), '');
          const planVal = safeNumber(
            pickBddsVal(pr, ['План_BYN', 'План', 'План_(BYN)', 'Сумма_План', 'Бюджет', 'Сумма'])
          );
          const existing = mapped.find(
            (b) =>
              (id && b.ID && b.ID.toLowerCase() === id.toLowerCase()) ||
              b.Статья_Расходов.trim().toLowerCase() === lowArt
          );
          if (existing) {
            existing.План_BYN = planVal;
            existing.Отклонение_BYN = Number((existing.Факт_BYN - planVal).toFixed(2));
          } else {
            mapped.push({
              ID: id,
              Статья_Расходов: art,
              План_BYN: planVal,
              Факт_BYN: 0,
              Отклонение_BYN: Number((-planVal).toFixed(2)),
            });
          }
        }
      }

      return mapped;
    })(),
  };

  const metadata: DatasetMetadata = {
    fileName,
    snapshotDate: extractSnapshotDateFromFilename(fileName),
    loadedAt: new Date().toISOString(),
    isDemo: false,
    validationReport,
  };

  return { data, metadata };
}

export function parseBddsPlanFromExcel(
  buffer: ArrayBuffer,
  currentBdds: BddsRow[]
): { updatedBdds: BddsRow[]; matchedCount: number; addedCount: number; totalPlan: number } {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const targetSheetName =
    workbook.SheetNames.find((s) => {
      const n = normalizeHeaderKey(s);
      return n === 'план_бддс' || n === 'бддс_план' || n === 'бддс' || n === 'бюджет_ддс';
    }) ?? workbook.SheetNames[0];

  if (!targetSheetName) {
    throw new Error('В выбранном файле Excel не найдено ни одного листа.');
  }

  const { rows } = normalizeSheetRows(workbook.Sheets[targetSheetName], [
    'ID',
    'Статья_Расходов',
    'План_BYN',
  ]);

  const pickVal = (r: Record<string, unknown>, keys: string[]): unknown => {
    for (const k of keys) {
      if (r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '') return r[k];
    }
    for (const [rawKey, rawVal] of Object.entries(r)) {
      const norm = normalizeHeaderKey(rawKey);
      if (keys.some((k) => normalizeHeaderKey(k) === norm)) {
        if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') return rawVal;
      }
    }
    return undefined;
  };

  // Reset plan values on current rows so unmatched rows strictly have Plan = 0 (never keep stale plan numbers)
  const updated = currentBdds.map((item) => ({
    ...item,
    План_BYN: 0,
    Отклонение_BYN: Number(item.Факт_BYN.toFixed(2)),
  }));
  let matchedCount = 0;
  let addedCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const art = safeString(
      pickVal(r, ['Статья_Расходов', 'Статья', 'Наименование_статьи', 'Статья_БДДС']),
      ''
    );
    const low = art.trim().toLowerCase();
    if (!art || low === 'итого' || low === 'всего' || low.startsWith('итого ') || low.startsWith('всего ')) {
      continue;
    }

    const id = safeString(pickVal(r, ['ID', 'Код']), '');
    const planVal = safeNumber(
      pickVal(r, ['План_BYN', 'План', 'План_(BYN)', 'План_руб', 'Сумма_План', 'Бюджет', 'Сумма'])
    );
    const rawFact = pickVal(r, ['Факт_BYN', 'Факт', 'Факт_(BYN)', 'Факт_руб', 'Фактическая_сумма']);
    const hasFactInFile = rawFact !== undefined;
    const factValFromFile = hasFactInFile ? safeNumber(rawFact) : 0;

    const match = updated.find(
      (b) =>
        (id && b.ID && b.ID.toLowerCase() === id.toLowerCase()) ||
        b.Статья_Расходов.trim().toLowerCase() === low
    );

    if (match) {
      match.План_BYN = planVal;
      if (hasFactInFile && match.Факт_BYN === 0) {
        match.Факт_BYN = factValFromFile;
      }
      match.Отклонение_BYN = Number((match.Факт_BYN - planVal).toFixed(2));
      matchedCount++;
    } else {
      updated.push({
        ID: id,
        Статья_Расходов: art,
        План_BYN: planVal,
        Факт_BYN: factValFromFile,
        Отклонение_BYN: Number((factValFromFile - planVal).toFixed(2)),
      });
      addedCount++;
    }
  }

  const totalPlan = updated.reduce((acc, b) => acc + b.План_BYN, 0);
  return { updatedBdds: updated, matchedCount, addedCount, totalPlan };
}

export function downloadTemplateWorkbook(): void {
  const wb = XLSX.utils.book_new();

  for (const schema of SHEET_SCHEMAS) {
    const ws = XLSX.utils.aoa_to_sheet([[...schema.columns]]);
    ws['!cols'] = schema.columns.map((c) => ({
      wch: Math.max(14, Math.min(34, c.length + 4)),
    }));
    XLSX.utils.book_append_sheet(wb, ws, schema.name);
  }

  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  const xlsxArray = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const blob = new Blob([xlsxArray], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Puls_Biznesa_${y}${m}${d}_Template.pbs`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportPurchaseRecommendationsXlsx(rows: PurchaseRecRow[]): void {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    rows.map((r) => ({
      ID: r.ID,
      Поставщик: r.Поставщик,
      Категория: r.Категория,
      Ед_Изм: r.Ед_Изм,
      Количество_К_Заказу: r.Количество_К_Заказу,
      Сумма_К_Заказу_BYN: r.Сумма_К_Заказу_BYN,
      Срок_Поставки_Дней: r.Срок_Поставки_Дней,
    }))
  );
  ws['!cols'] = [
    { wch: 10 },
    { wch: 32 },
    { wch: 28 },
    { wch: 10 },
    { wch: 20 },
    { wch: 22 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Заказ_Поставщикам');
  XLSX.writeFile(wb, 'Zakaz_Postavshchikam_1C.xlsx');
}

export function exportFrozenMoneyXlsx(rows: FrozenMoneyRow[]): void {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    rows.map((r) => ({
      ID: r.ID,
      Артикул: r.Артикул,
      Наименование: r.Наименование,
      Категория: r.Категория,
      Ед_Изм: r.Ед_Изм,
      Остаток_На_Складе: r.Остаток_На_Складе,
      Заморожено_В_Закупке_BYN: r.Заморожено_В_Закупке_BYN,
      Дней_Без_Движения: r.Дней_Без_Движения,
      Локация: r.Локация,
    }))
  );
  ws['!cols'] = [
    { wch: 10 },
    { wch: 16 },
    { wch: 38 },
    { wch: 26 },
    { wch: 10 },
    { wch: 18 },
    { wch: 24 },
    { wch: 20 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Замороженные_Деньги');
  XLSX.writeFile(wb, 'Zamorozhennye_Dengi_Export.xlsx');
}
