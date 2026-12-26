import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { equipment, summon } from "./summons/deployment.js";
import { talents } from "./talent.js";

export type Rosmontis = Operator &
    actions.ActionCapability<Rosmontis> &
    skills.SkillCapability<Rosmontis>;

function mode(
    skill: Exclude<Parameters["skill"], { type: "S1" }>,
    special: string,
): skills.Definition<object, object, Rosmontis> {
    const { id, sp, durationTicks } = skill;
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.interval })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
    );

    const start: skills.ActivationCallback<object, object, Rosmontis> = (battle, host, self) => {
        battle = update(battle, host, bonus);

        return ref(self).get(battle)?.lifecycle === "ACTIVE"
            ? resetAttack(battle, host, special)
            : battle;
    };

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart:
                skill.type === "S2"
                    ? start
                    : (battle, host, self, member) => {
                          battle = summon(battle, host, ref(self));
                          const current = ref(self).get(battle);

                          return current?.lifecycle === "ACTIVE"
                              ? start(battle, host, current, member)
                              : battle;
                      },
            onResume: start,
            onEnd: (battle, host) =>
                resetAttack(update(battle, host, clear), host, "normal-attack"),
        },
    };
}

export function createLoadout(parameters: Parameters): Loadout<Rosmontis["definition"]> {
    const { attributes, skill, aftershocks } = parameters;
    const base = baseUnit(operatorId, { base: "SNIPER", sub: "FLINGER" }, parameters);
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const hooks = talents(parameters);
    if (skill.type === "S1") {
        const replacement = createS1(skill, aftershocks);

        return {
            unitDefinition: {
                ...base,
                hooks,
                action: { ...action, definitions: [replacement.action] },
                skill: { definition: replacement.skill },
            },
            associatedCards: [],
        };
    }

    const normal = createNormal(aftershocks);
    const special =
        skill.type === "S2" ? createS2(skill, aftershocks) : createS3(skill, aftershocks);

    return {
        unitDefinition: {
            ...base,
            hooks,
            action: {
                ...action,
                definitions: [normal, special],
                select: (battle, self) => ({
                    state: battle,
                    value: [self.skill.activation?.lifecycle === "ACTIVE" ? special.id : normal.id],
                }),
            },
            skill: { definition: mode(skill, special.id) },
        },
        associatedCards: skill.type === "S3" ? [equipment(skill.equipment)] : [],
    };
}

export function create(parameters: Parameters): Rosmontis["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
