import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { peakPerformanceAttack } from "../../../../../core/effects/attribute.js";
import { available } from "../../../../../core/lifetime/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Offense } from "../../../../../core/unit/capability/offense/index.js";
import { hpRatio, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";

type Recipient = Unit & Vitality & Offense;

interface State {
    readonly nextTick: number;
    readonly bonus: Ref<effects.Effect> | null;
}

export function peak(id: string, { ratio, attack }: { ratio: number; attack: number }) {
    const bonus = peakPerformanceAttack(attack);
    const interval = secondsToTicks(0.1);

    function sample(battle: BattleState, self: effects.Effect<State, Recipient>) {
        const parent = ref(self);
        const previous = self.state.bonus;
        const qualifies = hpRatio(self.ref.host.get(battle)!) > ratio;
        const state = {
            nextTick: battle.tick + interval,
            bonus: qualifies && previous !== null && available(battle, previous) ? previous : null,
        };
        battle = effects.setState(battle, parent, state);

        if (!qualifies) {
            return previous === null ? battle : effects.remove(battle, previous);
        }
        if (state.bonus !== null) {
            return battle;
        }

        const installed = effects.install(battle, self.ref.host, bonus, {
            source: self.source,
            scopes: [parent],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
        });
        battle = installed.state;
        const child = installed.value;
        if (child === null || !available(battle, child)) {
            return battle;
        }

        return parent.get(battle)?.state === state
            ? effects.setState(battle, parent, { ...state, bonus: child })
            : effects.remove(battle, child);
    }

    return {
        id,
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick, bonus: null }),
        onEnable: sample,
        onTick: (battle, self) =>
            battle.tick >= self.state.nextTick ? sample(battle, self) : battle,
        onDisable(battle, self) {
            battle = effects.setState(battle, ref(self), { ...self.state, bonus: null });

            return self.state.bonus === null ? battle : effects.remove(battle, self.state.bonus);
        },
    } satisfies effects.Definition<State, Recipient>;
}
