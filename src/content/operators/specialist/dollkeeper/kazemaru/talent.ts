import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";

export function appearance(area: readonly TilePosition[], scale: number) {
    return (battle: BattleState, host: Ref<Unit & Offense & Sided>) => {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const targets = all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND"]))
            .filter(targeting.inRange(source.position, fromTiles(area, "RIGHT")))
            .map(ref)
            .toArray();

        for (const target of targets) {
            const current = host.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                break;
            }

            const request = createRequest({
                source: host,
                target,
                attackHit: null,
                applyWay: "MELEE",
                parameters: {
                    type: "ARTS",
                    attack: { power: resolveAttack(battle, current), multiplier: scale },
                },
            });
            battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
        }

        return battle;
    };
}
