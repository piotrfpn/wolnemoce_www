import {
  capacityRequestBudgetTypes,
  capacityRequestUnits,
  categories,
  provinces,
} from "@/lib/mockData";
import type { CapacityRequestBudgetType } from "@/lib/capacityRequestValidation";
import type { Locale } from "./config";

type LocaleLabels = Record<Locale, string>;
type LabelRegistry<TValue extends string> = Record<TValue, LocaleLabels>;

export type CapacityRequestOption<TValue extends string = string> = {
  value: TValue;
  label: string;
};

const provinceValues = [
  "Dolnośląskie",
  "Kujawsko-pomorskie",
  "Lubelskie",
  "Lubuskie",
  "Łódzkie",
  "Małopolskie",
  "Mazowieckie",
  "Opolskie",
  "Podkarpackie",
  "Podlaskie",
  "Pomorskie",
  "Śląskie",
  "Świętokrzyskie",
  "Warmińsko-mazurskie",
  "Wielkopolskie",
  "Zachodniopomorskie",
] as const;

const unitValues = [
  "szt.",
  "kg",
  "m",
  "m2",
  "m3",
  "h",
  "partia",
  "paleta",
  "tona",
] as const;

const budgetTypeValues = [
  "not_provided",
  "indicative",
  "range",
] as const satisfies readonly CapacityRequestBudgetType[];

const industryValues = [
  "Automatyka",
  "Chemia i kosmetyki",
  "Drewno i meble",
  "Druk i poligrafia",
  "Druk 3D i prototypowanie",
  "Elektronika",
  "IT",
  "Lakiernictwo",
  "Logistyka",
  "Magazynowanie",
  "Marketing",
  "Metalurgia",
  "Tekstylia",
  "Tworzywa sztuczne",
  "Utrzymanie ruchu",
  "Żywność",
] as const;

export type CapacityRequestProvinceValue = (typeof provinceValues)[number];
export type CapacityRequestUnitValue = (typeof unitValues)[number];
export type CapacityRequestBudgetTypeValue = (typeof budgetTypeValues)[number];
export type CapacityRequestIndustryValue = (typeof industryValues)[number];

const provinceLabels = {
  Dolnośląskie: {
    pl: "Dolnośląskie",
    en: "Lower Silesian",
    de: "Niederschlesien",
    uk: "Нижньосілезьке",
    es: "Baja Silesia",
    fr: "Basse-Silésie",
    zh: "下西里西亚省",
  },
  "Kujawsko-pomorskie": {
    pl: "Kujawsko-pomorskie",
    en: "Kuyavian-Pomeranian",
    de: "Kujawien-Pommern",
    uk: "Куявсько-Поморське",
    es: "Cuyavia-Pomerania",
    fr: "Couïavie-Poméranie",
    zh: "库亚维-波美拉尼亚省",
  },
  Lubelskie: {
    pl: "Lubelskie",
    en: "Lublin",
    de: "Lublin",
    uk: "Люблінське",
    es: "Lublin",
    fr: "Lublin",
    zh: "卢布林省",
  },
  Lubuskie: {
    pl: "Lubuskie",
    en: "Lubusz",
    de: "Lebus",
    uk: "Любуське",
    es: "Lubusz",
    fr: "Lubusz",
    zh: "卢布斯卡省",
  },
  Łódzkie: {
    pl: "Łódzkie",
    en: "Łódź",
    de: "Łódź",
    uk: "Лодзьке",
    es: "Łódź",
    fr: "Łódź",
    zh: "罗兹省",
  },
  Małopolskie: {
    pl: "Małopolskie",
    en: "Lesser Poland",
    de: "Kleinpolen",
    uk: "Малопольське",
    es: "Pequeña Polonia",
    fr: "Petite-Pologne",
    zh: "小波兰省",
  },
  Mazowieckie: {
    pl: "Mazowieckie",
    en: "Masovian",
    de: "Masowien",
    uk: "Мазовецьке",
    es: "Mazovia",
    fr: "Mazovie",
    zh: "马佐夫舍省",
  },
  Opolskie: {
    pl: "Opolskie",
    en: "Opole",
    de: "Oppeln",
    uk: "Опольське",
    es: "Opole",
    fr: "Opole",
    zh: "奥波莱省",
  },
  Podkarpackie: {
    pl: "Podkarpackie",
    en: "Subcarpathian",
    de: "Karpatenvorland",
    uk: "Підкарпатське",
    es: "Subcarpacia",
    fr: "Basses-Carpates",
    zh: "喀尔巴阡山省",
  },
  Podlaskie: {
    pl: "Podlaskie",
    en: "Podlaskie",
    de: "Podlachien",
    uk: "Підляське",
    es: "Podlaquia",
    fr: "Podlachie",
    zh: "波德拉谢省",
  },
  Pomorskie: {
    pl: "Pomorskie",
    en: "Pomeranian",
    de: "Pommern",
    uk: "Поморське",
    es: "Pomerania",
    fr: "Poméranie",
    zh: "滨海省",
  },
  Śląskie: {
    pl: "Śląskie",
    en: "Silesian",
    de: "Schlesien",
    uk: "Сілезьке",
    es: "Silesia",
    fr: "Silésie",
    zh: "西里西亚省",
  },
  Świętokrzyskie: {
    pl: "Świętokrzyskie",
    en: "Świętokrzyskie",
    de: "Heiligkreuz",
    uk: "Свентокшиське",
    es: "Santa Cruz",
    fr: "Sainte-Croix",
    zh: "圣十字省",
  },
  "Warmińsko-mazurskie": {
    pl: "Warmińsko-mazurskie",
    en: "Warmian-Masurian",
    de: "Ermland-Masuren",
    uk: "Вармінсько-Мазурське",
    es: "Varmia y Masuria",
    fr: "Varmie-Mazurie",
    zh: "瓦尔米亚-马祖里省",
  },
  Wielkopolskie: {
    pl: "Wielkopolskie",
    en: "Greater Poland",
    de: "Großpolen",
    uk: "Великопольське",
    es: "Gran Polonia",
    fr: "Grande-Pologne",
    zh: "大波兰省",
  },
  Zachodniopomorskie: {
    pl: "Zachodniopomorskie",
    en: "West Pomeranian",
    de: "Westpommern",
    uk: "Західнопоморське",
    es: "Pomerania Occidental",
    fr: "Poméranie occidentale",
    zh: "西滨海省",
  },
} satisfies LabelRegistry<CapacityRequestProvinceValue>;

