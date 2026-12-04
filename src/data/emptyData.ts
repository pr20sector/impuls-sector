import { DatasetMetadata, PulseDataSet, SHEET_SCHEMAS } from '../types/bi';

export function createEmptyDataset(): { data: PulseDataSet; metadata: DatasetMetadata } {
  const data: PulseDataSet = {
    Деньги_и_Кассы: [],
    Дебиторы: [],
    Кредиторы: [],
    Склады_и_Остатки: [],
    Оптовые_Менеджеры: [],
    Календарь_ДДС: [],
    Выручка_Контрагенты: [],
    Анализ_Номенклатуры: [],
    Заказы_Отгружено: [],
    Заказы_Не_Отгружено: [],
    КП_Выставлено: [],
    Заказы_Резерв: [],
    Возвраты_Покупателей: [],
    Возвраты_Поставщику: [],
    Списание_Хоз_Расходы: [],
    Дефицит_Товаров: [],
    Замороженные_Деньги: [],
    Рекомендации_К_Закупке: [],
    ABC_XYZ_Группа_A: [],
    ABC_XYZ_Группа_B: [],
    ABC_XYZ_Группа_C: [],
    Сводка_Баланс: [],
    БДДС: [],
  };

  const metadata: DatasetMetadata = {
    fileName: 'Файл не загружен',
    snapshotDate: '—',
    loadedAt: '',
    isDemo: false,
    validationReport: SHEET_SCHEMAS.map((schema) => ({
      sheetName: schema.name,
      present: false,
      rowCount: 0,
      missingColumns: [...schema.columns],
    })),
  };

  return { data, metadata };
}
