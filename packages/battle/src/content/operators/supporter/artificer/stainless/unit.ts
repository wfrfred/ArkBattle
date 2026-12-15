import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import {
    create as attack,
    faceTarget,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { hatred, melee } from "../../../../common/targeting.js";
import { createMeleeAttack, strikeTargets } from "../../../common/attack.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createGroupAttack } from "../../../common/group-attack.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { supplyHooks } from "../device-supply.js";
import { operatorId, type Parameters, type Skill } from "./parameters.js";
import { createS1, createS2, createS3 } from "./skill.js";
import { createFirepower, createSupply } from "./summons/platform.js";
import { createPrototype } from "./summons/prototype/unit.js";

export { createFirepower, createSupply, createPrototype };

export type Stainless = Operator & ActionCapability<Stainless> & SkillCapability<Stainless>;

function timing(offsetTicks: number): SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 45,
        triggers: [{ type: "RELEASE", offsetTicks }],
        minScale: 0.1,
        maxScale: 1,
    };
}

function loadout(skill: Skill, normalId: string) {
    const id = skill.id + "/attack";

    switch (skill.type) {
        case "S1":
            return {
                definition: createS1(skill, normalId, id),
                attack: attack<Operator>({
                    id,
                    hitType: "PHYSICAL",
                    normalAttack: true,
                    applyWay: "MELEE",
                    period: { type: "ATTACK_SPEED" },
                    timing: timing(13),
                    onStart: faceTarget,
                    select(battle, host) {
                        const unit = host.get(battle)!;

                        return { state: battle, value: melee(battle, unit, resolveRange(unit), 1) };
                    },
                    output: (battle, host, self) => strikeTargets(battle, host, self, skill.scale),
                }),
                hooks: supplyHooks(skill.device.id, skill.device, (owner) =>
                    createFirepower(owner, skill.device),
                ),
            };

        case "S2":
            return {
                definition: createS2(skill, normalId, id),
                attack: createGroupAttack(id, timing(14), hatred),
                hooks: supplyHooks(skill.device.id, skill.device, (owner) =>
                    createSupply(owner, skill.device),
                ),
            };

        case "S3":
            return {
                definition: createS3(skill, normalId, id),
                attack: createMeleeAttack({ id, damageType: "PHYSICAL", timing: timing(14) }),
                hooks: supplyHooks(skill.device.id, skill.device, (owner) =>
                    createPrototype(owner, skill.device),
                ),
            };
    }
}

export function create(parameters: Parameters): Stainless["definition"] {
    const { attributes, skill } = parameters;
    const normal = createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: timing(13),
    });
    const selected = loadout(skill, normal.id);

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "ARTIFICER" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [normal, selected.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.definition },
        hooks: selected.hooks,
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
