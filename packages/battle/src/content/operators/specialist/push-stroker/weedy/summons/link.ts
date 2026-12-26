import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { ref } from "../../../../../../core/common/ref.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../../core/unit/capability/occupancy/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { all, type Unit } from "../../../../../../core/unit/index.js";
import { summoner } from "../../../../common/summon-owner.js";
import { tokenId } from "../parameters.js";

export function trigger(battle: BattleState, source: Unit & Occupancy, distance: number) {
    const owner = ref(source);
    const [x, y] = source.occupancy.tile;

    for (const unit of all(battle)) {
        if (
            unit.lifecycle !== "ACTIVE" ||
            unit.definition.id !== tokenId ||
            summoner(battle, unit) !== owner ||
            !hasOccupancy(unit) ||
            !skills.hasSkill(unit)
        ) {
            continue;
        }

        const [tx, ty] = unit.occupancy.tile;
        if (Math.abs(tx - x) + Math.abs(ty - y) <= distance) {
            return skills.request(battle, ref(unit.skill)).state;
        }
    }

    return battle;
}
