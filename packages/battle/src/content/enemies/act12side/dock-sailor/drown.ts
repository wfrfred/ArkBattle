import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { forHost, install, setState, type Definition } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";

export function drown(power: number) {
    const passive: Definition<{ readonly nextTick: number }, Unit> = {
        id: "dock-sailor/drown",
        group: null,
        initialize: (battle) => ({ nextTick: battle.tick }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            battle = setState(battle, ref(self), { nextTick: battle.tick + TICKS_PER_SECOND });
            const unit = self.ref.host.get(battle);
            if (
                !unit ||
                !hasVitality(unit) ||
                !forHost(battle, self.ref.host).some(
                    (effect) =>
                        effect.definition.id === "terrain/deepsea" && effect.lifecycle === "ACTIVE",
                )
            ) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: null,
                    target: ref(unit),
                    attackType: "NONE",
                    attackHit: null,
                    applyWay: "NONE",
                    hitRecovery: false,
                    parameters: { type: "TRUE", attack: { power } },
                }),
            ).state;
        },
    };

    return Hooks.empty().set(entered, {
        id: passive.id,
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);
            const { state } = install(battle, host, passive, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            });

            return { state, value: undefined };
        },
    });
}
