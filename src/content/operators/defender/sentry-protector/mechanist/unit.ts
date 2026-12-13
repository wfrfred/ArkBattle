import { secondsToTicks } from "../../../../../core/tick.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal, createShot } from "../attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { talents } from "./summons/unit.js";

export type Mechanist = Operator & ActionCapability<Mechanist> & SkillCapability<Mechanist>;

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
};

export function create(parameters: Parameters): Mechanist["definition"] {
    const { attributes, skill } = parameters;
    const normal = createNormal(
        createShot({
            id: "projectile_chr_mcnist",
            speedPerSecond: 20,
            lifetimeTicks: secondsToTicks(10),
        }),
        timing,
    );

    function selectSkill(skill: Parameters["skill"]) {
        switch (skill.type) {
            case "S1":
                return createS1(skill, normal);

            case "S2":
                return createS2(skill, normal, timing);

            case "S3":
                return createS3(skill, normal);
        }
    }

    const selected = selectSkill(skill);

    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "SENTRY_PROTECTOR" }, parameters),
        hooks: talents(parameters, "onManual" in selected ? selected.onManual : undefined),
        skill: { definition: selected.skill },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions:
                "opening" in selected
                    ? [normal, selected.attack, selected.opening]
                    : [normal, selected.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
