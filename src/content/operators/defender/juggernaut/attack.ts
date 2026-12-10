import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../core/battle/resource/hp/damage/index.js";
import { ref as executionRef } from "../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import {
    roundHit,
    create as attack,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { type hatred, melee } from "../../../common/targeting.js";

export type AttackHost = Sided & Occupancy & Blocker & Offense & Range;

export function createGroupAttack(id: string, timing: ScaledAttackTiming, compare: typeof hatred) {
    return attack<AttackHost>({
        id,
        hitType: "PHYSICAL",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const self = host.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value: melee(
                    battle,
                    self,
                    resolveRange(self),
                    Math.max(1, blocker.resolveCapacity(self.definition.blocker, self.blocker)),
                    compare(battle),
                ),
            };
        },
        output(battle, host, self) {
            const execution = executionRef(self);

            for (const target of self.state.round.targets) {
                const attacker = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    attacker?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const request = createRequest({
                    attackHit: roundHit(self.state.round),
                    source: host,
                    target,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, attacker) },
                    },
                });
                battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
            }

            return battle;
        },
    });
}