const unitLabels = {
  "szt.": {
    pl: "szt.",
    en: "pcs",
    de: "Stk.",
    uk: "шт.",
    es: "uds.",
    fr: "pcs",
    zh: "件",
  },
  kg: {
    pl: "kg",
    en: "kg",
    de: "kg",
    uk: "кг",
    es: "kg",
    fr: "kg",
    zh: "公斤",
  },
  m: {
    pl: "m",
    en: "m",
    de: "m",
    uk: "м",
    es: "m",
    fr: "m",
    zh: "米",
  },
  m2: {
    pl: "m²",
    en: "m²",
    de: "m²",
    uk: "м²",
    es: "m²",
    fr: "m²",
    zh: "平方米",
  },
  m3: {
    pl: "m³",
    en: "m³",
    de: "m³",
    uk: "м³",
    es: "m³",
    fr: "m³",
    zh: "立方米",
  },
  h: {
    pl: "h",
    en: "hours",
    de: "Std.",
    uk: "год",
    es: "h",
    fr: "h",
    zh: "小时",
  },
  partia: {
    pl: "partia",
    en: "batch",
    de: "Charge",
    uk: "партія",
    es: "lote",
    fr: "lot",
    zh: "批次",
  },
  paleta: {
    pl: "paleta",
    en: "pallet",
    de: "Palette",
    uk: "палета",
    es: "palé",
    fr: "palette",
    zh: "托盘",
  },
  tona: {
    pl: "tona",
    en: "tonne",
    de: "Tonne",
    uk: "тонна",
    es: "tonelada",
    fr: "tonne",
    zh: "吨",
  },
} satisfies LabelRegistry<CapacityRequestUnitValue>;

const budgetTypeLabels = {
  not_provided: {
    pl: "Nie podaję budżetu",
    en: "No budget provided",
    de: "Kein Budget angegeben",
    uk: "Без зазначення бюджету",
    es: "Sin indicar presupuesto",
    fr: "Budget non indiqué",
    zh: "不提供预算",
  },
  indicative: {
    pl: "Budżet orientacyjny",
    en: "Indicative budget",
    de: "Orientierungsbudget",
    uk: "Орієнтовний бюджет",
    es: "Presupuesto orientativo",
    fr: "Budget indicatif",
    zh: "参考预算",
  },
  range: {
    pl: "Przedział budżetowy",
    en: "Budget range",
    de: "Budgetspanne",
    uk: "Діапазон бюджету",
    es: "Rango presupuestario",
    fr: "Fourchette budgétaire",
    zh: "预算区间",
  },
} satisfies LabelRegistry<CapacityRequestBudgetTypeValue>;

