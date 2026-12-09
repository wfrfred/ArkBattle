import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import type { Eyjafjalla } from "./unit.js";

export function release(id: string, speed: number, penetration: number) {
    const launch = singleTarget.create<
        Eyjafjalla,
        { readonly attack: number; readonly attackHit: AttackHit }
    >(
        { id, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, snapshot) => {
            const attacker = host.get(battle);
            const request = damage.createRequest({
                attackHit: snapshot.attackHit,
                source: attacker === undefined ? null : host,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power:
                            attacker === undefined
                                ? snapshot.attack
                                : resolveAttack(battle, attacker),
                    },
                    penetration: { fixed: attacker === undefined ? 0 : penetration },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    );

    return (
        battle: BattleState,
        host: Ref<Eyjafjalla>,
        target: Ref<Unit & Vitality>,
        attackHit: AttackHit,
    ) => {
        const unit = host.get(battle);

        return unit === undefined
            ? battle
            : launch(battle, host, target, {
                  attack: resolveAttack(battle, unit),
                  attackHit,
              });
    };
}
