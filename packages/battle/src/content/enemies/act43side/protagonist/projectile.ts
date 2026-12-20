import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";
import { deal } from "../../common/elemental-damage.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function neuralShot(
    ratio: number,
    select: AttackDefinition<Host>["select"],
): AttackDefinition<Host>["output"] {
    const launch = singleTarget.create<Unit & Host, Shot>(
        { id: "projectile_enemy_crhro", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, shot) => {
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
            const current = host.get(battle);

            return deal(
                battle,
                current === undefined ? null : host,
                target,
                "NEURAL",
                (current === undefined ? shot.power : resolveAttack(battle, current)) * ratio,
            );
        },
    );

    return (battle, host, self) => {
        const { round } = self.state;
        const input = round.targets[0];
        const replacement = canReceiveHp(battle, input) ? null : select(battle, host);
        const target = replacement === null ? input : replacement.value[0];
        battle = replacement?.state ?? battle;

        const source = host.get(battle);
        if (target === undefined || source?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return launch(battle, host, target, {
            power: resolveAttack(battle, source),
            attackHit: roundHit(round),
        });
    };
}
