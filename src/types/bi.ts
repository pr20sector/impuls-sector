export type UserRole = 'owner' | 'cfo' | 'sales_head';

export type TabId =
  | 'pulse'
  | 'money'
  | 'sales'
  | 'orders'
  | 'warehouse'
  | 'abc'
  | 'debts';

export type SheetName =
  | 'Деньги_и_Кассы'
  | 'Дебиторы'
  | 'Кредиторы'
  | 'Склады_и_Остатки'
  | 'Оптовые_Менеджеры'
  | 'Календарь_ДДС'
  | 'Выручка_Контрагенты'
  | 'Анализ_Номенклатуры'
  | 'Заказы_Отгружено'
  | 'Заказы_Не_Отгружено'
  | 'КП_Выставлено'
  | 'Заказы_Резерв'
  | 'Возвраты_Покупателей'
  | 'Возвраты_Поставщику'
  | 'Списание_Хоз_Расходы'
  | 'Дефицит_Товаров'
  | 'Замороженные_Деньги'
  | 'Рекомендации_К_Закупке'
  | 'ABC_XYZ_Группа_A'
  | 'ABC_XYZ_Группа_B'
  | 'ABC_XYZ_Группа_C'
  | 'Сводка_Баланс'
  | 'БДДС';

export interface AccountRow {
  ID: string;
  Наименование_Счета: string;
  Банк_или_Точка: string;
  Тип_Счета: 'bank' | 'cash' | string;
  Остаток_BYN: number;
  Валюта: string;
  Изменение_За_День_BYN: number;
}

export interface DebtorRow {
  ID: string;
  Контрагент_Должник: string;
  УНП: string;
  Общая_Задолженность_BYN: number;
  В_том_числе_Просрочено_BYN: number;
  Срок_Просрочки_Дней: number;
  Ответственный_Менеджер: string;
  Статус: string;
}

export interface CreditorRow {
  ID: string;
  Поставщик_Кредитор: string;
  Сумма_к_Оплате_BYN: number;
  Срок_Оплаты: string;
  Просрочено_Нами_BYN: number;
  Статус_Оплаты: string;
}

export interface WarehouseRow {
  ID: string;
  Склад: string;
  Себестоимость_Запасов_BYN: number;
  Розничная_Стоимость_BYN: number;
  Количество_SKU: number;
  Оборачиваемость_Дней: number;
}

export interface ManagerRow {
  ID: string;
  ФИО_Менеджера: string;
  Отдел: string;
  План_BYN: number;
  Выручка_BYN: number;
  Отклонение_От_Плана_BYN: number;
  Прибыль_BYN: number;
  'Маржинальность_%': number;
  Количество_Заказов: number;
  Дебиторская_Задолженность_BYN: number;
  Просроченная_Дебиторка_BYN: number;
}

export interface CashCalendarRow {
  День_Недели: string;
  Дата: string;
  Ожидаемый_Приход_BYN: number;
  Плановый_Расход_BYN: number;
  Ключевые_События: string;
}

export interface CounterpartyRevenueRow {
  ID: string;
  Контрагент: string;
  Сумма_Выручки_BYN: number;
}

export interface NomenclatureRow {
  ID: string;
  Категория: string;
  Номенклатура: string;
  Количество: number;
  Выручка_Без_НДС_BYN: number;
  Себестоимость_BYN: number;
  Валовая_Прибыль_BYN: number;
  'Рентабельность_%': number;
}

export interface OrderSimpleRow {
  ID: string;
  Дата: string;
  Номер_Заказа: string;
  Сумма_Заказа: number;
}

export interface OrderReserveRow {
  ID: string;
  Номер_Заказа: string;
  Клиент: string;
  Количество: number;
  Сумма: number;
}

export interface ReturnRow {
  ID: string;
  Дата: string;
  Контрагент: string;
  Товар: string;
  Сумма: number;
}

export interface WriteOffRow {
  ID: string;
  Дата: string;
  Комментарий: string;
  Товар: string;
  Количество: number;
}

export interface DeficitRow {
  ID: string;
  Артикул: string;
  Наименование: string;
  Категория: string;
  Ед_Изм: string;
  Текущий_Остаток: number;
  Продажи_в_День: number;
  Хватит_На_Дней: number;
  Упущенная_Выгода_Нед_BYN: number;
  Рекомендован_Заказ_Шт: number;
  Рекомендован_Заказ_BYN: number;
}

export interface FrozenMoneyRow {
  ID: string;
  Артикул: string;
  Наименование: string;
  Категория: string;
  Ед_Изм: string;
  Остаток_На_Складе: number;
  Заморожено_В_Закупке_BYN: number;
  Дней_Без_Движения: number;
  Локация: string;
}

export interface PurchaseRecRow {
  ID: string;
  Поставщик: string;
  Категория: string;
  Ед_Изм: string;
  Количество_К_Заказу: number;
  Сумма_К_Заказу_BYN: number;
  Срок_Поставки_Дней: number | string;
}

