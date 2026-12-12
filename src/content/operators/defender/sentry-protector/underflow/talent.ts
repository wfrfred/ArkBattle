import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import { install, ref, setState, type Definition } from "../../../../../core/effect/index.js";
import { filterTag } from "../../../../../core/unit/capability/classification/index.js";
import { isAlive, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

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
    const definition: Definition<PeriodicTimer, Unit & Vitality> = {
        id,
        group: { id, type: "EXTEND" },
        initialize: () => periodic(talent.intervalTicks),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = setState(battle, ref(self), timer);

            if (!triggered) {
                return battle;
            }

            const target = self.ref.host.get(battle);
            if (target?.lifecycle !== "ACTIVE" || !isAlive(target)) {
                return battle;
            }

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

            const formulated = damage.formula(battle, request, request.source, {
                exclude: [[damage.sourceFormula, null]],
            });

            return damage.apply(damage.output(formulated)).state;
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
