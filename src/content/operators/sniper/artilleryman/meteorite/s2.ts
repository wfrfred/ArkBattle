import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { roundHit, createPrepared, faceTarget } from "../../../../common/actions/attack.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Definition as EffectDefinition } from "../../../../../core/effect/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { NORMAL_SPLASH_RADIUS, selectTargets as targets } from "../targeting.js";
import type { createNormal } from "./attack.js";

type Target = Unit & vitality.Vitality;

interface CastRound {
    readonly activation: skills.ActivationRef;
    readonly shot: projectile.ShotRef | null;
}

function reduction(defense: number): EffectDefinition<object, Target> {
    return {
        id: "meteorite/high-explosive-shell",
        group: {
            id: "meteorite/high-explosive-shell",
            type: "DEFAULT",
            priority: -1,
        },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ addition: defense })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `effect/${self.id}/defense`),
            ),
    };
}

function createCast(parameters: Parameters, s: Extract<Parameters["skill"], { type: "S2" }>) {
    const sampleTalent = sampler(parameters.talent);
    const launch = projectile.launcher("projectile_meteo_s2", {
        scale: s.scale,
        radius: NORMAL_SPLASH_RADIUS,
        needsMain: true,
        hitMainOnStop: true,
        beforeImpact: (battle, source, receiver) =>
            install(battle, receiver, reduction(s.defense), {
                source: source.get(battle) === undefined ? null : source,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + s.debuffTicks },
            }).state,
    });

    return createPrepared<object, CastRound, Meteorite>({
        id: "cast-high-explosive",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const unit = host.get(state)!;
            const active = unit.skill.activation;
            const selected = targets(state, unit, true);
            if (active?.lifecycle !== "ACTIVE" || selected.length === 0) {
                return { state, value: null };
            }

            return {
                state,
                value: {
                    hitType: "PHYSICAL",
                    targets: selected,
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 31,
                        triggers: [{ type: "RELEASE", offsetTicks: 12 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                    data: { activation: ref(active), shot: null },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const sampled = sampleTalent(battle);
            const launched = launch(
                sampled.state,
                host,
                self.state.round.targets[0],
                sampled.value,
                roundHit(self.state.round),
            );
            if (launched.value === null) {
                return launched.state;
            }

            return actions.setExecutionState(launched.state, ref(self), {
                ...self.state,
                round: {
                    ...self.state.round,
                    data: { ...self.state.round.data, shot: launched.value },
                },
            });
        },
        canFinish: (battle, _host, self) => self.state.round.data.shot?.get(battle) === undefined,
        onEnd(battle, _host, self, _action, end) {
            const { activation, shot } = self.state.round.data;
            if (shot?.get(battle)?.lifecycle === "ACTIVE") {
                battle = projectiles.remove(battle, shot, "EXPLICIT");
            }

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
        },
    });
}

function common(s: Parameters["skill"]) {
    const base = {
        id: s.id,
        sp: s.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        requirement: s.cost,
        cost: s.cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "INFINITE" as const } }),
    };

    return { ...base, activation };
}

function createSkill(
    s: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof createNormal>,
    cast: ReturnType<typeof createCast>,
) {
    const base = common(s);

    return {
        ...base,
        activation: {
            ...base.activation,

            accepts: (battle, host) => targets(battle, host.get(battle)!, true).length > 0,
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
                const execution = host.get(battle)!.action.actions.get(cast)!.execution;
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
    } satisfies skills.Definition<object, object, Meteorite>;
}

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const cast = createCast(parameters, skill);

    return { action: cast, skill: createSkill(skill, normal, cast) };
}
