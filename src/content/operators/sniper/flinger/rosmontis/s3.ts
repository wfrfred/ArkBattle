import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { ref } from "../../../../../core/common/ref.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { blockable, type Blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { ownerOf } from "../../../common/summon-owner.js";
import type { Aftershocks } from "../aftershock.js";
import { output, triggers, type Volley } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { instant } from "./projectile.js";
import { belongsTo } from "./summons/deployment.js";
import type { Rosmontis } from "./unit.js";

function blocked(battle: BattleState, source: Rosmontis, count: number) {
    const owner = ownerOf(battle, ref(source));
    const compare = hatred(battle);

    function priority(unit: Unit & Blockable) {
        const blocker = unit.blockable.relation?.blocker.get(battle);

        return blocker && belongsTo(blocker.definition, owner) ? 1 : 0;
    }

    return topK(
        all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(source.position, resolveRange(source)))
            .filter(blockable.hasBlockable)
            .filter((unit) => unit.blockable.relation !== null),
        count,
        (a, b) => priority(b) - priority(a) || compare(a, b),
    ).map(ref);
}

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    aftershocks: Aftershocks,
) {
    const primary = instant("projectile_chr_rosmon_s3", 1);
    const delay = roundToEven(0.17 * TICKS_PER_SECOND);

    return createPrepared<object, Volley, Rosmontis>({
        id: "rosmontis/s3-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const durationTicks = roundToEven(actions.resolveAttackPeriod(source));

            return {
                state: battle,
                value: {
                    targets: blocked(battle, source, skill.targets),
                    hitType: "PHYSICAL",
                    timing: {
                        type: "FIXED",
                        durationTicks,
                        triggers: triggers(Math.min(delay, durationTicks), aftershocks.count),
                    },
                    data: { primary, centers: [] },
                },
            };
        },
        onRelease(battle, host, self, action) {
            const [first, ...rest] = blocked(battle, host.get(battle)!, skill.targets);
            if (!first) {
                return actions.cancel(
                    actions.clearCooldown(battle, action),
                    ref(self),
                    "NO_TARGET",
                );
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...self.state.round, targets: [first, ...rest] },
            });
        },
        output: output(instant("projectile_chr_rosmon_after_shock", aftershocks.scale)),
    });
}
