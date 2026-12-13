import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../../core/unit/index.js";
import { resetAttack } from "../../../../../common/actions/attack.js";
import { removeRemotes } from "../../remote.js";
import { activeSkill, createNormal, timing } from "../attack.js";
import type { Parameters } from "../parameters.js";
import type { Lappland } from "../unit.js";
import { createAura } from "./aura.js";
import { createPack, type Pack, type Skill } from "./wolf.js";

export function createS3(parameters: Parameters, skill: Skill) {
    const pack = createPack(parameters, skill);
    const action = createNormal(
        parameters,
        1,
        "projectile_chr_whitw2_s3",
        timing(37, 12, 1),
        activeSkill,
        pack.initialize,
    );
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attackBonus })],
    });
    const clear = offense.removeAttackContribution(skill.id);
    const definition: Definition<object, Pack, Lappland> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { wolves: [] },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = update(battle, host, bonus);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = resetAttack(battle, host, action);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return effects.install(battle, host, createAura(parameters, skill, host, active), {
                    source: host,
                    scopes: [active],
                    enabled: true,
                    durable: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onTick(battle, host, self) {
                if (battle.tick < self.startedAtTick + 3) {
                    return battle;
                }

                const unit = host.get(battle)!;

                return pack.disperse(battle, unit, ref(unit.action.actions.get(action)!), self);
            },
            onEnd(battle, host, self) {
                for (const wolf of self.state.wolves) {
                    battle = projectiles.remove(battle, wolf, "EXPLICIT");
                }

                const attack = host.get(battle)?.action.actions.get(action);
                if (attack) {
                    battle = removeRemotes(battle, attack, ref(self));
                }

                return host.get(battle)
                    ? resetAttack(update(battle, host, clear), host, action)
                    : battle;
            },
        },
    };

    return { action, skill: definition };
}
