import type { State as BattleState } from "../../../core/battle/index.js";
import { World, type WorldPosition } from "../../../core/geometry/coordinate.js";
import { hasProfession } from "../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../core/unit/index.js";

export function arenaSide(battle: BattleState, position: WorldPosition): "LEFT" | "RIGHT" | null {
    const [column] = World.toTile(position);
    const center = (battle.battlefield.map.columns - 1) / 2;

    if (column === center) {
        return null;
    }

    return column < center ? "LEFT" : "RIGHT";
}

export function isOperator(unit: Unit): boolean {
    if (!hasProfession(unit)) {
        return false;
    }

    const { base } = unit.definition.profession;

    return base !== "TOKEN" && base !== "TRAP";
}
