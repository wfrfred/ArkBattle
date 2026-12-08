import type { CapabilityDefinition as ActionDefinition } from "../../core/unit/capability/action/index.js";
import type { Definition as ElementalDefinition } from "../../core/unit/capability/elemental/index.js";
import type { Definition as OffenseDefinition } from "../../core/unit/capability/offense/index.js";
import type {
    Category,
    Hatred,
    Definition as TargetableDefinition,
} from "../../core/unit/capability/targetable/capability.js";
import type { Definition as VitalityDefinition } from "../../core/unit/capability/vitality/index.js";
import { TICKS_PER_SECOND } from "../../core/tick.js";

export function targetable(
    category: Category,
    hatred: Hatred,
    taunt: number,
): TargetableDefinition {
    return {
        category,
        hatred,
        taunt: { default: taunt, min: -2, max: 2 },
        restrictions: [],
    };
}

export function elemental(input: {
    readonly maxEp: number;
    readonly elementResistance: number;
    readonly damageResistance: number;
    readonly bursts: ElementalDefinition["bursts"];
}): ElementalDefinition {
    return {
        maxEp: { default: input.maxEp, min: 1, max: null },
        recoverySpeed: { default: 0, min: 0, max: null },
        elementResistance: { default: input.elementResistance, min: 0, max: 100 },
        damageResistance: { default: input.damageResistance, min: 0, max: 100 },
        burstRecoverySpeed: { default: 1, min: 0, max: null },
        bursts: input.bursts,
    };
}

export function vitality(attributes: {
    readonly maxHp: number;
    readonly defense: number;
    readonly resistance: number;
    readonly recoverySpeed: number;
}): VitalityDefinition {
    return {
        maxHp: { default: attributes.maxHp, min: 1, max: null },
        defense: { default: attributes.defense, min: 0, max: null },
        resistance: { default: attributes.resistance, min: 0, max: 100 },
        recoverySpeed: { default: attributes.recoverySpeed, min: 0, max: null },
        recoveryRatio: { default: 0, min: 0, max: 1 },
    };
}

export function offense(attack: number): OffenseDefinition {
    return { attack: { default: attack, min: 0, max: null } };
}

export function actionAttributes(
    attackSpeed: number,
    baseAttackTime: number,
): Pick<ActionDefinition, "speed" | "interval"> {
    return {
        speed: { default: attackSpeed, min: 20, max: null },
        interval: { default: baseAttackTime * TICKS_PER_SECOND, min: 0, max: null },
    };
}
