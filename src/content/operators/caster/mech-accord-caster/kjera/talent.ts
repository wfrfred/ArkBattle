import * as maps from "../../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasDirection } from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function talentHooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const low = [modifier({ multiplier: talent.attackBonus })];
    const high = [modifier({ multiplier: talent.highAttackBonus })];
    const contribution = setAttackContribution({
        id: "kjera/lowlands",
        group: null,
        value: (battle, self) => {
            if (!hasRange(self) || !hasDirection(self)) {
                return low;
            }

            const origin = World.toTile(self.position);
            const direction = self.occupancy.direction;
            let count = 0;

            for (const offset of self.range.tiles) {
                const position = Vec2.add(origin, Tile.rotate(offset, direction));
                if (maps.get(battle.battlefield.map, position)?.state.elevation === "LOWLAND") {
                    count += 1;

                    if (count >= talent.lowlandCount) {
                        return high;
                    }
                }
            }

            return low;
        },
    });

    return Hooks.empty().set(entered, {
        id: "kjera/lowlands",
        priority: 0,
        invoke: (battle, unit) => ({
            state: hasOffense(unit) ? update(battle, ref(unit), contribution) : battle,
            value: undefined,
        }),
    });
}
