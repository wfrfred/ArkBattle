import type { Definition } from "../../../../../core/effect/index.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";

export function appearance(
    id: string,
    area: readonly TilePosition[],
    scale: number,
): Definition<object, Unit & Offense & Sided> {
    const range = fromTiles(area, "RIGHT");

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            const source = host.get(battle);
            if (reason !== "EXPIRED" || source?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(source.position, range))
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
                battle = deal(battle, request).state;
            }

            return battle;
        },
    };
}
