import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createQuickAttack } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { distanceDamage, recoverOnSurvival } from "../module.js";
import { candidates } from "../targeting.js";
import { createNormal, createShot } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { breathHooks, focusHooks } from "./talent.js";

export type Fartooth = Operator & ActionCapability<Fartooth> & SkillCapability<Fartooth>;

function mode(skill: Parameters["skill"]) {
    switch (skill.type) {
        case "S1":
            return {
                definition: createQuickAttack(skill),
                shot: {
                    id: "fartooth/quick-attack",
                    projectile: "projectile_chr_fartth_s1",
                    collect: candidates,
                },
                opening: null,
            };

        case "S2":
            return createS2(skill);

        case "S3":
            return createS3(skill);
    }
}

export function create(parameters: Parameters): Fartooth["definition"] {
    const { attributes, skill, breath, focus, distance, survivalSp } = parameters;
    const normal = createNormal(breath !== null);
    const { shot, opening, definition } = mode(skill);
    const attack = createShot(shot, breath !== null);
    const { activation } = definition;
    const recovery = survivalSp === null ? Hooks.empty() : recoverOnSurvival(survivalSp);

    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "DEADEYE" }, parameters),
        hooks: distanceDamage(distance)
            .merge(recovery)
            .merge(focusHooks(focus))
            .merge(breathHooks(breath)),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: opening === null ? [normal, attack] : [normal, attack, opening],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
            }),
        },
        skill: {
            definition: {
                ...definition,
                activation: {
                    ...activation,
                    onStart: (battle, host) =>
                        resetAttack(activation.onStart(battle, host), host, attack),
                    onEnd: (battle, host) =>
                        resetAttack(activation.onEnd(battle, host), host, normal),
                },
            },
        },
    } satisfies Fartooth["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
