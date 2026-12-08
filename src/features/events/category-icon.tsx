import { isStandardEventCategory } from "../../shared/lib/event-categories";
import type { MessageKey } from "../../shared/i18n/messages";
import type { ComponentType } from "react";
import {
  Bus,
  Hotel,
  Luggage,
  Plane,
  ShoppingBag,
  Tag,
  Utensils,
  type IconProps,
} from "../../shared/ui/icons";

const ICONS: Record<string, ComponentType<IconProps>> = {
  lodging: Hotel,
  transport: Bus,
  food: Utensils,
  tours: Luggage,
  shopping: ShoppingBag,
  flight: Plane,
};

/** Decorative: the category name is always printed next to it. */
export function CategoryIcon({
  category,
  size = 16,
}: {
  category: string | null;
  size?: number;
}) {
  const Icon = (isStandardEventCategory(category) && ICONS[category]) || Tag;
  return <Icon size={size} />;
}

export function categoryLabelKey(category: string | null): MessageKey | null {
  return isStandardEventCategory(category)
    ? (`ev.cat.${category}` as MessageKey)
    : null;
}
