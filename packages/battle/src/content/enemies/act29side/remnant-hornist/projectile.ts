import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";

const projectile = {
    id: "projectile_enemy_ltnhor",
    speedPerSecond: 10,
    lifetimeTicks: secondsToTicks(10),
};

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

const launch = singleTarget.create<Unit & Host, Shot>(projectile, (battle, host, target, shot) => {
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
});

export const shoot: AttackDefinition<Host>["output"] = (battle, host, self) => {
    const { round } = self.state;
    const shot = {
        power: resolveAttack(battle, host.get(battle)!),
        attackHit: roundHit(round),
    };

    for (const target of round.targets) {
        battle = launch(battle, host, target, shot);
    }

    return battle;
};
