import type { State as BattleState } from "../../../core/battle/index.js";
import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { install, ref, setState, type Definition } from "../../../core/effect/index.js";
import { TICKS_PER_SECOND, nextPeriodicTick } from "../../../core/tick.js";
import { isAlive, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";

interface Poison {
    readonly nextPulse: number;
}

export type PoisonApplicator = (
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Unit & Vitality>,
) => BattleState;

export function create(id: string, power: number, durationTicks: number): PoisonApplicator {
    const definition: Definition<Poison, Unit & Vitality> = {
        id,
        group: { id, type: "EXTEND" },
        initialize: (battle) => ({ nextPulse: battle.tick + TICKS_PER_SECOND }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextPulse) {
                return battle;
            }

            const host = self.ref.host.get(battle);
            if (host?.lifecycle !== "ACTIVE" || !isAlive(host)) {
                return battle;
            }

            const nextPulse = nextPeriodicTick(self.state.nextPulse, battle.tick, TICKS_PER_SECOND);
            battle = setState(battle, ref(self), { nextPulse });
            const request = createRequest({
                source: null,
                attackHit: null,
                killer: self.source,
                target: self.ref.host,
                attackType: "BUFF",
                applyWay: "NONE",
                parameters: {
                    type: "ARTS",
                    attack: { power },
                },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    };

    return (battle, source, target) =>
        install(battle, target, definition, {
            source,
            scopes: [],
            resistable: false,
            durable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + durationTicks },
            enabled: true,
        }).state;
}
