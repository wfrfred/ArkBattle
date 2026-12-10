import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/damage.js";
import { update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { createNormal, normalSlot, punch } from "./attack.js";
import type { DodgeReaction } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

function base(skill: Parameters["skill"]) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (state: BattleState) => ({ state, value: {} }),
    };
}

function activation(skill: Parameters["skill"]) {
    return {
        trigger: "MANUAL" as const,
        startup: null,
        requirement: skill.cost,
        cost: skill.cost,
        ignoreRestrictions: [],
    };
}

function createFocus(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof createNormal>,
    counter: ReturnType<typeof createCounter>,
): SkillDefinition<object, object, Jackie> {
    const id = skill.id;
    const apply = actions.setIntervalContribution({
        id,
        group: null,
        value: [modifier.create({ finalScaler: skill.intervalScale })],
    });
    const clear = actions.removeIntervalContribution(id);
    const evade = dodge(skill.evadeChance, ["PHYSICAL"]);

    return {
        ...base(skill),
        activation: {
            ...activation(skill),
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(state, host, self) {
                state = install(state, host, evade, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;

                if (
                    ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                    host.get(state)?.lifecycle !== "ACTIVE"
                ) {
                    return state;
                }

                const current = host.get(state)!.action.actions.get(normal)!.execution;
                if (current?.lifecycle === "ACTIVE") {
                    state = actions.cancel(state, ref(current), "INTERRUPTED");
                }
                if (
                    ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                    host.get(state)?.lifecycle !== "ACTIVE"
                ) {
                    return state;
                }

                state = update(state, host, apply);

                return actions.clearCooldown(
                    state,
                    ref(host.get(state)!.action.actions.get(counter)!),
                );
            },
            onEnd(state, host) {
                const current = host.get(state)!.action.actions.get(counter)!.execution;
                if (current?.lifecycle === "ACTIVE") {
                    state = actions.cancel(state, ref(current), "INTERRUPTED");
                }

                state = update(state, host, clear);
                const unit = host.get(state);

                return unit?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(state, ref(unit.action.actions.get(normal)!))
                    : state;
            },
        },
    };
}

function createCounter(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    return createPrepared<object, object, Jackie>({
        ...normalSlot,
        id: "jackie/strike-back",
        ...punch(skill.attackScale, 20, (unit) => unit.skill.activation?.lifecycle === "ACTIVE"),
    });
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const normal = createNormal((unit) => unit.skill.activation?.lifecycle !== "ACTIVE");
    const counter = createCounter(skill);

    const afterDodge: DodgeReaction = (state, host) => {
        const unit = host.get(state);
        if (unit?.skill.activation?.lifecycle !== "ACTIVE") {
            return state;
        }

        return actions.start(state, ref(unit.action.actions.get(counter)!)).state;
    };

    return {
        afterDodge,
        action: {
            definitions: [normal, counter],
            select: (state, unit) => ({
                state,
                value: unit.skill.activation !== null ? [] : [normal.id],
            }),
        } satisfies Pick<actions.CapabilityDefinition<Jackie>, "definitions" | "select">,
        skill: createFocus(skill, normal, counter),
    };
}
