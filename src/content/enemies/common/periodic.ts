import type { State as BattleState } from "../../../core/battle/index.js";
import { advance, periodic, type PeriodicTimer } from "../../../core/common/timer.js";
import { install, setState, type Definition } from "../../../core/effect/index.js";
import { Hooks } from "../../../core/hook.js";
import { entered, ref, type Unit } from "../../../core/unit/index.js";

export function periodicPassive(
    id: string,
    intervalTicks: number,
    trigger: (battle: BattleState, owner: Unit) => BattleState,
): Hooks {
    const passive: Definition<PeriodicTimer, Unit> = {
        id,
        group: null,
        initialize: () => periodic(intervalTicks),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = setState(battle, ref(self), timer);

            return triggered ? trigger(battle, self.ref.host.get(battle)!) : battle;
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            const { state } = install(battle, host, passive, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            });

            return { state, value: undefined };
        },
    });
}