const industryLabels = {
  Automatyka: {
    pl: "Automatyka",
    en: "Automation",
    de: "Automatisierung",
    uk: "Автоматизація",
    es: "Automatización",
    fr: "Automatisation",
    zh: "工业自动化",
  },
  "Chemia i kosmetyki": {
    pl: "Chemia i kosmetyki",
    en: "Chemicals and cosmetics",
    de: "Chemie und Kosmetik",
    uk: "Хімія та косметика",
    es: "Química y cosmética",
    fr: "Chimie et cosmétiques",
    zh: "化工与化妆品",
  },
  "Drewno i meble": {
    pl: "Drewno i meble",
    en: "Wood and furniture",
    de: "Holz und Möbel",
    uk: "Дерево та меблі",
    es: "Madera y muebles",
    fr: "Bois et mobilier",
    zh: "木材与家具",
  },
  "Druk i poligrafia": {
    pl: "Druk i poligrafia",
    en: "Printing and print production",
    de: "Druck und Printproduktion",
    uk: "Друк і поліграфія",
    es: "Impresión y artes gráficas",
    fr: "Impression et arts graphiques",
    zh: "印刷与包装印艺",
  },
  "Druk 3D i prototypowanie": {
    pl: "Druk 3D i prototypowanie",
    en: "3D printing and prototyping",
    de: "3D-Druck und Prototypenbau",
    uk: "3D-друк і прототипування",
    es: "Impresión 3D y prototipado",
    fr: "Impression 3D et prototypage",
    zh: "3D打印与手板原型",
  },
  Elektronika: {
    pl: "Elektronika",
    en: "Electronics",
    de: "Elektronik",
    uk: "Електроніка",
    es: "Electrónica",
    fr: "Électronique",
    zh: "电子制造",
  },
  IT: {
    pl: "IT",
    en: "IT",
    de: "IT",
    uk: "IT",
    es: "IT",
    fr: "IT",
    zh: "信息技术 (IT)",
  },
  Lakiernictwo: {
    pl: "Lakiernictwo",
    en: "Industrial coating",
    de: "Lackierung",
    uk: "Фарбування та покриття",
    es: "Pintura industrial",
    fr: "Peinture industrielle",
    zh: "工业涂装与喷涂",
  },
  Logistyka: {
    pl: "Logistyka",
    en: "Logistics",
    de: "Logistik",
    uk: "Логістика",
    es: "Logística",
    fr: "Logistique",
    zh: "物流运输",
  },
  Magazynowanie: {
    pl: "Magazynowanie",
    en: "Warehousing",
    de: "Lagerhaltung",
    uk: "Складування",
    es: "Almacenamiento",
    fr: "Entreposage",
    zh: "仓储服务",
  },
  Marketing: {
    pl: "Marketing",
    en: "Marketing",
    de: "Marketing",
    uk: "Маркетинг",
    es: "Marketing",
    fr: "Marketing",
    zh: "市场营销",
  },
  Metalurgia: {
    pl: "Metalurgia",
    en: "Metallurgy",
    de: "Metallurgie",
    uk: "Металургія",
    es: "Metalurgia",
    fr: "Métallurgie",
    zh: "金属加工与冶金",
  },
  Tekstylia: {
    pl: "Tekstylia",
    en: "Textiles",
    de: "Textilien",
    uk: "Текстиль",
    es: "Textiles",
    fr: "Textiles",
    zh: "纺织与服装",
  },
  "Tworzywa sztuczne": {
    pl: "Tworzywa sztuczne",
    en: "Plastics",
    de: "Kunststoffe",
    uk: "Пластмаси",
    es: "Plásticos",
    fr: "Plastiques",
    zh: "塑料加工与注塑",
  },
  "Utrzymanie ruchu": {
    pl: "Utrzymanie ruchu",
    en: "Industrial maintenance",
    de: "Instandhaltung",
    uk: "Технічне обслуговування виробництва",
    es: "Mantenimiento industrial",
    fr: "Maintenance industrielle",
    zh: "工业设备维护",
  },
  Żywność: {
    pl: "Żywność",
    en: "Food industry",
    de: "Lebensmittelindustrie",
    uk: "Харчова промисловість",
    es: "Industria alimentaria",
    fr: "Industrie agroalimentaire",
    zh: "食品加工",
  },
} satisfies LabelRegistry<CapacityRequestIndustryValue>;

function assertSyncedValues(
  groupName: string,
  registryValues: readonly string[],
  technicalValues: readonly string[]
) {
  const isSynced =
    registryValues.length === technicalValues.length &&
    registryValues.every((value, index) => value === technicalValues[index]);

  if (!isSynced) {
    throw new Error(
      `Capacity request ${groupName} labels are out of sync with lib/mockData.ts.`
    );
  }
}

assertSyncedValues("province", provinceValues, provinces);
assertSyncedValues("unit", unitValues, capacityRequestUnits);
assertSyncedValues(
  "budget type",
  budgetTypeValues,
  capacityRequestBudgetTypes.map(({ value }) => value)
);
assertSyncedValues("industry", industryValues, categories);

function getLocalizedOptions<TValue extends string>(
  values: readonly TValue[],
  labels: LabelRegistry<TValue>,
  locale: Locale
): Array<CapacityRequestOption<TValue>> {
  return values.map((value) => ({
    value,
    label: labels[value][locale],
  }));
}

export function getCapacityRequestProvinceOptions(locale: Locale) {
  return getLocalizedOptions(provinceValues, provinceLabels, locale);
}

export function getCapacityRequestUnitOptions(locale: Locale) {
  return getLocalizedOptions(unitValues, unitLabels, locale);
}

export function getCapacityRequestBudgetTypeOptions(locale: Locale) {
  return getLocalizedOptions(budgetTypeValues, budgetTypeLabels, locale);
}

export function getCapacityRequestIndustryOptions(locale: Locale) {
  return getLocalizedOptions(industryValues, industryLabels, locale);
}

export function getCapacityRequestIndustryLabel(
  value: string,
  locale: Locale
): string {
  const labelObj = industryLabels[value as CapacityRequestIndustryValue];
  if (!labelObj) {
    return value;
  }
  return labelObj[locale] ?? value;
}
