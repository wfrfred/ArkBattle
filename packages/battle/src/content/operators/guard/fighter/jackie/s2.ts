import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import { update } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { createNormal, punch } from "./attack.js";
import type { DodgeReaction } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Jackie } from "./unit.js";

function base(skill: Parameters["skill"]) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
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
            onStart(battle, host, self) {
                battle = install(battle, host, evade, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;

                if (
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const current = host.get(battle)!.action.actions.get(normal)!.execution;
                if (current?.lifecycle === "ACTIVE") {
                    battle = actions.cancel(battle, ref(current), "INTERRUPTED");
                }
                if (
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(battle, host, apply);

                return actions.clearCooldown(
                    battle,
                    ref(host.get(battle)!.action.actions.get(counter)!),
                );
            },
            onEnd(battle, host) {
                const current = host.get(battle)!.action.actions.get(counter)!.execution;
                if (current?.lifecycle === "ACTIVE") {
                    battle = actions.cancel(battle, ref(current), "INTERRUPTED");
                }

                battle = update(battle, host, clear);
                const unit = host.get(battle);

                return unit?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(unit.action.actions.get(normal)!))
                    : battle;
            },
        },
    };
}

function createCounter(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    return createPrepared<object, object, Jackie>({
        ...normalMeleeSlot,
        id: "jackie/strike-back",
        ...punch(skill.attackScale, 20, (unit) => unit.skill.activation?.lifecycle === "ACTIVE"),
    });
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const normal = createNormal((unit) => unit.skill.activation?.lifecycle !== "ACTIVE");
    const counter = createCounter(skill);

    const afterDodge: DodgeReaction = (battle, host) => {
        const unit = host.get(battle);
        if (unit?.skill.activation?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return actions.start(battle, ref(unit.action.actions.get(counter)!)).state;
    };

    return {
        afterDodge,
        action: {
            definitions: [normal, counter],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation !== null ? [] : [normal.id],
            }),
        } satisfies Pick<actions.CapabilityDefinition<Jackie>, "definitions" | "select">,
        skill: createFocus(skill, normal, counter),
    };
}
