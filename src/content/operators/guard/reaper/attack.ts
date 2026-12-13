import type { State as BattleState } from "../../../../core/battle/index.js";
import { blockedUnits } from "../../../../core/battle/blocking/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort } from "../../../../core/common/collection/order.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type {
    SkillCapability,
    SpDefinition,
} from "../../../../core/unit/capability/skill/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { turn } from "../../../../core/unit/capability/facing/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import {
    type AttackTiming,
    createPrepared,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import * as replacement from "../../../common/actions/replacement.js";
import { hatred } from "../../../common/targeting.js";
import { normalMeleeSlot, strikeTargets } from "../../common/attack.js";
import type { Operator } from "../../common/unit.js";

type AdditionalTarget = (battle: BattleState, target: Unit) => boolean;

export function targets(battle: BattleState, source: Operator, additional?: AdditionalTarget) {
    const eligible = targeting.damage(source)(battle);
    const inRange = targeting.inRange(source.position, resolveRange(source));

    return blockedUnits(battle, ref(source))
        .filter(eligible)
        .concat(() =>
            sort(
                all(battle)
                    .filter(eligible)
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(inRange),
                hatred(battle),
            ),
        )
        .concat(() =>
            additional === undefined
                ? []
                : all(battle)
                      .filter(living)
                      .filter(isPresent)
                      .filter(targeting.inCategories(["DEFAULT"]))
                      .filter(targeting.inLayers(["GROUND"]))
                      .filter(inRange)
                      .filter((target) => additional(battle, target)),
        )
        .distinct(ref)
        .map(ref)
        .toArray();
}

type Timing<H> = ScaledAttackTiming | ((source: H) => AttackTiming);

function behavior<H extends Operator>(timing: Timing<H>, scale = 1, additional?: AdditionalTarget) {
    return {
        prepare(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    timing: typeof timing === "function" ? timing(source) : timing,
                    targets: targets(battle, source, additional),
                    data: {},
                },
            };
        },
        onStart(battle, host) {
            const source = host.get(battle)!;

            return turn(battle, host, source.occupancy.direction === "LEFT" ? "LEFT" : "RIGHT");
        },
        onRelease(battle, host, self, action) {
            const [first, ...others] = targets(battle, host.get(battle)!, additional);
            if (first === undefined) {
                if (self.state.clock.nextTrigger === 1) {
                    battle = actions.clearCooldown(battle, action);
                }

                return actions.cancel(battle, ref(self), "NO_TARGET");
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...self.state.round, targets: [first, ...others] },
            });
        },
        output: (battle, host, self) => strikeTargets(battle, host, self, scale),
    } satisfies Pick<
        PreparedAttackDefinition<object, object, H>,
        "prepare" | "onStart" | "onRelease" | "output"
    >;
}

export function createAttack<H extends Operator>(
    id: string,
    timing: ScaledAttackTiming,
    additional?: AdditionalTarget,
) {
    return createPrepared<object, object, H>({
        ...normalMeleeSlot,
        id,
        ...behavior<H>(timing, 1, additional),
    });
}

export function createDoubleStrike<H extends Operator & SkillCapability>(
    skill: {
        readonly id: string;
        readonly sp: SpDefinition;
        readonly cost: number;
        readonly scale: number;
    },
    normal: ScaledAttackTiming,
    enhanced: Timing<H>,
) {
    return replacement.create<object, object, H>({
        ...normalMeleeSlot,
        skill,
        normal: behavior<H>(normal),
        enhanced: {
            ...behavior<H>(enhanced, skill.scale),
            hasTarget: (battle, self) => targets(battle, self).length > 0,
        },
    });
}
