import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import type { Host } from "../../common/attack.js";

interface Barrage {
    readonly source: Unit & Host;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly nextAt: number;
    readonly expiresAt: number;
    readonly remaining: number;
}

const interval = secondsToTicks(0.5333);

export function highestHp(left: Unit & Vitality, right: Unit & Vitality) {
    return right.vitality.health.hp - left.vitality.health.hp;
}

const volley: projectiles.Definition<Barrage> = {
    id: "projectile_enemy_vtsk_s",
    onTick(battle, self) {
        const { source, power, attackHit, nextAt, expiresAt, remaining } = self.state;
        if (battle.tick >= expiresAt) {
            return projectiles.remove(battle, ref(self), "EXPIRED");
        }
        if (battle.tick < nextAt) {
            return battle;
        }

        const host = ref(source);
        const live = host.get(battle);
        const candidates = all(battle)
            .filter(
                targeting.damage(live ?? source, (rule) => rule === camouflageRestriction)(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(self.position, [
                    { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
                ]),
            );
        const target = topK(candidates, 1, highestHp)[0];
        const left = remaining - Number(target !== undefined);
        battle = projectiles.update(battle, ref(self), {
            state: { ...self.state, nextAt: nextAt + interval, remaining: left },
        });

        if (target === undefined) {
            return battle;
        }

        battle = damage.deal(
            battle,
            damage.createRequest({
                source: live === undefined ? null : host,
                killer: host,
                target: ref(target),
                attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: live === undefined ? power : resolveAttack(battle, live) },
                },
            }),
        ).state;

        return left === 0 && ref(self).get(battle)?.lifecycle === "ACTIVE"
            ? projectiles.remove(battle, ref(self), "ARRIVED")
            : battle;
    },
};

export function bombard(
    battle: BattleState,
    source: Unit & Host,
    position: WorldPosition,
    attackHit: damage.AttackHit,
    hits: number,
) {
    const created = projectiles.initialize(battle, {
        definition: volley,
        side: source.side.value,
        position,
        state: {
            source,
            power: resolveAttack(battle, source),
            attackHit,
            nextAt: battle.tick + secondsToTicks(0.8) + interval,
            expiresAt: battle.tick + secondsToTicks(5.85),
            remaining: hits,
        },
    });

    return projectiles.add(created.state, created.value);
}
