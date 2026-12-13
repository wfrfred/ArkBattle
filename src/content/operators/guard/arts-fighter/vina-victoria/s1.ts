import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import { faceTarget } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { artsOutput } from "../attack.js";
import { trueDamage, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { VinaVictoria } from "./unit.js";

type Behavior = replacement.ReplacementBehavior<object, object, VinaVictoria>;

function prepare(hit: number): Behavior["prepare"] {
    const schedule = timing(hit);

    return (battle, host) => {
        const source = host.get(battle)!;

        return {
            state: battle,
            value: {
                data: {},
                hitType: "ARTS",
                timing: schedule,
                targets: melee(battle, source, resolveRange(source), 1),
            },
        };
    };
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const area = fromTiles(skill.range, "RIGHT");

    return replacement.create<object, object, VinaVictoria>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        skill,
        normal: { prepare: prepare(15), onStart: faceTarget, output: artsOutput },
        enhanced: {
            prepare: prepare(19),
            onStart: faceTarget,
            hasTarget: (battle, source) => hasMelee(battle, source, resolveRange(source)),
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
