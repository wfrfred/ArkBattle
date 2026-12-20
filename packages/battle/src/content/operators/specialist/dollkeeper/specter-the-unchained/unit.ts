import {
    hasExecution,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { standMode } from "../mode.js";
import { phase } from "../trait.js";
import { hooks } from "./doll.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export { createRosterEffects } from "./talent.js";

export type Specter = Operator & ActionCapability<Specter> & SkillCapability<Specter>;

function createNormal() {
    return createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 36,
            triggers: [{ type: "RELEASE", offsetTicks: 12 }],
            minScale: 0.1,
            maxScale: null,
        },
    });
}

function combat({ skill, area }: Parameters) {
    const normal = createNormal();

    switch (skill.type) {
        case "S1": {
            const { cast, skill: definition } = createS1(skill, area);

            return { type: skill.type, skill: definition, cast, definitions: [normal, cast] };
        }

        case "S2":
            return { type: skill.type, skill: createS2(skill), definitions: [normal] };

        case "S3": {
            const { mode, opening, skill: definition } = createS3(skill);

            return {
                type: skill.type,
                mode,
                skill: definition,
                definitions: [normal, opening, mode],
            };
        }
    }
}

export function create(parameters: Parameters): Specter["definition"] {
    const selected = combat(parameters);
    const { attributes } = parameters;

    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "DOLLKEEPER" }, parameters),
        ...mode<Specter>((battle, self) => {
            if (
                selected.type === "S1" &&
                self.skill.activation?.lifecycle === "ACTIVE" &&
                phase(battle, ref(self)) === "BODY"
            ) {
                return hasExecution(battle, ref(self), selected.cast.id) ? "Empty" : "S1";
            }

            return standMode(battle, self);
        }),
        hooks: hooks(parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: selected.definitions,
            select(battle, self) {
                if (
                    phase(battle, ref(self)) !== "BODY" ||
                    (selected.type === "S1" && hasExecution(battle, ref(self), selected.cast.id))
                ) {
                    return { state: battle, value: [] };
                }

                const attack =
                    selected.type === "S3" && self.skill.activation?.lifecycle === "ACTIVE"
                        ? selected.mode.id
                        : "normal-attack";

                return { state: battle, value: [attack] };
            },
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
