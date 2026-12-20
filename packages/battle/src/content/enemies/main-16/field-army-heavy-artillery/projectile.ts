import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { ignite } from "./burn.js";
import type { Parameters } from "./parameters.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function incendiaryShell(
    burn: Parameters["burn"],
): AttackDefinition<Sided & Offense>["output"] {
    const launch = singleTarget.create<Unit & Sided & Offense, Shot>(
        { id: "projectile_enemy_uacann", speedPerSecond: 4, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, shot) => {
            const position = target.get(battle)!.position;
            const source = host.get(battle);
            const request = damage.createRequest({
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
            });
            battle = damage.deal(battle, request).state;
            const launcher = host.get(battle);

            return launcher !== undefined && living(launcher)
                ? ignite(battle, launcher, position, burn)
                : battle;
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
