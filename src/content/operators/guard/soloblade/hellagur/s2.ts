import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { dodge } from "../../../../../core/effects/protection/index.js";
import type { CapabilityDefinition } from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { doubleStrike, requirePrimary, type Round } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Hellagur } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const { id, cost, sp } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const evade = dodge(skill.dodge, ["PHYSICAL"]);
    const attack = createPrepared<object, Round, Hellagur>({
        ...normalMeleeSlot,
        id: "hellagur/s2-attack",
        ...doubleStrike(35, [18, 20], 1),
        onRelease: requirePrimary,
    });
    const definition = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const activation = ref(self);
                battle = install(update(battle, host, bonus), host, evade, {
                    source: host,
                    scopes: [activation],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;

                return activation.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, attack)
                    : battle;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(id)),
                    host,
                    normal,
                ),
        },
    } satisfies Definition<object, object, Hellagur>;

    const select: NonNullable<CapabilityDefinition<Hellagur>["select"]> = (battle, self) => ({
        state: battle,
        value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal],
    });

    return { attack, skill: definition, select };
}
