import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    setExecutionState,
    setState,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

interface Snowball {
    readonly launcher: Unit & Host;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

const snowballId = "snowball";

export function hasThrown(self: ActionCapability) {
    const state = self.action.actions.get(snowballId)!.state;

    return "thrown" in state && state.thrown === true;
}

export function createNormal({ rangeRadius, firstScale }: Parameters) {
    const select = selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]);
    const launch = tracking.standard<Unit & Host, Unit & Vitality, Snowball>(
        { id: "projectile_enemy_wingnt", speedPerSecond: 4, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source, snapshot } = self.state;
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        source.get(battle) ?? snapshot.launcher,
                        (rule) => rule === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "BOX", offset: [0, 0], halfExtents: [1.5, 0.5] },
                        { type: "BOX", offset: [0, 0], halfExtents: [0.5, 1.5] },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const current = source.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: current === undefined ? null : source,
                        killer: source,
                        target,
                        attackHit: snapshot.attackHit,
                        applyWay: "RANGED",
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power:
                                    current === undefined
                                        ? snapshot.power
                                        : resolveAttack(battle, current),
                                multiplier: firstScale,
                            },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    );

    return createPrepared<{ readonly thrown: boolean }, { readonly launched: boolean }, Host>({
        id: snowballId,
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { thrown: false } }),
        prepare(battle, host, action) {
            if (action.state.thrown) {
                return { state: battle, value: null };
            }

            const targets = select(battle, host);

            return {
                state: targets.state,
                value: {
                    hitType: "ARTS",
                    targets: targets.value,
                    data: { launched: false },
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 42,
                        triggers: [{ type: "RELEASE", offsetTicks: 17 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;
            const shot = launch(battle, host, round.targets[0], {
                launcher: source,
                power: resolveAttack(battle, source),
                attackHit: roundHit(round),
            });

            return shot.value === null
                ? shot.state
                : setExecutionState(shot.state, ref(self), {
                      ...self.state,
                      round: { ...round, data: { launched: true } },
                  });
        },
        onEnd(battle, _host, self, action) {
            return self.state.round.data.launched
                ? setState(battle, action, { thrown: true })
                : battle;
        },
    });
}
