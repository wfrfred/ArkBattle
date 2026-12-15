import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { createHooks } from "./talent.js";

export type Zima = Operator & ActionCapability<Zima> & SkillCapability<Zima>;

function combat(parameters: Parameters): Pick<Zima["definition"], "action" | "skill"> {
    const { attributes, trait, fury, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S3") {
        const normal = createNormal("normal-attack", 27, trait, fury, currentTargetCount);
        const selected = createS3(currentTargetCount, skill, trait, fury!);

        function currentTargetCount(source: Zima): number {
            const { actions } = source.action;

            return (
                actions.get(selected.cast)?.execution?.state.round.data.count ??
                actions.get(normal)?.execution?.state.round.targets.length ??
                0
            );
        }

        return {
            action: {
                ...period,
                engagementAttack: null,
                definitions: [normal, selected.cast],
                select: (battle, self) => ({
                    state: battle,
                    value: self.skill.activation === null ? [normal.id] : [],
                }),
            },
            skill: { definition: selected.skill },
        };
    }

    const selected =
        skill.type === "S1"
            ? createS1(currentTargetCount, skill, parameters)
            : createS2(currentTargetCount, skill, parameters);
    const normal = createNormal(
        "normal-attack",
        27,
        trait,
        fury,
        currentTargetCount,
        selected.recover,
    );

    function currentTargetCount(source: Zima): number {
        const { actions } = source.action;

        return (
            actions.get(selected.attack)?.execution?.state.round.targets.length ??
            actions.get(normal)?.execution?.state.round.targets.length ??
            0
        );
    }

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [
                normal,
                selected.attack,
                ...(selected.opening === null ? [] : [selected.opening]),
            ],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Zima["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "EARTHSHAKER" }, parameters),
        ...combat(parameters),
        hooks: createHooks(parameters.tide),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
