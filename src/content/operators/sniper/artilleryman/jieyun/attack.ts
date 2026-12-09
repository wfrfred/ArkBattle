import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { roundHit, createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import type { Operator } from "../../../common/unit.js";
import { blastTargets, NORMAL_SPLASH_RADIUS, selectTargets } from "../targeting.js";
import type { Jieyun } from "./unit.js";

interface Snapshot {
    readonly selectionSource: Operator;
    readonly cachedAttack: number;
    readonly attackHit: AttackHit;
}

export function createNormal(id = "normal-attack", projectile = "projectile_chr_bdhkgt") {
    const launch = tracking.standard<Operator, Unit & vitality.Vitality, Snapshot>(
        { id: projectile, speedPerSecond: 12, lifetimeTicks: secondsToTicks(10) },
        (battle, shot, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            const { source, snapshot, target: main, destination } = shot.state;
            const primary = main.get(battle);
            const owner = source.get(battle);
            const targets =
                reason === "ARRIVED"
                    ? blastTargets(
                          battle,
                          owner ?? snapshot.selectionSource,
                          primary?.position ?? destination,
                          main,
                          primary?.lifecycle === "ACTIVE" && vitality.isAlive(primary),
                          NORMAL_SPLASH_RADIUS,
                      )
                    : [main];

            for (const target of targets) {
                if (!vitality.canReceiveHp(battle, target)) {
                    continue;
                }

                const current = source.get(battle);
                const request = damage.createRequest({
                    attackHit: snapshot.attackHit,
                    source: current === undefined ? null : source,
                    target,
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power:
                                current === undefined
                                    ? snapshot.cachedAttack
                                    : offense.resolveAttack(battle, current),
                        },
                    },
                });
                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            }

            return battle;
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
                targets: selectTargets(battle, host.get(battle)!, false),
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

            return launch(battle, ref<Operator>(source), self.state.round.targets[0], {
                cachedAttack: offense.resolveAttack(battle, source),
                selectionSource: source,
                attackHit: roundHit(self.state.round),
            }).state;
        },
    });
}
