import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks, TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { fromVector, turn } from "../../../../core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    disappeared,
    hasPresence,
    isPresent,
} from "../../../../core/unit/capability/presence/index.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { optional, removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, type State } from "../../../common/actions/attack.js";
import { impact, launch } from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { hatred } from "../../../common/targeting.js";
import { targets } from "./action.js";
import type { Parameters } from "./parameters.js";
import type { YanGuardian } from "./unit.js";

type Skill = Parameters["single"];

type Target = Unit & Vitality;

function flame(source: Ref<YanGuardian>, skill: Skill): effects.Definition<PeriodicTimer, Target> {
    const splash = skill.id === "Skill_2";
    const id = splash ? "yan-guardian/flame-splash" : "yan-guardian/flame";

    return {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => periodic(TICKS_PER_SECOND),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);
            const owner = source.get(battle);
            const center = self.ref.host.get(battle);
            if (!triggered || !owner || !center || !isPresent(center)) {
                return battle;
            }

            // 主目标在本跳死亡会卸载附着，已选中的同跳溅射仍应结算。
            const victims = splash
                ? targets(battle, owner, 0.8, center.position).map(ref).toArray()
                : [self.ref.host];

            for (const target of victims) {
                const current = source.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source,
                        target,
                        applyWay: "NONE",
                        attackHit: null,
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power: resolveAttack(battle, current),
                                multiplier: skill.multiplier,
                            },
                        },
                    }),
                ).state;
            }

            const latest = self.ref.host.get(battle);
            const caster = source.get(battle);
            if (splash && latest && caster && ref(self).get(battle)?.lifecycle === "ACTIVE") {
                const direction = fromVector(Vec2.sub(latest.position, caster.position));
                if (direction !== null) {
                    battle = turn(battle, source, direction, "FORCED");
                }
            }

            return battle;
        },
    };
}

type Channel = { readonly shot: Ref<projectiles.Projectile> } | { readonly finishAt: number };

interface Line extends tracking.State {
    readonly source: Ref<YanGuardian>;
    readonly target: Ref<Target>;
    readonly cast: Ref<actions.Execution<State<Channel>>>;
    readonly expiresAt: number | null;
}

const postDelay = secondsToTicks(0.933);

function line(skill: Skill) {
    const definition: projectiles.Definition<
        Line,
        projectiles.Slowable & projectiles.Eliminatable
    > &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_enemy_acloon_line",
        eliminatable: true,
        target: tracking.target,
        onEnter(battle, self) {
            const shot = ref(self);
            const disconnect = setHook(disappeared, {
                id: `@projectile/${self.id}/line`,
                priority: 0,
                invoke: (state) => ({
                    state: projectiles.remove(state, shot, "EXPLICIT"),
                    value: undefined,
                }),
            });

            return update(battle, self.state.target, optional(hasPresence, disconnect));
        },
        onTick(battle, self) {
            const { target, source, expiresAt } = self.state;
            const current = target.get(battle);
            const shot = ref(self);
            if (!current || !living(current) || !isPresent(current)) {
                return projectiles.remove(battle, shot, "EXPLICIT");
            }

            if (expiresAt !== null) {
                return battle.tick >= expiresAt
                    ? projectiles.remove(battle, shot, "EXPIRED")
                    : projectiles.update(battle, shot, { position: current.position });
            }

            const moved = tracking.move(
                battle,
                self,
                perSecondToPerTick(10),
                projectiles.resolveMoveScale(self),
            );
            battle = projectiles.update(battle, shot, {
                position: moved.position,
                state: {
                    ...self.state,
                    destination: moved.destination,
                    expiresAt: moved.reached ? battle.tick + secondsToTicks(7) : null,
                },
            });

            if (!moved.reached) {
                return battle;
            }

            battle = impact(battle, self, target, moved.position);

            return effects.install(battle, target, flame(source, skill), {
                source,
                scopes: [shot],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        onEnd(battle, self) {
            const { cast, target } = self.state;
            const unit = target.get(battle);
            if (unit && hasPresence(unit)) {
                battle = update(
                    battle,
                    ref(unit),
                    removeHook(disappeared, `@projectile/${self.id}/line`),
                );
            }

            const current = cast.get(battle);

            return current?.lifecycle === "ACTIVE"
                ? actions.setExecutionState(battle, cast, {
                      ...current.state,
                      round: {
                          ...current.state.round,
                          data: { finishAt: battle.tick + postDelay },
                      },
                  })
                : battle;
        },
    };

    return definition;
}

export function createFlame(skill: Skill) {
    const definition = line(skill);
    const action = createPrepared<object, Channel, YanGuardian>({
        id: skill.id,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: skill.cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const candidates = targets(battle, host.get(battle)!, skill.radius).filter(
                targeting.inLayers(["GROUND"]),
            );

            return {
                state: battle,
                value: {
                    targets: topK(candidates, 1, hatred(battle)).map(ref),
                    data: { finishAt: battle.tick + postDelay },
                    hitType: null,
                    timing: {
                        type: "FIXED",
                        durationTicks: 0,
                        triggers: [{ type: "RELEASE", offsetTicks: 0 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];
            const current = target.get(battle);
            if (!current || !living(current) || !isPresent(current)) {
                return battle;
            }

            const owner = host.get(battle)!;
            const shot = projectiles.initialize(battle, {
                definition,
                side: owner.side.value,
                position: owner.position,
                move: { contributions: [] },
                state: {
                    target,
                    source: host,
                    cast: ref(self),
                    destination: current.position,
                    expiresAt: null,
                },
            });
            battle = actions.setExecutionState(shot.state, ref(self), {
                ...self.state,
                round: { ...round, data: { shot: ref(shot.value) } },
            });

            return launch(battle, shot.value, host);
        },
        canFinish(battle, _host, self) {
            const { data } = self.state.round;

            return "finishAt" in data && battle.tick >= data.finishAt;
        },
        onEnd(battle, _host, self, action) {
            const { data } = self.state.round;
            if ("shot" in data && data.shot.get(battle)?.lifecycle === "ACTIVE") {
                battle = projectiles.remove(battle, data.shot, "EXPLICIT");
            }

            return actions.resetCooldown(battle, action);
        },
    });

    return silenceableAction(action, "BLOCK_START");
}
