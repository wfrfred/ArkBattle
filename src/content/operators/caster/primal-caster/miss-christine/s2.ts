import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { World, type WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectile from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type State as AttackState,
} from "../../../../common/actions/attack.js";
import * as arrivalPulse from "../../../../common/projectiles/arrival-pulse.js";
import { towards } from "../../../../common/projectiles/motion.js";
import { selectTargets } from "../attack.js";
import { isInBurst } from "../trait.js";
import type { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Christ } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

interface ShotState {
    readonly source: Ref<Christ>;
    readonly selectionSource: Christ;
    readonly attack: number;
    readonly attackHit: AttackHit;
    readonly flightElapsed: number;
    readonly destination: WorldPosition;
    readonly window: arrivalPulse.Window | null;
    readonly execution: Ref<actions.Execution<AttackState<CastRound>>>;
}

type Shot = projectile.Projectile<ShotState> & projectile.Slowable;

interface CastRound {
    readonly activation: skills.ActivationRef;
    readonly destination: WorldPosition;
    readonly postDelayAt: number | null;
}

const postDelayTicks = 5;
const speed = perSecondToPerTick(8);
const flightTicks = secondsToTicks(10);

function launchField(skill: Skill) {
    function pulse(battle: BattleState, self: Shot): BattleState {
        const { source, attack, selectionSource } = self.state;
        const selector = source.get(battle) ?? selectionSource;
        const targets = all(battle)
            .filter(targeting.damage(selector)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(self.position, [
                    { type: "CIRCLE", offset: [0, 0], radius: skill.radius },
                ]),
            )
            .map(ref)
            .toArray();

        for (const target of targets) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }

            const victim = target.get(battle);
            if (victim === undefined || !canReceiveHp(battle, target)) {
                continue;
            }

            const sourceUnit = source.get(battle);

            if (sourceUnit !== undefined && isInBurst(victim, "NEURAL")) {
                const request = damage.createRequest({
                    attackHit: self.state.attackHit,
                    source,
                    target,
                    applyWay: "NONE",
                    parameters: {
                        type: "ELEMENTAL",
                        attack: {
                            power: resolveAttack(battle, sourceUnit),
                            multiplier: skill.neuralScale,
                        },
                    },
                });

                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            }

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
                continue;
            }

            const owner = source.get(battle);
            const request = damage.createRequest({
                attackHit: self.state.attackHit,
                source: owner === undefined ? null : source,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: owner === undefined ? attack : resolveAttack(battle, owner),
                        multiplier: skill.scale,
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
    }

    type Definition = projectile.Definition<ShotState, projectile.Slowable> &
        projectile.Eliminatable["definition"];

    const definition: Definition = {
        id: "projectile_chr_christ_s2",
        eliminatable: true,
        onTick(battle, self) {
            const identity = ref(self);
            let window = self.state.window;
            let position = self.position;
            let flightElapsed = self.state.flightElapsed;

            if (window === null) {
                const delta = projectile.resolveMoveScale(self);
                flightElapsed += delta;

                if (flightElapsed >= flightTicks) {
                    return projectile.remove(battle, identity, "EXPIRED");
                }

                const moved = towards(position, self.state.destination, speed, delta, 0);
                position = moved.position;

                if (!moved.reached) {
                    return projectile.update(battle, identity, {
                        position,
                        state: { ...self.state, flightElapsed },
                    });
                }

                window = arrivalPulse.begin(battle.tick, skill.lingerTicks);
            }

            const progress = arrivalPulse.advance(window, battle.tick, skill.intervalTicks);

            switch (progress.type) {
                case "EXPIRED":
                    return projectile.remove(battle, identity, "EXPIRED");

                case "WAIT":
                    return battle;

                case "PULSE":
                    battle = projectile.update(battle, identity, {
                        position,
                        state: { ...self.state, flightElapsed, window: progress.window },
                    });

                    return pulse(battle, identity.get(battle)!);
            }
        },
        onEnd(battle, self) {
            const { execution } = self.state;
            const current = execution.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return actions.setExecutionState(battle, execution, {
                ...current.state,
                round: {
                    ...current.state.round,
                    data: {
                        ...current.state.round.data,
                        postDelayAt: battle.tick + postDelayTicks,
                    },
                },
            });
        },
    };

    return (
        battle: BattleState,
        source: Ref<Christ>,
        execution: ShotState["execution"],
        destination: WorldPosition,
        attackHit: AttackHit,
    ) => {
        const unit = source.get(battle)!;
        const result = projectile.initialize<ShotState, projectile.Slowable, Definition>(battle, {
            definition,
            move: { contributions: [] },
            side: unit.side.value,
            position: unit.position,
            state: {
                source,
                selectionSource: unit,
                attackHit,
                attack: resolveAttack(battle, unit),
                flightElapsed: 0,
                destination,
                execution,
                window: null,
            },
        });

        return projectile.add(result.state, result.value);
    };
}

function createCast(skill: Skill) {
    const launch = launchField(skill);

    return createPrepared<object, CastRound, Christ>({
        id: "miss-christine/s2",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            const [target] = selectTargets(battle, unit, 1);
            if (active?.lifecycle !== "ACTIVE" || target === undefined) {
                return { state: battle, value: null };
            }

            const destination = World.toTile(target.get(battle)!.position);

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 13,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                    },
                    targets: [target],
                    data: { activation: ref(active), destination, postDelayAt: null },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, execution) {
            return launch(
                battle,
                host,
                ref(execution),
                execution.state.round.data.destination,
                roundHit(execution.state.round),
            );
        },
        canFinish: (battle, _host, self) => {
            const delayAt = self.state.round.data.postDelayAt;

            return delayAt !== null && battle.tick >= delayAt;
        },
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
        },
    });
}

export function createS2(skill: Skill, normal: ReturnType<typeof createNormal>) {
    const cast = createCast(skill);
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => selectTargets(battle, host.get(battle)!, 1).length > 0,
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(source.action.actions.get(cast)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host, active) {
                const execution = host.get(battle)?.action.actions.get(cast)?.execution;
                if (
                    execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(active)
                ) {
                    battle = actions.cancel(battle, ref(execution), "INTERRUPTED");
                }

                const current = host.get(battle);

                return current?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(current.action.actions.get(normal)!))
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Christ>;

    return { action: cast, skill: definition };
}
