import type { SpendCategory } from "../types/dataset";

/** Where a category sits in the fixed top-to-bottom allocation order of a shift. */
export type AllocationGroup =
  | "housing"
  | "essentials"
  | "past-purchases"
  | "interest"
  | "still-yours";

export interface CategoryMeta {
  key: SpendCategory;
  label: string;
  color: string;
  group: AllocationGroup;
  essential: boolean;
  /** Lucide icon name, resolved in the UI layer. */
  icon: string;
  order: number;
}

/**
 * The single canonical category registry. Month, Week, Day, legends and
 * drill-downs all read colour, label and ordering from here so the visual
 * language stays identical at every scale.
 */
export const CATEGORY_REGISTRY: Record<SpendCategory, CategoryMeta> = {
  housing: {
    key: "housing",
    label: "Rent & housing",
    color: "#005174",
    group: "housing",
    essential: true,
    icon: "House",
    order: 10,
  },
  childcare: {
    key: "childcare",
    label: "Childcare",
    color: "#20746a",
    group: "essentials",
    essential: true,
    icon: "Baby",
    order: 20,
  },
  groceries: {
    key: "groceries",
    label: "Groceries",
    color: "#17a08f",
    group: "essentials",
    essential: true,
    icon: "ShoppingBasket",
    order: 21,
  },
  transit: {
    key: "transit",
    label: "Transit & fuel",
    color: "#49d4c4",
    group: "essentials",
    essential: true,
    icon: "Bus",
    order: 22,
  },
  utilities: {
    key: "utilities",
    label: "Utilities",
    color: "#67d8d7",
    group: "essentials",
    essential: true,
    icon: "Zap",
    order: 23,
  },
  phone: {
    key: "phone",
    label: "Phone",
    color: "#afecef",
    group: "essentials",
    essential: true,
    icon: "Smartphone",
    order: 24,
  },
  healthcare: {
    key: "healthcare",
    label: "Health",
    color: "#73e2d6",
    group: "essentials",
    essential: true,
    icon: "HeartPulse",
    order: 25,
  },
  personal_care: {
    key: "personal_care",
    label: "Personal care",
    color: "#d0f6f2",
    group: "essentials",
    essential: true,
    icon: "Sparkles",
    order: 26,
  },
  food_out: {
    key: "food_out",
    label: "Food out",
    color: "#f9a361",
    group: "past-purchases",
    essential: false,
    icon: "Coffee",
    order: 30,
  },
  entertainment: {
    key: "entertainment",
    label: "Entertainment",
    color: "#f9cc60",
    group: "past-purchases",
    essential: false,
    icon: "Music",
    order: 31,
  },
  clothing: {
    key: "clothing",
    label: "Clothing",
    color: "#f7d991",
    group: "past-purchases",
    essential: false,
    icon: "Shirt",
    order: 32,
  },
  misc: {
    key: "misc",
    label: "Other spending",
    color: "#f8edd3",
    group: "past-purchases",
    essential: false,
    icon: "Package",
    order: 33,
  },
  remittance: {
    key: "remittance",
    label: "Money sent home",
    color: "#e2d3ee",
    group: "past-purchases",
    essential: false,
    icon: "Send",
    order: 34,
  },
  cash_withdrawal: {
    key: "cash_withdrawal",
    label: "Cash withdrawn",
    color: "#cea5ee",
    group: "past-purchases",
    essential: false,
    icon: "Banknote",
    order: 35,
  },
  debt_payment: {
    key: "debt_payment",
    label: "Debt payments",
    color: "#8043b1",
    group: "past-purchases",
    essential: false,
    icon: "CreditCard",
    order: 36,
  },
};

/** Card interest and the reward state are not dataset categories, but share the language. */
export const INTEREST_COLOR = "#e47267";
export const STILL_YOURS_COLOR = "#7af1dc";

export const CATEGORY_ORDER: SpendCategory[] = (
  Object.values(CATEGORY_REGISTRY) as CategoryMeta[]
)
  .sort((a, b) => a.order - b.order)
  .map((c) => c.key);

/** Segments are light or dark, so label text has to flip with them. */
export function textOn(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#1b2630" : "#fafbfd";
}
