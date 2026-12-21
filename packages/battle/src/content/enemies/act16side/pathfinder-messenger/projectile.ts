import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import { disarmed } from "../../mechanics/disarmed.js";
import type { Parameters } from "./parameters.js";
import type { PathfinderMessenger } from "./unit.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function shot({
    scale,
    disarmTicks,
}: Parameters): AttackDefinition<PathfinderMessenger>["output"] {
    const launch = singleTarget.create<PathfinderMessenger, Shot>(
        {
            id: "projectile_enemy_mtrbty",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(5),
        },
        (battle, host, target, snapshot) => {
            if (snapshot.attackHit === "HIT") {
                battle = install(battle, target, disarmed, {
                    source: host,
                    scopes: [],
                    expiration: duration(disarmTicks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            const source = host.get(battle);
            const power = source === undefined ? snapshot.power : resolveAttack(battle, source);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: source === undefined ? null : host,
                    killer: host,
                    target,
                    attackHit: snapshot.attackHit,
                    applyWay: "RANGED",
                    parameters: { type: "ARTS", attack: { power, multiplier: scale } },
                }),
            ).state;
        },
    );

    return (battle, host, self) => {
        const { round } = self.state;

        return launch(battle, host, round.targets[0], {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit: roundHit(round),
        });
    };
}
