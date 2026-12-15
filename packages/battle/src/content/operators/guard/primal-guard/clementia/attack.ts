import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import type { Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import { turn, type Facing } from "../../../../../core/unit/capability/facing/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as attack from "../../../../common/actions/attack.js";
import { dealWithSourceApplied } from "../../../../common/actions/damage.js";
import { fromDamage } from "../../../../common/effects/injury.js";
import { melee } from "../../../../common/targeting.js";
import { createMeleeAttack } from "../../../common/attack.js";

export function timing(release: number): attack.SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 36,
        triggers: [{ type: "RELEASE", offsetTicks: release }],
        minScale: 0.1,
        maxScale: null,
    };
}

export function createNormal() {
    return createMeleeAttack({ id: "normal-attack", damageType: "PHYSICAL", timing: timing(11) });
}

export function select(count: number) {
    return (battle: BattleState, host: Ref<Unit & Sided & Blocker & Occupancy & Range>) => {
        const source = host.get(battle)!;

        return { state: battle, value: melee(battle, source, resolveRange(source), count) };
    };
}

export function faceDeployment(battle: BattleState, host: Ref<Unit & Facing & Occupancy>) {
    const direction = host.get(battle)!.occupancy.direction;

    return turn(battle, host, direction === "LEFT" ? "LEFT" : "RIGHT", "FORCED");
}

export function erodingStrike(
    scale: number,
    ratio: number,
): attack.AttackDefinition<Offense>["output"] {
    return (battle, host, self) => {
        const execution = ref(self);
        const hit = attack.roundHit(self.state.round);
        const injury = fromDamage(`clementia/erosion/${self.id}`, "EROSION", ratio, "NORMAL");

        for (const target of self.state.round.targets) {
            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE" || execution.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const request = damage.createRequest({
                source: host,
                target,
                attackHit: hit,
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, source), multiplier: scale },
                },
            });
            battle = dealWithSourceApplied(battle, request, {
                ...injury,
                accepts: (_battle, { basis }) => basis.type === "PHYSICAL",
            });
        }

        return battle;
    };
}
