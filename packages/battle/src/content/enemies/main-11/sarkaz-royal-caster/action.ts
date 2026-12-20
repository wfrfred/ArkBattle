import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as singleTarget from "../../../common/projectiles/single-target.js";
import type { Host } from "../../common/attack.js";
import * as elemental from "../../common/elemental-damage.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

export function createNormal({ normalRatio }: Parameters) {
    const launch = singleTarget.create<Unit & Host, Shot>(
        { id: "projectile_enemy_dwlock", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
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
                    parameters: { type: "ARTS", attack: { power } },
                }),
            ).state;

            return elemental.deal(
                battle,
                host.get(battle) === undefined ? null : host,
                target,
                "NECROSIS",
                power * normalRatio,
            );
        },
    );

    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 40,
            triggers: [{ type: "RELEASE", offsetTicks: 23 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(2.2, ["GROUND", "AIR"]),
        output(battle, host, self) {
            const { round } = self.state;

            return launch(battle, host, round.targets[0], {
                power: resolveAttack(battle, host.get(battle)!),
                attackHit: roundHit(round),
            });
        },
    });
}
