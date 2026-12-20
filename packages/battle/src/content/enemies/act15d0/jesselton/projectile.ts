import { ref } from "../../../../core/common/ref.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { duration, install } from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function stormOutput(stunTicks: number): AttackDefinition<Host>["output"] {
    const launch = singleTarget.create<Unit & Host, Shot>(
        {
            id: "projectile_enemy_jakill_s1",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        (battle, host, target, shot) => {
            if (shot.attackHit === "HIT") {
                battle = install(battle, target, stun, {
                    source: host,
                    scopes: [],
                    expiration: duration(stunTicks),
                    enabled: true,
                    resistable: true,
                    durable: false,
                }).state;
            }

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
                        type: "ARTS",
                        attack: {
                            power:
                                source === undefined ? shot.power : resolveAttack(battle, source),
                        },
                    },
                }),
            ).state;
        },
    );

    return (battle, host, self) => {
        const { round } = self.state;
        const shot = {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit: roundHit(round),
        };

        for (const target of round.targets) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }

            battle = launch(battle, host, target, shot);
        }

        return battle;
    };
}
