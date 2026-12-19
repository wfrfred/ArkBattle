import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { roundHit, createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { damageTargets, splashTargets, type Snapshot } from "../projectile.js";
import { NORMAL_SPLASH_RADIUS, selectTargets } from "../targeting.js";
import type { Jieyun } from "./unit.js";

export function createNormal(id = "normal-attack", projectile = "projectile_chr_bdhkgt") {
    const launch = tracking.standard<Jieyun, Unit & vitality.Vitality, Snapshot<Jieyun>>(
        { id: projectile, speedPerSecond: 12, lifetimeTicks: secondsToTicks(10) },
        (battle, shot, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            if (reason === "ARRIVED") {
                battle = projectileEvent.impact(battle, shot, null);
            } else if (vitality.canReceiveHp(battle, shot.state.target)) {
                battle = projectileEvent.impact(battle, shot, shot.state.target);
            }

            const targets =
                reason === "ARRIVED"
                    ? splashTargets(battle, shot.state, NORMAL_SPLASH_RADIUS)
                    : [shot.state.target];

            return damageTargets(battle, shot.state, targets, offense.resolveAttack, 1);
        },
    );

    return createPrepared<object, object, Jieyun>({
        id,
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                targets: selectTargets(battle, host.get(battle)!),
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 84,
                    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                    minScale: 0.1,
                    maxScale: 1,
                },
                data: {},
            },
        }),
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;

            return launch(battle, host, self.state.round.targets[0], {
                cachedAttack: offense.resolveAttack(battle, source),
                selectionSource: source,
                attackHit: roundHit(self.state.round),
            }).state;
        },
    });
}
