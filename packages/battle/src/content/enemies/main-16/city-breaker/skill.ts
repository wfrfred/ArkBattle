import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { resetCooldown, setExecutionState } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import type { Parameters } from "./parameters.js";

interface Volley {
    readonly firedAt: readonly Ref<Unit>[];
}

interface Missile {
    readonly launcher: Unit & Host;
    readonly target: Ref<Unit>;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly impactTick: number;
}

export function choose(
    battle: BattleState,
    source: Unit & Host,
    radius: number,
    excluded: readonly Ref<Unit>[],
) {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));
    const priority = hatred(battle);

    return topK(
        candidates,
        1,
        (a, b) =>
            Number(excluded.includes(ref(a))) - Number(excluded.includes(ref(b))) || priority(a, b),
    )[0];
}

export function createSpecial({ rangeRadius, cooldownTicks, scale }: Parameters) {
    const missile: projectiles.Definition<Missile> = {
        id: "projectile_enemy_uareap_skill",
        target: tracking.target,
        onTick(battle, self) {
            const { target, impactTick } = self.state;
            const identity = ref(self);
            const position = target.get(battle)?.position ?? self.position;
            battle = projectiles.update(battle, identity, { position });

            return battle.tick >= impactTick
                ? projectiles.remove(battle, identity, "ARRIVED")
                : battle;
        },
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { launcher, power, attackHit } = self.state;
            const host = ref(launcher);
            const targets = all(battle)
                .filter(
                    targeting.damage(
                        host.get(battle) ?? launcher,
                        (rule) => rule === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.1 },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const source = host.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: source === undefined ? null : host,
                        killer: host,
                        target,
                        attackHit,
                        applyWay: "RANGED",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: source === undefined ? power : resolveAttack(battle, source),
                                multiplier: scale,
                            },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    };

    return silenceableAction(
        createPrepared<object, Volley, Host>({
            id: "sky-projectile",
            normalAttack: false,
            applyWay: "RANGED",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare(battle, host) {
                const target = choose(battle, host.get(battle)!, rangeRadius, []);

                return {
                    state: battle,
                    value:
                        target === undefined
                            ? null
                            : {
                                  targets: [ref(target)],
                                  data: { firedAt: [] },
                                  hitType: "PHYSICAL",
                                  timing: {
                                      type: "FIXED",
                                      durationTicks: 67,
                                      triggers: [
                                          { type: "RELEASE", offsetTicks: 25 },
                                          { type: "OUTPUT", offsetTicks: 31 },
                                          { type: "OUTPUT", offsetTicks: 37 },
                                      ],
                                  },
                              },
                };
            },
            onStart: faceTarget,
            output(battle, host, self) {
                const launcher = host.get(battle)!;
                const { round } = self.state;
                const { firedAt } = round.data;
                const target = choose(battle, launcher, rangeRadius, firedAt);
                if (target === undefined) {
                    return battle;
                }

                const previous = firedAt.includes(ref(target)) ? [] : firedAt;
                battle = setExecutionState(battle, ref(self), {
                    ...self.state,
                    round: { ...round, data: { firedAt: [...previous, ref(target)] } },
                });
                const shot = projectiles.initialize(battle, {
                    definition: missile,
                    position: target.position,
                    side: launcher.side.value,
                    state: {
                        launcher,
                        target: ref(target),
                        power: resolveAttack(battle, launcher),
                        attackHit: roundHit(round),
                        impactTick: battle.tick + 18,
                    },
                });

                return projectileEvent.launch(shot.state, shot.value, host);
            },
            onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
