import { createRequest, deal } from "../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import { roundHit, type AttackDefinition } from "./attack.js";

export type MeleeDamageType = "PHYSICAL" | "ARTS" | "TRUE";

export function meleeOutput(damageType: MeleeDamageType): AttackDefinition<Offense>["output"] {
    return (battle, host, self) => {
        const target = self.state.round.targets[0];
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const source = host.get(battle)!;
        const request = createRequest({
            attackHit: roundHit(self.state.round),
            source: host,
            target,
            applyWay: "MELEE",
            parameters: { type: damageType, attack: { power: resolveAttack(battle, source) } },
        });

        return deal(battle, request).state;
    };
}
