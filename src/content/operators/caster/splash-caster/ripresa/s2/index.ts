import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import { topK } from "../../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../../../core/unit/index.js";
import {
    roundHit,
    createRelease,
    type AttackTiming,
} from "../../../../../common/actions/attack.js";
import { hatred } from "../../../../../common/targeting.js";
import { primaryCandidates } from "../../targeting.js";
import type { Parameters } from "../parameters.js";
import type { Ripresa } from "../unit.js";
import { launcher } from "./projectile.js";

type Target = Unit & Vitality;

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

const timing: AttackTiming = {
    type: "FIXED",
    durationTicks: 45,
    triggers: [
        { type: "RELEASE", offsetTicks: 8 },
        { type: "OUTPUT", offsetTicks: 9 },
        { type: "OUTPUT", offsetTicks: 10 },
    ],
};

const exclusion: effects.Definition<object, Target> = {
    id: "ripresa/s2-exclude",
    group: {
        id: "ripresa/s2-exclude",
        type: "UNIQUE",
        partition: (battle, source) =>
            source === null ? null : (cardForUnit(battle, source) ?? source),
    },
    initialize: () => ({}),
};

function excluded(battle: BattleState, target: Ref<Target>, source: Ref<Unit>): boolean {
    return effects
        .forHost(battle, target)
        .some(
            (effect) =>
                effect.definition === exclusion &&
                effect.lifecycle === "ACTIVE" &&
                effect.source === source,
        );
}

function createCast(parameters: Parameters, skill: Skill) {
    const launch = launcher(parameters.talent, skill);

    return createRelease<object, { readonly activation: skills.ActivationRef }, Ripresa>({
        id: "ripresa/cast-finale",
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "RANGED",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)?.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? { hitType: "ARTS", timing, data: { activation: ref(active) } }
                        : null,
            };
        },
        output(battle, host, self, _action, segmentIndex) {
            const unit = host.get(battle)!;
            const chosen = topK(
                primaryCandidates(battle, unit).filter(
                    (target) => !excluded(battle, ref(target), host),
                ),
                1,
                hatred(battle),
            )[0];

            if (chosen === undefined) {
                return battle;
            }

            const target = ref(chosen);
            battle = effects.install(battle, target, exclusion, {
                source: host,
                scopes: [],
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + 45 },
                enabled: true,
            }).state;

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? launch(battle, host, target, segmentIndex, roundHit(self.state.round))
                : battle;
        },
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
        },
    });
}

function createSkill(
    skill: Skill,
    cast: ReturnType<typeof createCast>,
): skills.Definition<object, object, Ripresa> {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) =>
                primaryCandidates(battle, host.get(battle)!).some(() => true),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const unit = host.get(battle);
                if (
                    unit?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(unit.action.actions.get(cast)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host, active) {
                const execution = host.get(battle)?.action.actions.get(cast)?.execution;

                return execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(active)
                    ? actions.cancel(battle, ref(execution), "INTERRUPTED")
                    : battle;
            },
        },
    };
}

export function createS2(parameters: Parameters, skill: Skill) {
    const action = createCast(parameters, skill);

    return { action, skill: createSkill(skill, action) };
}
