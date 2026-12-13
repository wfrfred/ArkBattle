import type { State } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { hasSkill, type Activation } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createNormal, enemies, hit, type Target } from "../attack.js";
import { timing } from "./mode.js";

export function createAttack(
    id: string,
    attachment?: (
        battle: State,
        host: Ref<Unit>,
        target: Target,
        active: Activation,
        charged: boolean,
    ) => State,
) {
    return createNormal(id, timing, (battle, host, self) => {
        const caster = host.get(battle)!;
        const active = hasSkill(caster) ? caster.skill.activation : null;
        if (active?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const charged = "charged" in active.state && active.state.charged === true;
        const targets = enemies(battle, caster).map(ref).toArray();
        const execution = ref(self);

        for (const target of targets) {
            if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }
            if (attachment) {
                battle = attachment(battle, host, target, active, charged);

                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
            }

            battle = hit(battle, host, target, self.state.round, 1);
        }

        return battle;
    });
}
