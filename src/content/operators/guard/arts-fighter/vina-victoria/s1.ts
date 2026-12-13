import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { all, ref } from "../../../../../core/unit/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMeleeTarget, normalMeleeSlot } from "../../../common/attack.js";
import { artsOutput, normalBehavior, prepareStrike } from "../attack.js";
import { normalTiming, timing, trueDamage } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { VinaVictoria } from "./unit.js";

const enhancedTiming = timing(19);

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const area = fromTiles(skill.range, "RIGHT");

    return replacement.create<object, object, VinaVictoria>({
        ...normalMeleeSlot,
        skill,
        normal: normalBehavior(normalTiming),
        enhanced: {
            hasTarget: hasMeleeTarget,
            prepare: (battle, host) => prepareStrike(battle, host.get(battle)!, enhancedTiming),
            onStart: faceTarget,
            output(battle, host, self) {
                const source = host.get(battle)!;
                const targets = all(battle)
                    .filter(targeting.damage(source)(battle))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(targeting.inRange(source.position, area))
                    .map(ref)
                    .toArray();
                battle = trueDamage(battle, host, self, targets, skill.scale);

                return artsOutput(battle, host, self);
            },
        },
    });
}
