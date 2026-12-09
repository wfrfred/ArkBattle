import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install, ref, setState, type Definition } from "../../../../../core/effect/index.js";
import { nextPeriodicTick } from "../../../../../core/tick.js";
import { filterTag } from "../../../../../core/unit/capability/classification/index.js";
import { isAlive, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

interface Poison {
    readonly nextPulse: number;
}

export type Attachment = (
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Unit & Vitality>,
) => BattleState;

export function createTalent(talent: Parameters["talent"]): Attachment {
    if (talent === null) {
        return (battle) => battle;
    }

    const id = "underflow/poison";
    const definition: Definition<Poison, Unit & Vitality> = {
        id,
        group: { id, type: "EXTEND" },
        initialize: (battle) => ({ nextPulse: battle.tick + talent.intervalTicks }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextPulse) {
                return battle;
            }

            const target = self.ref.host.get(battle);
            if (target?.lifecycle !== "ACTIVE" || !isAlive(target)) {
                return battle;
            }

            battle = setState(battle, ref(self), {
                nextPulse: nextPeriodicTick(
                    self.state.nextPulse,
                    battle.tick,
                    talent.intervalTicks,
                ),
            });
            const request = damage.createRequest({
                source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
                killer: self.source,
                target: self.ref.host,
                attackHit: null,
                applyWay: "NONE",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: filterTag("seamonster")(target)
                            ? talent.seamonsterPower
                            : talent.power,
                    },
                },
            });

            return damage.applyDamage(
                request,
                damage.calculateDamage(battle, request, {
                    exclude: [[damage.sourceFormula, null]],
                }),
                null,
            ).state;
        },
    };

    return (battle, source, target) =>
        install(battle, target, definition, {
            source,
            scopes: [],
            resistable: false,
            durable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + talent.durationTicks },
            enabled: true,
        }).state;
}
