import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";

interface Charge {
    readonly source: Ref<Unit & Offense>;
    readonly target: Ref<Unit & Vitality>;
    readonly attackHit: damage.AttackHit;
    readonly power: number;
    readonly expiresAt: number;
}

export function createCharge(attackScale: number): projectiles.Definition<Charge> {
    return {
        id: "projectile_enemy_cqbw_s1",
        target: (_battle, self) => self.state.target,
        onTick(battle, self) {
            return battle.tick >= self.state.expiresAt
                ? projectiles.remove(battle, projectiles.ref(self), "EXPIRED")
                : battle;
        },
        onEnd(battle, self, reason) {
            const { target, source, attackHit, power } = self.state;
            if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target, target.get(battle)!.position);
            const owner = source.get(battle);
            const request = damage.createRequest({
                source: owner?.lifecycle === "ACTIVE" ? source : null,
                killer: source,
                target,
                attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: owner?.lifecycle === "ACTIVE" ? resolveAttack(battle, owner) : power,
                        multiplier: attackScale,
                    },
                },
            });

            return damage.deal(battle, request).state;
        },
    };
}
