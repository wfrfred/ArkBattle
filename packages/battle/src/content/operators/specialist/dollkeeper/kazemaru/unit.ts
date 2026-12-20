import { install } from "../../../../../core/effect/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { ref } from "../../../../../core/unit/index.js";
import { standMode } from "../mode.js";
import { formHooks, phase } from "../trait.js";
import { createDoll, createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { appearance } from "./talent.js";

export type Kazemaru = Operator & ActionCapability<Kazemaru> & SkillCapability<Kazemaru>;

function combat(parameters: Parameters) {
    if (parameters.skill.type === "S1") {
        return createS1(parameters.skill);
    }

    return { action: createNormal(), skill: createS2(parameters.skill, parameters.area) };
}

export function create(parameters: Parameters): Kazemaru["definition"] {
    const { attributes } = parameters;
    const selected = combat(parameters);
    const stand = createDoll();
    const burst = appearance("kazemaru/doll-appearance", parameters.area, parameters.damageScale);

    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "DOLLKEEPER" }, parameters),
        ...mode<Kazemaru>(standMode),
        hooks: formHooks({
            durationTicks: parameters.durationTicks,
            range: parameters.area,
            attackBonus: parameters.dollAttackBonus,
            maxHpBonus: 0,
            enterTicks: 60,
            returnTicks: 60,
            onForm(battle, host, form, transition) {
                if (form !== "ENTERING" || transition === null) {
                    return battle;
                }

                return install(battle, host, burst, {
                    source: host,
                    scopes: [transition],
                    expiration: { type: "DEADLINE", tick: battle.tick + 38 },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
        }),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [selected.action, stand],
            select: (battle, self) => {
                const form = phase(battle, ref(self));
                if (form === "BODY") {
                    return { state: battle, value: [selected.action.id] };
                }

                return { state: battle, value: form === "DOLL" ? [stand.id] : [] };
            },
        },
        skill: { definition: selected.skill },
    } satisfies Kazemaru["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
