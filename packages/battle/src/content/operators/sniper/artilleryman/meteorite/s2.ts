import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { roundHit, createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Definition as EffectDefinition } from "../../../../../core/effect/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { resolveType, type Layer } from "../../../../../core/unit/capability/layer/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { hatred } from "../../../../common/targeting.js";
import { damageTarget, splashTargets } from "../projectile.js";
import { NORMAL_SPLASH_RADIUS, attackCandidates } from "../targeting.js";
import type { createNormal } from "./attack.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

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

function compareAir(a: Layer, b: Layer) {
    return Number(resolveType(b) === "AIR") - Number(resolveType(a) === "AIR");
}

function createLauncher(s: Skill) {
    const launch = tracking.standard<Meteorite, Target, projectile.Snapshot>(
        { id: "projectile_meteo_s2", ...projectile.flight },
        (battle, shot, reason) => {
            if (reason !== "ARRIVED" && reason !== "EXPLICIT" && reason !== "EXPIRED") {
                return battle;
            }

            const { source, target: main, snapshot } = shot.state;
            if (!vitality.canReceiveHp(battle, main)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, shot, reason === "ARRIVED" ? null : main);
            const targets =
                reason === "ARRIVED"
                    ? splashTargets(battle, shot.state, NORMAL_SPLASH_RADIUS)
                    : [main];

            for (const target of targets) {
                if (!vitality.canReceiveHp(battle, target)) {
                    continue;
                }

                battle = install(battle, target, reduction(s.defense), {
                    source: source.get(battle) === undefined ? null : source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "DEADLINE", tick: battle.tick + s.debuffTicks },
                }).state;
                battle = damageTarget(
                    battle,
                    shot.state,
                    target,
                    (state, owner) => projectile.attack(state, owner, snapshot.attackBonus),
                    s.scale,
                ).state;
            }

            return battle;
        },
    );

    return projectile.launcher(launch);
}

function createCast(parameters: Parameters, s: Skill) {
    const sampleTalent = sampler(parameters.talent);
    const launch = createLauncher(s);

    return createPrepared<object, CastRound, Meteorite>({
        id: "meteorite/cast-high-explosive",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const unit = host.get(state)!;
            const active = unit.skill.activation;
            const selected = topK(
                attackCandidates(state, unit),
                1,
                chain(compareAir, hatred(state)),
            ).map(ref);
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

            return paidCast.endActivation(battle, activation, end);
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
    s: Skill,
    normal: ReturnType<typeof createNormal>,
    cast: ReturnType<typeof createCast>,
) {
    const base = common(s);

    return {
        ...base,
        activation: {
            ...base.activation,

            accepts: (battle, host) => attackCandidates(battle, host.get(battle)!).some(() => true),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );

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
    skill: Skill,
    normal: ReturnType<typeof createNormal>,
) {
    const cast = createCast(parameters, skill);

    return { action: cast, skill: createSkill(skill, normal, cast) };
}
