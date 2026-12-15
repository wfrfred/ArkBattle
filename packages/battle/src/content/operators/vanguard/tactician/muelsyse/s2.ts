import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createRangedAttack } from "./attack.js";
import { immediate } from "./coupling.js";
import type { Skill } from "./parameters.js";
import type { Flow } from "./summons/flow.js";
import { createSupport } from "./support.js";

export function createS2(skill: Extract<Skill, { type: "S2" }>) {
    const attack = createRangedAttack("muelsyse/s2-attack", 11, "projectile_chr_mlyss_s2");
    const protection = shelter(skill.shelter);
    const melee: effects.Definition<object, Flow> = {
        id: "muelsyse/s2-melee",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            battle = update(
                battle,
                host,
                vitality.setContribution("recoveryRatio", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: skill.recovery })],
                }),
            );

            return effects.install(battle, host, protection, {
                source: host,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoveryRatio", `@effect/${self.id}/recovery`),
            ),
    };

    return immediate(
        skill,
        attack,
        createSupport(
            {
                attack: skill.attack,
                melee,
                ranged: { randomDoubleShot: true },
                refreshClonesOnStart: false,
            },
            attack.id,
        ),
    );
}
