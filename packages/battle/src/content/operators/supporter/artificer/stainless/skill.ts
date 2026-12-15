import type { State } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, remove, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { deployedDevices, recharge } from "../device-supply.js";
import type { Skill } from "./parameters.js";
import { enhanceAll, firepowerMode, supplyMode } from "./summons/platform.js";
import type { Stainless } from "./unit.js";

type SkillDefinition = Definition<object, object, Stainless>;

function timed({ id, sp, cost, durationTicks }: Skill) {
    return {
        id,
        sp,
        initialize: (battle: State) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL" as const,
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
        },
    };
}

export function createS1(
    skill: Extract<Skill, { type: "S1" }>,
    normalId: string,
    attackId: string,
): SkillDefinition {
    const base = timed(skill);
    const { device } = skill;
    const enhanced = firepowerMode(device, true);

    return {
        ...base,
        activation: {
            ...base.activation,
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attackId);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = recharge(battle, host, device.id, 1);

                return enhanceAll(battle, ref(active), device.id, enhanced);
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normalId);

                for (const unit of deployedDevices(battle, host, device.id)) {
                    battle = remove(battle, unit, { reason: "DEATH", killer: null });
                }

                return battle;
            },
        },
    };
}

export function createS2(
    skill: Extract<Skill, { type: "S2" }>,
    normalId: string,
    attackId: string,
): SkillDefinition {
    const base = timed(skill);
    const { id, device } = skill;
    const enhanced = supplyMode(device, true);
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
    );

    return {
        ...base,
        activation: {
            ...base.activation,
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, start), host, attackId);

                return enhanceAll(battle, ref(active), device.id, enhanced);
            },
            onEnd(battle, host) {
                battle = resetAttack(update(battle, host, end), host, normalId);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? recharge(battle, host, device.id, 1)
                    : battle;
            },
        },
    };
}

export function createS3(
    skill: Extract<Skill, { type: "S3" }>,
    normalId: string,
    attackId: string,
): SkillDefinition {
    const base = timed(skill);
    const { id, device } = skill;
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.attackSpeed })],
        }),
    );
    const end = compose(offense.removeAttackContribution(id), actions.removeSpeedContribution(id));

    return {
        ...base,
        activation: {
            ...base.activation,
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, start), host, attackId);

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? recharge(battle, host, device.id, 1)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normalId),
        },
    };
}
