import type { State as BattleState } from "../../core/battle/index.js";
import * as observers from "../../core/battle/unit-hook.js";
import { ref, type Ref } from "../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
    type Group,
} from "../../core/effect/index.js";
import { all, type Unit } from "../../core/unit/index.js";

export interface State {
    readonly recipients: readonly Ref<Effect>[];
}

export function entryAura<S extends object, H extends object>(
    id: string,
    child: Definition<S, Unit & H> & {
        readonly group: Extract<Group, { type: "DEFAULT" }> | null;
    },
    eligible: (battle: BattleState, source: Unit, target: Unit) => target is Unit & H,
): Definition<State, Unit> {
    function attach(battle: BattleState, parent: Ref<Effect<State, Unit>>, reference: Ref<Unit>) {
        const self = parent.get(battle);
        const source = self?.ref.host.get(battle);
        const target = reference.get(battle);
        if (
            self?.lifecycle !== "ACTIVE" ||
            !self.enabled ||
            source?.lifecycle !== "ACTIVE" ||
            target?.lifecycle !== "ACTIVE" ||
            !eligible(battle, source, target)
        ) {
            return battle;
        }

        if (
            self.state.recipients.some((recipient) => {
                const current = recipient.get(battle);

                return (
                    recipient.host === reference &&
                    current !== undefined &&
                    current.lifecycle !== "ENDING"
                );
            })
        ) {
            return battle;
        }

        const installed = install(battle, ref(target), child, {
            source: self.ref.host,
            scopes: [parent],
            resistable: false,
            expiration: { type: "INFINITE" },
            enabled: true,
        });
        const recipient = installed.value;
        battle = installed.state;

        if (recipient === null) {
            return battle;
        }

        const attached = recipient.get(battle);
        if (attached === undefined || attached.lifecycle === "ENDING") {
            return battle;
        }

        const current = parent.get(battle);
        if (
            current?.lifecycle !== "ACTIVE" ||
            !current.enabled ||
            current.ref.host.get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return remove(battle, recipient, "AURA_ENDED");
        }

        const recipients = current.state.recipients.filter((previous) => {
            const current = previous.get(battle);

            return current !== undefined && current.lifecycle !== "ENDING";
        });
        if (recipients.some((previous) => previous.host === reference)) {
            return remove(battle, recipient, "AURA_ENDED");
        }

        return setState(battle, parent, { recipients: [...recipients, recipient] });
    }

    return {
        id,
        group: null,
        initialize: () => ({ recipients: [] }),
        onEnable(battle, self) {
            const identity = ref(self);
            battle = observers.setHook(battle, observers.entered, {
                id: `${id}/${self.id}`,
                priority: 0,
                invoke: (state, target) => ({
                    state: attach(state, identity, ref(target)),
                    value: undefined,
                }),
            });

            for (const target of all(battle)) {
                battle = attach(battle, identity, ref(target));
            }

            return battle;
        },
        onDisable(battle, self) {
            battle = observers.removeHook(battle, observers.entered, `${id}/${self.id}`);
            battle = setState(battle, ref(self), { recipients: [] });

            for (const recipient of self.state.recipients) {
                battle = remove(battle, recipient, "AURA_ENDED");
            }

            return battle;
        },
    };
}
