import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { deal } from "../../common/elemental-damage.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

const projectile = {
    id: "projectile_enemy_mhslim",
    speedPerSecond: 5,
    lifetimeTicks: secondsToTicks(10),
} satisfies singleTarget.Parameters;

export function trackingOutput(epDamageRatio: number): AttackDefinition<Sided & Offense>["output"] {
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
                    type: "ARTS",
                    attack: {
                        power: source === undefined ? shot.power : resolveAttack(battle, source),
                    },
                },
            });

            battle = damage.deal(battle, request).state;
            const current = host.get(battle);
            const power = current === undefined ? shot.power : resolveAttack(battle, current);

            return deal(
                battle,
                current === undefined ? null : host,
                target,
                "BURN",
                power * epDamageRatio,
            );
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
