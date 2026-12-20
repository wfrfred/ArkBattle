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

export function rangedAttack({ rangeRadius, epDamageRatio }: Parameters) {
    const launch = singleTarget.create<Unit & Host, { power: number; attackHit: damage.AttackHit }>(
        { id: "projectile_enemy_syufo", speedPerSecond: 10, lifetimeTicks: secondsToTicks(5) },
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
                    parameters: { type: "PHYSICAL", attack: { power } },
                }),
            ).state;

            return deal(
                battle,
                host.get(battle) === undefined ? null : host,
                target,
                "EROSION",
                power * epDamageRatio,
            );
        },
    );

    return create<Host>({
        id: "flight-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        onStart: faceTarget,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 40,
            triggers: [{ type: "RELEASE", offsetTicks: 20 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]),
        output(battle, host, self) {
            const source = host.get(battle);
            const { round } = self.state;

            return source === undefined
                ? battle
                : launch(battle, host, round.targets[0], {
                      power: resolveAttack(battle, source),
                      attackHit: roundHit(round),
                  });
        },
    });
}
