import type { State as BattleState } from "../../../core/battle/index.js";
import { createRequest, deal } from "../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../core/common/timer.js";
import { install, ref, setState, type Definition } from "../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../core/tick.js";
import { isAlive, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";

interface Poison {
    readonly installedAt: number;
    readonly timer: PeriodicTimer;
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
        initialize: (battle) => ({ installedAt: battle.tick, timer: periodic(TICKS_PER_SECOND) }),
        onTick(battle, self) {
            // A hit before the Effect phase must still wait a full interval.
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const { timer, triggered } = advance(self.state.timer, 1);
            battle = setState(battle, ref(self), { ...self.state, timer });

            if (!triggered) {
                return battle;
            }

            const host = self.ref.host.get(battle);
            if (host?.lifecycle !== "ACTIVE" || !isAlive(host)) {
                return battle;
            }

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

            return deal(battle, request).state;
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