export interface AbcXyzRow {
  ID: string;
  SKU: string;
  Товар: string;
  Категория: string;
  Выручка_BYN: number;
  Прибыль_BYN: number;
  'Маржа_%': number;
  ABC_XYZ: string;
  Остаток: number;
  Статус: string;
}

export interface BalanceSummaryRow {
  Мы_Должны_BYN: number;
  Нам_Должны_BYN: number;
  Запасы_BYN: number;
}

export interface BddsRow {
  ID: string;
  Статья_Расходов: string;
  План_BYN: number;
  Факт_BYN: number;
  Отклонение_BYN: number;
}

export interface PulseDataSet {
  Деньги_и_Кассы: AccountRow[];
  Дебиторы: DebtorRow[];
  Кредиторы: CreditorRow[];
  Склады_и_Остатки: WarehouseRow[];
  Оптовые_Менеджеры: ManagerRow[];
  Календарь_ДДС: CashCalendarRow[];
  Выручка_Контрагенты: CounterpartyRevenueRow[];
  Анализ_Номенклатуры: NomenclatureRow[];
  Заказы_Отгружено: OrderSimpleRow[];
  Заказы_Не_Отгружено: OrderSimpleRow[];
  КП_Выставлено: OrderSimpleRow[];
  Заказы_Резерв: OrderReserveRow[];
  Возвраты_Покупателей: ReturnRow[];
  Возвраты_Поставщику: ReturnRow[];
  Списание_Хоз_Расходы: WriteOffRow[];
  Дефицит_Товаров: DeficitRow[];
  Замороженные_Деньги: FrozenMoneyRow[];
  Рекомендации_К_Закупке: PurchaseRecRow[];
  ABC_XYZ_Группа_A: AbcXyzRow[];
  ABC_XYZ_Группа_B: AbcXyzRow[];
  ABC_XYZ_Группа_C: AbcXyzRow[];
  Сводка_Баланс: BalanceSummaryRow[];
  БДДС: BddsRow[];
}

export interface SheetSchemaDef {
  name: SheetName;
  columns: readonly string[];
  description: string;
}

