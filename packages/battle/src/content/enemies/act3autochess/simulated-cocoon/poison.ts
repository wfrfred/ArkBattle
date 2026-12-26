import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, setState, type Definition } from "../../../../core/effect/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";

export function poison(
    id: string,
    group: NonNullable<Definition["group"]>,
    power: number,
    intervalTicks: number,
): Definition<{ nextTick: number }, Unit & Vitality> {
    return {
        id,
        group,
        initialize: (battle) => ({ nextTick: battle.tick + intervalTicks }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            battle = setState(battle, ref(self), { nextTick: battle.tick + intervalTicks });

            if (!canReceiveHp(battle, self.ref.host)) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
                    killer: self.source,
                    target: self.ref.host,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: { type: "TRUE", attack: { power } },
                }),
            ).state;
        },
    };
}
