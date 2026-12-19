import { defineContentEvent } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import type { Unit } from "../../../../../core/unit/index.js";

export interface ShieldChange {
    readonly unit: Ref<Unit>;
    readonly position: WorldPosition;
    readonly remaining: number;
}

export const shieldRecharged = defineContentEvent<ShieldChange>("mudrock.shieldRecharged");

export const shieldConsumed = defineContentEvent<ShieldChange>("mudrock.shieldConsumed");
