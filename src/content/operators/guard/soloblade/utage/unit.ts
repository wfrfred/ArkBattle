import { output } from "../../../../../core/battle/resource/hp/damage/index.js";
import {
    applyHealing,
    calculateHealing,
} from "../../../../../core/battle/resource/hp/healing/index.js";
import { attackSpeed, berserk } from "../../../../../core/effects/berserk.js";
import { healFree, shelter } from "../../../../../core/effects/protection.js";
import { install, type Initial } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as units from "../../../../../core/unit/index.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { baseUnit } from "../../../standard.js";
import type { Operator } from "../../../operator.js";
import { create as attack } from "./action.js";
import { create as createSkill } from "./skill.js";
import { belowHp, coldBlood } from "./effect.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Utage = Operator & ActionCapability<Utage> & SkillCapability<Utage>;

export function create(parameters: Parameters) {
    const { attributes, heal } = parameters;
    const normal = attack(parameters);
    const speed = berserk(attackSpeed, { ...parameters.berserk, sample: "HOST" });
    const protection =
        parameters.shelter === null
            ? null
            : belowHp(parameters.shelter.threshold, shelter(parameters.shelter.ratio));
    const bonus =
        parameters.coldBlood === null
            ? null
            : belowHp(parameters.coldBlood.threshold, coldBlood(parameters.coldBlood));

    const skill: ReturnType<typeof createSkill> = {
        ...createSkill(parameters.skill, normal),
        onEnter(battle, host) {
            const initial: Initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
            };
            battle = install(battle, host, healFree, initial).state;
            battle = install(battle, host, speed, initial).state;

            if (protection !== null) {
                battle = install(battle, host, protection, initial).state;
            }

            return bonus === null ? battle : install(battle, host, bonus, initial).state;
        },
    };
    const hooks = Hooks.empty().set(output, {
        id: "utage/trait-heal",
        priority: 0,
        accepts(battle, { request }) {
            const target = request.target.get(battle);

            return (
                request.nature !== "LOSS" &&
                target !== undefined &&
                hasClassification(target) &&
                target.definition.classification.side === "ENEMY"
            );
        },
        invoke(battle, { request }, value) {
            const host = request.source?.get(battle);
            if (host?.lifecycle !== "ACTIVE" || !hasVitality(host) || !isAlive(host)) {
                return { state: battle, value };
            }

            const healRequest = {
                source: units.ref(host),
                target: units.ref(host),
                parameters: { power: heal, multiplier: 1 },
            };

            return {
                state: applyHealing(healRequest, calculateHealing(battle, healRequest, null), null)
                    .state,
                value,
            };
        },
    });

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "SOLOBLADE" }, parameters),
        hooks,
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: skill },
    } satisfies Utage["definition"];
}
