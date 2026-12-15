import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/common/ref.js";
import { install } from "../../../../../../core/effect/index.js";
import type { CapabilityDefinition } from "../../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import * as range from "../../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../../core/unit/index.js";
import { create, resetAttack } from "../../../../../common/actions/attack.js";
import * as startup from "../../../../../common/actions/startup.js";
import { healSelf, modeAttack, normalTiming, stunningStrike } from "../attack.js";
import type { S3 } from "../parameters.js";
import { smoke } from "./smoke.js";
import type { Hoederer } from "../unit.js";

export function createS3(skill: S3, normal: string) {
    const { id, sp, cost, durationTicks } = skill;
    const opening = startup.create("hoederer/s3-begin", 45);
    const attack = create<Hoederer>({
        ...modeAttack,
        id: "hoederer/s3-attack",
        timing: normalTiming,
        onRelease: (battle, host) => healSelf(battle, host, skill.healRatio),
        output: stunningStrike(skill.stunTicks, skill.stunChance),
    });
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.maxHp })],
        }),
        range.setForwardExtendContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.forward })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeMaxHpContribution(id),
        range.removeForwardExtendContribution(id),
    );
    const effect = smoke(skill);
    const definition: Definition<object, object, Hoederer> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, bonus), host, attack);

                return install(battle, host, effect, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };
    const select: NonNullable<CapabilityDefinition<Hoederer>["select"]> = (battle, self) => ({
        state: battle,
        value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal],
    });

    return { skill: definition, opening, attack, select };
}
