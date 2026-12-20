import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { create, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";
import { deal } from "../../common/elemental-damage.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function createAttack({ rangeRadius, scale, neural }: Parameters) {
    const launch = singleTarget.create<Unit & Host, Shot>(
        { id: "projectile_enemy_crvln", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, shot) => {
            const source = host.get(battle);
            const power = source === undefined ? shot.power : resolveAttack(battle, source);
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: source === undefined ? null : host,
                    killer: host,
                    target,
                    attackHit: shot.attackHit,
                    applyWay: "RANGED",
                    parameters: { type: "ARTS", attack: { power, multiplier: scale } },
                }),
            ).state;
            const current = host.get(battle);

            return deal(
                battle,
                current === undefined ? null : host,
                target,
                "NEURAL",
                neural * (current === undefined ? shot.power : resolveAttack(battle, current)),
            );
        },
    );

    return create<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 43,
            triggers: [{ type: "RELEASE", offsetTicks: 18 }],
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
