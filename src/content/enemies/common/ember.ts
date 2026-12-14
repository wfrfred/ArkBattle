import type { Ref } from "../../../core/common/ref.js";
import * as effects from "../../../core/effect/index.js";
import { disarm } from "../../../core/effects/abnormal/index.js";
import { invisible } from "../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../core/tick.js";
import { blockable } from "../../../core/unit/capability/blocking/index.js";
import { compose, removeHook, setHook, update } from "../../../core/unit/index.js";
import { propRebirth, type Host } from "./rebirth.js";

const id = "dublinn-flamechaser/ember";

interface Concealment {
    readonly restoreAt: number;
    readonly cloak: Ref<effects.Effect> | null;
}

const concealment: effects.Definition<Concealment, Host> = {
    id,
    group: null,
    initialize: () => ({ restoreAt: 0, cloak: null }),
    onInstall(battle, self) {
        const host = self.ref.host;
        const reference = effects.ref(self);
        const cloak = effects.install(battle, host, invisible, {
            source: host,
            scopes: [reference],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable: true,
            resistable: false,
        });
        const hidden = cloak.value;
        if (!hidden) {
            return cloak.state;
        }

        return update(
            cloak.state,
            host,
            compose(
                setHook(blockable.acquired, {
                    id,
                    priority: 0,
                    invoke: (state) => ({
                        state: effects.setEnabled(state, hidden, false),
                        value: undefined,
                    }),
                }),
                setHook(blockable.released, {
                    id,
                    priority: 0,
                    invoke: (state) => ({
                        state: effects.setState(state, reference, {
                            restoreAt: state.tick + secondsToTicks(3),
                            cloak: hidden,
                        }),
                        value: undefined,
                    }),
                }),
            ),
        );
    },
    onTick(battle, self) {
        if (
            self.state.cloak === null ||
            battle.tick < self.state.restoreAt ||
            self.ref.host.get(battle)?.blockable.relation !== null
        ) {
            return battle;
        }

        battle = effects.setState(battle, effects.ref(self), { restoreAt: 0, cloak: null });

        return effects.setEnabled(battle, self.state.cloak, true);
    },
    onEnd: (battle, self) =>
        update(
            battle,
            self.ref.host,
            compose(removeHook(blockable.acquired, id), removeHook(blockable.released, id)),
        ),
};

export function ember(parameters: { readonly hits: number; readonly ticks: number }) {
    return propRebirth({
        ...parameters,
        bornTicks: 30,
        ratio: 1,
        onBorn: (battle, host, scope) =>
            effects.install(battle, host, effects.composeEffect(concealment, [disarm]), {
                source: host,
                scopes: [scope],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            }).state,
    });
}