export const SHEET_SCHEMAS: readonly SheetSchemaDef[] = [
  {
    name: 'Деньги_и_Кассы',
    columns: ['ID', 'Наименование_Счета', 'Банк_или_Точка', 'Тип_Счета', 'Остаток_BYN', 'Валюта', 'Изменение_За_День_BYN'],
    description: 'Расчётные счета в банках и наличные кассы компании',
  },
  {
    name: 'Дебиторы',
    columns: ['ID', 'Контрагент_Должник', 'УНП', 'Общая_Задолженность_BYN', 'В_том_числе_Просрочено_BYN', 'Срок_Просрочки_Дней', 'Ответственный_Менеджер', 'Статус'],
    description: 'Дебиторская задолженность покупателей и просрочка',
  },
  {
    name: 'Кредиторы',
    columns: ['ID', 'Поставщик_Кредитор', 'Сумма_к_Оплате_BYN', 'Срок_Оплаты', 'Просрочено_Нами_BYN', 'Статус_Оплаты'],
    description: 'Обязательства перед поставщиками и сроки оплаты',
  },
  {
    name: 'Склады_и_Остатки',
    columns: ['ID', 'Склад', 'Себестоимость_Запасов_BYN', 'Розничная_Стоимость_BYN', 'Количество_SKU', 'Оборачиваемость_Дней'],
    description: 'Сводка по складам, стоимости запасов и оборачиваемости',
  },
  {
    name: 'Оптовые_Менеджеры',
    columns: ['ID', 'ФИО_Менеджера', 'Отдел', 'План_BYN', 'Выручка_BYN', 'Отклонение_От_Плана_BYN', 'Прибыль_BYN', 'Маржинальность_%', 'Количество_Заказов', 'Дебиторская_Задолженность_BYN', 'Просроченная_Дебиторка_BYN'],
    description: 'Выполнение плана, маржа и дебиторка по менеджерам',
  },
  {
    name: 'Календарь_ДДС',
    columns: ['День_Недели', 'Дата', 'Ожидаемый_Приход_BYN', 'Плановый_Расход_BYN', 'Ключевые_События'],
    description: 'Платёжный календарь движения денежных средств на 14 дней',
  },
  {
    name: 'Выручка_Контрагенты',
    columns: ['ID', 'Контрагент', 'Сумма_Выручки_BYN'],
    description: 'Выручка в разрезе контрагентов (включая корректировки)',
  },
  {
    name: 'Анализ_Номенклатуры',
    columns: ['ID', 'Категория', 'Номенклатура', 'Количество', 'Выручка_Без_НДС_BYN', 'Себестоимость_BYN', 'Валовая_Прибыль_BYN', 'Рентабельность_%'],
    description: 'Продажи, себестоимость и рентабельность по номенклатуре',
  },
  {
    name: 'Заказы_Отгружено',
    columns: ['ID', 'Дата', 'Номер_Заказа', 'Сумма_Заказа'],
    description: 'Реализованные и отгруженные заказы',
  },
  {
    name: 'Заказы_Не_Отгружено',
    columns: ['ID', 'Дата', 'Номер_Заказа', 'Сумма_Заказа'],
    description: 'Заказы в работе, ожидающие отгрузки',
  },
  {
    name: 'КП_Выставлено',
    columns: ['ID', 'Дата', 'Номер_Заказа', 'Сумма_Заказа'],
    description: 'Выставленные коммерческие предложения',
  },
  {
    name: 'Заказы_Резерв',
    columns: ['ID', 'Номер_Заказа', 'Клиент', 'Количество', 'Сумма'],
    description: 'Товарные резервы под клиентские заказы',
  },
  {
    name: 'Возвраты_Покупателей',
    columns: ['ID', 'Дата', 'Контрагент', 'Товар', 'Сумма'],
    description: 'Возвраты товаров от покупателей',
  },
  {
    name: 'Возвраты_Поставщику',
    columns: ['ID', 'Дата', 'Контрагент', 'Товар', 'Сумма'],
    description: 'Возвраты брака и неликвида поставщикам',
  },
  {
    name: 'Списание_Хоз_Расходы',
    columns: ['ID', 'Дата', 'Комментарий', 'Товар', 'Количество'],
    description: 'Списания ТМЦ на внутренние и хозяйственные нужды',
  },
  {
    name: 'Дефицит_Товаров',
    columns: ['ID', 'Артикул', 'Наименование', 'Категория', 'Ед_Изм', 'Текущий_Остаток', 'Продажи_в_День', 'Хватит_На_Дней', 'Упущенная_Выгода_Нед_BYN', 'Рекомендован_Заказ_Шт', 'Рекомендован_Заказ_BYN'],
    description: 'Позиции с критическим остатком и оценкой упущенной выгоды',
  },
  {
    name: 'Замороженные_Деньги',
    columns: ['ID', 'Артикул', 'Наименование', 'Категория', 'Ед_Изм', 'Остаток_На_Складе', 'Заморожено_В_Закупке_BYN', 'Дней_Без_Движения', 'Локация'],
    description: 'Неликвиды и товары без движения с замороженным капиталом',
  },
  {
    name: 'Рекомендации_К_Закупке',
    columns: ['ID', 'Поставщик', 'Категория', 'Ед_Изм', 'Количество_К_Заказу', 'Сумма_К_Заказу_BYN', 'Срок_Поставки_Дней'],
    description: 'Сформированные потребности в закупке по поставщикам',
  },
  {
    name: 'ABC_XYZ_Группа_A',
    columns: ['ID', 'SKU', 'Товар', 'Категория', 'Выручка_BYN', 'Прибыль_BYN', 'Маржа_%', 'ABC_XYZ', 'Остаток', 'Статус'],
    description: 'Позиции группы A (основная доля выручки)',
  },
  {
    name: 'ABC_XYZ_Группа_B',
    columns: ['ID', 'SKU', 'Товар', 'Категория', 'Выручка_BYN', 'Прибыль_BYN', 'Маржа_%', 'ABC_XYZ', 'Остаток', 'Статус'],
    description: 'Позиции группы B (средняя доля выручки)',
  },
  {
    name: 'ABC_XYZ_Группа_C',
    columns: ['ID', 'SKU', 'Товар', 'Категория', 'Выручка_BYN', 'Прибыль_BYN', 'Маржа_%', 'ABC_XYZ', 'Остаток', 'Статус'],
    description: 'Позиции группы C (низкая доля выручки)',
  },
  {
    name: 'Сводка_Баланс',
    columns: ['Мы_Должны_BYN', 'Нам_Должны_BYN', 'Запасы_BYN'],
    description: 'Агрегированный оборотный баланс (ДЗ, КЗ, запасы)',
  },
  {
    name: 'БДДС',
    columns: ['ID', 'Статья_Расходов', 'План_BYN', 'Факт_BYN', 'Отклонение_BYN'],
    description: 'План-факт исполнения бюджета движения денежных средств',
  },
] as const;

export interface SheetValidationReport {
  sheetName: SheetName;
  present: boolean;
  rowCount: number;
  missingColumns: string[];
}

export interface DatasetMetadata {
  fileName: string;
  snapshotDate: string; // e.g., "01.12.2026"
  loadedAt: string; // ISO string
  isDemo: boolean;
  validationReport: SheetValidationReport[];
  source?: 'manual' | 'folder';
  remoteModifiedAt?: string | null;
}

export interface StoredPayload {
  data: PulseDataSet;
  metadata: DatasetMetadata;
}

export interface AlertSignal {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  metric: string;
  targetTab: TabId;
  subTab?: string;
}

export type {
  LocalFileInfo,
  LocalSyncConfig,
  LocalSyncStatus,
  SyncScheduleMode,
} from '../../shared/syncTypes';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}
