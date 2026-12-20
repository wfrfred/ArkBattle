import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";
import type { Parameters } from "./parameters.js";

const launch = singleTarget.create<Unit & Host, { power: number; attackHit: damage.AttackHit }>(
    {
        id: "projectile_enemy_lrnazg",
        speedPerSecond: 18,
        lifetimeTicks: secondsToTicks(10),
    },
    (battle, host, target, shot) => {
        const source = host.get(battle);

        return damage.deal(
            battle,
            damage.createRequest({
                source: source === undefined ? null : host,
                killer: host,
                target,
                attackHit: shot.attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: source === undefined ? shot.power : resolveAttack(battle, source),
                    },
                },
            }),
        ).state;
    },
);

export function createNormal({ rangeRadius }: Parameters) {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 43,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: rangeRadius },
                    ]),
                );

            return { state: battle, value: targets.map(ref).toArray() };
        },
        output(battle, host, self) {
            const shot = {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(self.state.round),
            };

            for (const target of self.state.round.targets) {
                battle = launch(battle, host, target, shot);
            }

            return battle;
        },
    });
}
