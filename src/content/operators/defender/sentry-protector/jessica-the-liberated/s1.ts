import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createNormal } from "../attack.js";
import { shot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { boostCurrentShield } from "./summons/card.js";
import type { ShieldBonus } from "./summons/unit.js";
import { defenseBonus } from "./talent.js";
import type { Jessica } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, normal: string) {
    const { id, sp, cost, defense, extraTicks } = skill;
    const opening = startup.create("jessica-the-liberated/s1-startup", 10);
    const attack = {
        ...createNormal(shot("projectile_chr_jesca2_s1"), timing(36, 2)),
        id: "jessica-the-liberated/s1-attack",
    };
    const shieldDefense = defenseBonus("jessica-the-liberated/s1-shield", defense);

    const bonus: ShieldBonus = (battle, host, activation, timer) => {
        const { expiration } = timer.get(battle)!;
        if (expiration.type === "DURATION") {
            const { duration, remaining } = expiration;
            battle = effects.setExpiration(battle, timer, {
                type: "DURATION",
                duration: duration + extraTicks,
                remaining: remaining + extraTicks,
            });
        }

        return effects.install(battle, timer.host, shieldDefense, {
            source: host,
            scopes: [activation],
            enabled: true,
            durable: false,
            resistable: false,
            expiration: { type: "INFINITE" },
        }).state;
    };

    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: defense })],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
    );
    const definition: Definition<object, object, Jessica> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, start), host, attack);

                return boostCurrentShield(battle, host, ref(self), bonus);
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    };

    return { attack, opening, skill: definition, bonus };
}
