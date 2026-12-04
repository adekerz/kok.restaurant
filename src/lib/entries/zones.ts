import type { DiningTableZone } from "@/lib/data/types";

export const ZONE_LABELS: Record<DiningTableZone, string> = {
  restaurant: "Зал",
  breakfast: "Завтраки",
  lounge: "Лаундж",
  vip: "VIP",
  bar: "Бар",
};

export const ZONE_ORDER: DiningTableZone[] = [
  "restaurant",
  "breakfast",
  "lounge",
  "vip",
  "bar",
];
