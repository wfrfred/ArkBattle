import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectile from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { setHook, removeHook, update, type Unit } from "../../../../../core/unit/index.js";
import * as ammo from "../../../../common/actions/ammo.js";
import { faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import * as pulse from "../../../../common/projectiles/arrival-pulse.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { targets } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import { explode, snapshot, type Shot } from "./projectile.js";
import type { Mechanist } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

interface Cluster extends Shot, tracking.FlightState {
    readonly window: pulse.Window | null;
    readonly remaining: number;
}

function launcher(skill: Skill) {
    type Definition = projectile.Definition<Cluster, projectile.Slowable> &
        projectile.Eliminatable["definition"];

    const speed = perSecondToPerTick(20);
    const lifetime = secondsToTicks(10);
    const definition: Definition = {
        id: "projectile_chr_mcnist_s1",
        eliminatable: true,
        target: (_battle, self) => (self.state.window === null ? self.state.target : null),
        onTick(battle, self) {
            const identity = ref(self);
            let { position, state } = self;
            let window = state.window;
            if (!window) {
                const flight = tracking.advance(
                    battle,
                    self,
                    speed,
                    projectile.resolveMoveScale(self),
                    lifetime,
                );
                if (flight.reason === "EXPIRED") {
                    return projectile.remove(battle, identity, "EXPIRED");
                }

                position = flight.position;
                state = {
                    ...state,
                    elapsedTicks: flight.elapsedTicks,
                    destination: flight.destination,
                };

                if (flight.reason === null) {
                    return projectile.update(battle, identity, { position, state });
                }

                battle = projectileEvents.impact(battle, self, null, position);
                window = pulse.begin(battle.tick, skill.lingerTicks);
            }

            const progress = pulse.advance(window, battle.tick, skill.pulseTicks);
            if (progress.type === "EXPIRED") {
                return projectile.remove(battle, identity, "ARRIVED");
            }
            if (progress.type === "WAIT" || state.remaining === 0) {
                return battle;
            }

            battle = projectile.update(battle, identity, {
                position,
                state: { ...state, remaining: state.remaining - 1, window: progress.window },
            });

            return explode(
                battle,
                identity.get(battle)!,
                [{ type: "CIRCLE", offset: [0, 0], radius: skill.radius }],
                "PHYSICAL",
                skill.scale,
            );
        },
    };

    return (battle: BattleState, shot: Shot, target: Ref<Unit & Vitality>) => {
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const source = shot.selectionSource;
        const created = projectile.initialize<Cluster, projectile.Slowable, Definition>(battle, {
            definition,
            side: source.side.value,
            position: source.position,
            move: { contributions: [] },
            state: {
                ...shot,
                target,
                destination: target.get(battle)!.position,
                elapsedTicks: 0,
                window: null,
                remaining: skill.pulses,
            },
        });

        return projectileEvents.launch(created.state, created.value, shot.source);
    };
}

export function createS1(skill: Skill, normal: { readonly id: string }) {
    const launch = launcher(skill);
    const attack = ammo.create<Mechanist>({
        id: "mechanist/s1-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        ammoPerAction: 1,
        spareable: true,
        consumeAt: "RELEASE",
        checkAt: "ACTION_END",
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                targets: targets(battle, host.get(battle)!, 1),
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 54,
                    minScale: 0.1,
                    maxScale: 1,
                    triggers: [{ type: "RELEASE", offsetTicks: 30 }],
                },
            },
        }),
        onStart(battle, host, self) {
            const identity = ref(self);
            battle = faceTarget(battle, host, self);

            return update(
                battle,
                host,
                setHook(actions.beforeRelease, {
                    id: `mechanist/reselect-${self.id}`,
                    priority: 0,
                    invoke(current, { execution }) {
                        const active = identity.get(current);
                        if (execution === identity && active?.lifecycle === "ACTIVE") {
                            const [target] = targets(current, host.get(current)!, 1);
                            current =
                                target === undefined
                                    ? actions.cancel(current, identity, "NO_TARGET")
                                    : actions.setExecutionState(current, identity, {
                                          ...active.state,
                                          round: { ...active.state.round, targets: [target] },
                                      });
                        }

                        return { state: current, value: undefined };
                    },
                }),
            );
        },
        onEnd: (battle, host, self) =>
            update(
                battle,
                host,
                removeHook(actions.beforeRelease, `mechanist/reselect-${self.id}`),
            ),
        output: (battle, host, self) =>
            launch(
                battle,
                snapshot(battle, host, roundHit(self.state.round)),
                self.state.round.targets[0],
            ),
    });
    const definition: skills.Definition<object, object, Mechanist> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.ammo } }),
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onStart: (battle, host) =>
                resetAttack(
                    update(
                        battle,
                        host,
                        actions.setIntervalContribution({
                            id: skill.id,
                            group: null,
                            value: [modifier({ addition: skill.intervalTicks })],
                        }),
                    ),
                    host,
                    attack,
                ),
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, actions.removeIntervalContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    };

    return { attack, skill: definition };
}
