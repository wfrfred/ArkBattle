import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../core/tick.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../common/actions/attack.js";
import * as singleTarget from "../../common/projectiles/single-target.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export const magicBall = {
    id: "projectile_enemy_magic_ball",
    speedPerSecond: 10,
    lifetimeTicks: secondsToTicks(10),
} satisfies singleTarget.Parameters;

export function trackingOutput(
    projectile: singleTarget.Parameters,
    damageType: "PHYSICAL" | "ARTS",
): AttackDefinition<Sided & Offense>["output"] {
    const launch = singleTarget.create<Unit & Sided & Offense, Shot>(
        projectile,
        (battle, host, target, shot) => {
            const source = host.get(battle);
            const request = damage.createRequest({
                source: source === undefined ? null : host,
                killer: host,
                target,
                attackHit: shot.attackHit,
                applyWay: "RANGED",
                parameters: {
                    type: damageType,
                    attack: {
                        power: source === undefined ? shot.power : resolveAttack(battle, source),
                    },
                },
            });

            return damage.deal(battle, request).state;
        },
    );

    return (battle, host, self) => {
        const source = host.get(battle);
        if (source === undefined) {
            return battle;
        }

        const { round } = self.state;

        return launch(battle, host, round.targets[0], {
            power: resolveAttack(battle, source),
            attackHit: roundHit(round),
        });
    };
}
