import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import * as skill from "../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function createNormal({ rangeRadius, ammoCost }: Parameters) {
    const launch = singleTarget.create<Unit & Host, Shot>(
        { id: "projectile_enemy_hlegle", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, shot) => {
            const receiver = target.get(battle);
            const active =
                receiver !== undefined && skill.hasSkill(receiver)
                    ? receiver.skill.activation
                    : null;
            if (
                active?.lifecycle === "ACTIVE" &&
                active.duration.type === "AMMO" &&
                active.duration.remaining > 0
            ) {
                const identity = skill.ref(active);
                battle = skill.consume(battle, identity, ammoCost).state;

                return skill.check(battle, identity);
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
                        type: "PHYSICAL",
                        attack: {
                            power:
                                source === undefined ? shot.power : resolveAttack(battle, source),
                        },
                    },
                }),
            ).state;
        },
    );

    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        onStart: faceTarget,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            triggers: [{ type: "RELEASE", offsetTicks: 23 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]),
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(round),
            });
        },
    });
}
