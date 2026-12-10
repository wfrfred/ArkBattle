import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type {
    ActionCapability,
    Definition as ActionDefinition,
} from "../../../../core/unit/capability/action/index.js";
import type { Type } from "../../../../core/unit/capability/elemental/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import type { Definition, SpDefinition } from "../../../../core/unit/capability/skill/index.js";
import { compose, ref, removeHook, setHook, update } from "../../../../core/unit/index.js";
import { resetAttack } from "../../../common/actions/attack.js";
import { epFromArtsDamage } from "./trait.js";

interface Parameters {
    readonly id: string;
    readonly sp: SpDefinition;
    readonly cost: number;
    readonly durationTicks: number;
    readonly attack: number;
    readonly epRatio: number;
}

export function createInjuryAttackSkill(
    skill: Parameters,
    type: Type,
    normal: Pick<ActionDefinition, "id">,
    attack: Pick<ActionDefinition, "id">,
) {
    const { id } = skill;
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setHook(damage.sourceApplied, epFromArtsDamage(id, type, skill.epRatio)),
    );
    const end = compose(offense.removeAttackContribution(id), removeHook(damage.sourceApplied, id));

    return {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(battle, host, attack);

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, start)
                    : battle;
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normal);

                return update(battle, host, end);
            },
        },
    } satisfies Definition<object, object, offense.Offense & ActionCapability>;
}
