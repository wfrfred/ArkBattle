import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { install } from "../../../../core/effect/index.js";
import { silenceableAction, silenceAnti } from "../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import {
    cancel,
    resetCooldown,
    setExecutionState,
    type ExecutionRef,
} from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { towards } from "../../../common/projectiles/motion.js";
import type { Host } from "../../common/attack.js";
import * as elemental from "../../common/elemental-damage.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

interface Channel {
    readonly line: Ref<projectiles.Projectile> | null;
}

interface Link {
    readonly execution: ExecutionRef;
    readonly host: Ref<Unit & Host>;
    readonly target: Ref<Unit & Vitality>;
    readonly attackHit: damage.AttackHit;
    readonly expiresAt: number;
    readonly nextHit: number | null;
}

interface Charge {
    readonly host: Ref<Unit & Host>;
    readonly power: number;
}

export function createSpecial({
    skillRadius,
    cooldownTicks,
    durationTicks,
    scale,
    finishRatio,
}: Parameters) {
    const line: projectiles.Definition<Link> = {
        id: "projectile_enemy_dwlock_line",
        target: tracking.target,
        onTick(battle, self) {
            const { host, target, execution, attackHit, expiresAt, nextHit } = self.state;
            const identity = ref(self);
            const source = host.get(battle);
            const receiver = target.get(battle);
            if (
                source === undefined ||
                execution.get(battle)?.lifecycle !== "ACTIVE" ||
                receiver === undefined ||
                !living(receiver) ||
                !isPresent(receiver)
            ) {
                return projectiles.remove(battle, identity, "SOURCE_UNAVAILABLE");
            }

            if (battle.tick >= expiresAt) {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            const motion =
                nextHit === null
                    ? towards(self.position, receiver.position, perSecondToPerTick(8), 1, 0.1)
                    : { position: receiver.position, reached: true };
            const hit = motion.reached && (nextHit === null || battle.tick >= nextHit);
            battle = projectiles.update(battle, identity, {
                position: motion.position,
                state: { ...self.state, nextHit: hit ? battle.tick + secondsToTicks(1) : nextHit },
            });

            if (!hit) {
                return battle;
            }

            if (nextHit === null) {
                battle = projectileEvent.impact(battle, self, target, motion.position);
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    attackHit,
                    attackType: "BUFF",
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, source), multiplier: scale },
                    },
                }),
            ).state;
        },
        onEnd(battle, self, reason) {
            const { execution } = self.state;

            return reason !== "EXPIRED" && execution.get(battle)?.lifecycle === "ACTIVE"
                ? cancel(battle, execution, "LINK_LOST")
                : battle;
        },
    };
    const charge: projectiles.Definition<Charge> = {
        id: "projectile_enemy_dwlock_charge",
        onEnter: (battle, self) => projectiles.remove(battle, ref(self), "ARRIVED"),
        onEnd(battle, self, reason) {
            const { host, power } = self.state;
            const source = host.get(battle);
            if (reason !== "ARRIVED" || source === undefined) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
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
                battle = elemental.deal(
                    battle,
                    host.get(battle) === undefined ? null : host,
                    target,
                    "NECROSIS",
                    power * finishRatio,
                );
            }

            return battle;
        },
    };
    const endStart = 18 + durationTicks;

    return silenceableAction(
        createPrepared<object, Channel, Host>({
            id: "death-eye",
            normalAttack: false,
            applyWay: "RANGED",
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            initialize: (battle) => ({ state: battle, value: {} }),
            prepare(battle, host) {
                const targets = selectRangedTarget(battle, host.get(battle)!, skillRadius, [
                    "GROUND",
                    "AIR",
                ]);

                return {
                    state: battle,
                    value: {
                        targets,
                        hitType: "ARTS",
                        data: { line: null },
                        timing: {
                            type: "FIXED",
                            durationTicks: endStart + 35,
                            triggers: [
                                { type: "RELEASE", offsetTicks: 18 },
                                { type: "OUTPUT", offsetTicks: endStart + 20 },
                            ],
                        },
                    },
                };
            },
            onStart(battle, host, self) {
                battle = faceTarget(battle, host, self);

                return install(battle, host, silenceAnti, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            },
            output(battle, host, self, _action, index) {
                const { round } = self.state;
                const target = round.targets[0];
                const receiver = target.get(battle);
                if (receiver === undefined || !living(receiver) || !isPresent(receiver)) {
                    return cancel(battle, ref(self), "LINK_LOST");
                }

                const source = host.get(battle)!;
                if (index === 0) {
                    const shot = projectiles.initialize(battle, {
                        definition: line,
                        position: source.position,
                        side: source.side.value,
                        state: {
                            host,
                            target,
                            execution: ref(self),
                            attackHit: roundHit(round),
                            expiresAt: battle.tick + durationTicks,
                            nextHit: null,
                        },
                    });
                    battle = setExecutionState(shot.state, ref(self), {
                        ...self.state,
                        round: { ...round, data: { line: ref(shot.value) } },
                    });

                    return projectileEvent.launch(battle, shot.value, host);
                }

                const shot = projectiles.initialize(battle, {
                    definition: charge,
                    position: receiver.position,
                    side: source.side.value,
                    state: { host, power: resolveAttack(battle, source) },
                });

                return projectiles.add(shot.state, shot.value);
            },
            onEnd(battle, _host, self, action) {
                const link = self.state.round.data.line;
                if (link?.get(battle)?.lifecycle === "ACTIVE") {
                    battle = projectiles.remove(battle, link, "EXPLICIT");
                }

                return resetCooldown(battle, action);
            },
        }),
        "BLOCK_START",
    );
}
