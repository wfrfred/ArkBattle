import { create as modifier } from "../../../core/common/modifier.js";
import * as actions from "../../../core/unit/capability/action/index.js";
import * as offense from "../../../core/unit/capability/offense/index.js";
import type { Definition, SpDefinition } from "../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../core/unit/index.js";

interface TimedSkill {
    readonly sp: SpDefinition;
    readonly cost: number;
    readonly durationTicks: number;
}

export interface QuickAttack extends TimedSkill {
    readonly id: "skcom_quickattack[3]";
    readonly attack: number;
    readonly speed: number;
}

export function createQuickAttack({ id, sp, cost, durationTicks, attack, speed }: QuickAttack) {
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        actions.setSpeedContribution({ id, group: null, value: [modifier({ addition: speed })] }),
    );
    const end = compose(offense.removeAttackContribution(id), actions.removeSpeedContribution(id));

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, start),
            onEnd: (battle, host) => update(battle, host, end),
        },
    } satisfies Definition<object, object, offense.Offense & actions.ActionCapability>;
}

export interface AttackSpeedUp extends TimedSkill {
    readonly id: "skcom_magic_rage[3]";
    readonly speed: number;
}

export function createAttackSpeedUp({
    id,
    sp,
    cost,
    durationTicks,
    speed,
}: AttackSpeedUp): Definition<object, object, actions.ActionCapability> {
    const start = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: speed })],
    });
    const end = actions.removeSpeedContribution(id);

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, start),
            onEnd: (battle, host) => update(battle, host, end),
        },
    };
}

export interface AttackUp extends TimedSkill {
    readonly id: "skcom_atk_up[2]" | "skcom_atk_up[3]";
    readonly attack: number;
}

export function createAttackUp({
    id,
    sp,
    cost,
    durationTicks,
    attack,
}: AttackUp): Definition<object, object, offense.Offense> {
    const start = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
    });
    const end = offense.removeAttackContribution(id);

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, start),
            onEnd: (battle, host) => update(battle, host, end),
        },
    };
}

export interface HealUp extends TimedSkill {
    readonly id: "skcom_heal_up[3]";
    readonly attack: number;
}

export function createHealUp({
    id,
    sp,
    cost,
    durationTicks,
    attack,
}: HealUp): Definition<object, object, offense.Offense> {
    const start = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
    });
    const end = offense.removeAttackContribution(id);

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, start),
            onEnd: (battle, host) => update(battle, host, end),
        },
    };
}

export interface DefenseUp extends TimedSkill {
    readonly id: "skcom_def_up[2]" | "skcom_def_up[3]";
    readonly defense: number;
}

export function createDefenseUp({
    id,
    sp,
    cost,
    durationTicks,
    defense,
}: DefenseUp): Definition<object, object, vitality.Vitality> {
    const start = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const end = vitality.removeContribution("defense", id);

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, start),
            onEnd: (battle, host) => update(battle, host, end),
        },
    };
}
