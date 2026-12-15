import { secondsToTicks } from "../../../../../core/tick.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { isAlive, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { ScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { definition, impact, prepare, type Hit as LordHit, type Swing } from "../action.js";
import type { Talent } from "./talent.js";
import type { Frostleaf } from "./unit.js";

const ranged: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: 1,
};
const melee: ScaledAttackTiming = {
    ...ranged,
    durationTicks: 35,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
};

export interface Hit extends LordHit {
    readonly cold: boolean;
}

export function prepareNormal(battle: BattleState, unit: Frostleaf, rangedScale: number) {
    return prepare(battle, unit, {
        type: "PHYSICAL",
        count: 1,
        meleeTiming: melee,
        rangedTiming: ranged,
        rangedScale,
    });
}

export function hitTarget<S extends Hit>(
    talent: Talent,
    attach: (
        battle: BattleState,
        source: Ref<Unit> | null,
        target: Ref<Unit & Vitality>,
        hit: S,
    ) => BattleState,
) {
    return (battle: BattleState, host: Ref<Frostleaf>, target: Ref<Unit & Vitality>, hit: S) => {
        const source = host.get(battle) === undefined ? null : host;
        const receiver = target.get(battle);
        if (receiver?.lifecycle === "ACTIVE" && isAlive(receiver)) {
            battle = attach(battle, source, target, hit);

            if (hit.cold && target.get(battle)?.lifecycle === "ACTIVE") {
                battle = talent.apply(battle, source, target);
            }
        }

        return impact(battle, host, target, hit);
    };
}

export function normalDefinition(rangedScale: number, talent: Talent) {
    const apply = hitTarget(talent, (battle) => battle);

    return definition<Frostleaf, Swing, Hit>({
        id: "normal-attack",
        type: "PHYSICAL",
        prepare: (battle, host) => ({
            state: battle,
            value: prepareNormal(battle, host.get(battle)!, rangedScale),
        }),
        sample: (battle, _swing, hit) => {
            const rolled = talent.roll(battle);

            return { state: rolled.state, value: { ...hit, cold: rolled.value } };
        },
        impact: apply,
        launch: singleTarget.create(
            { id: "projectile_frostl", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
            apply,
        ),
    });
}
