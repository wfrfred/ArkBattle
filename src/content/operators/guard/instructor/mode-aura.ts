import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import {
    forHost,
    install,
    setEnabled,
    type Definition,
    type HostRef,
} from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, type Unit } from "../../../../core/unit/index.js";
import type { ContactState } from "../../../common/aura.js";

export function createModeAura<H extends Unit>(
    id: string,
    resolveHost: (unit: Unit) => HostRef<H> | null,
    normal: Definition<ContactState, H>,
    enhanced: Definition<ContactState, H> | null,
) {
    const hooks = Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            const host = resolveHost(unit);
            if (host === null) {
                return { state: battle, value: undefined };
            }

            for (const definition of [normal, enhanced]) {
                if (definition !== null) {
                    battle = install(battle, host, definition, {
                        source: host,
                        scopes: [],
                        resistable: false,
                        durable: false,
                        expiration: { type: "INFINITE" },
                        enabled: definition === normal,
                    }).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });

    function switchMode(battle: BattleState, host: Ref<H>, active: boolean) {
        const disable = active ? normal : enhanced;
        const enable = active ? enhanced : normal;

        for (const definition of [disable, enable]) {
            const attached = forHost(battle, host).find(
                (effect) => effect.definition === definition,
            );
            if (attached !== undefined) {
                battle = setEnabled(battle, ref(attached), definition === enable);
            }
        }

        return battle;
    }

    return { hooks, switchMode };
}
