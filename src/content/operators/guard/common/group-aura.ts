import type { State as BattleState } from "../../../../core/battle/index.js";
import * as observers from "../../../../core/battle/unit-hook.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../core/effect/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import {
    hasClassification,
    hasGroupTag,
} from "../../../../core/unit/capability/classification/index.js";

export interface State {
    readonly recipients: readonly Ref<Effect>[];
}

export function alliedGroup(unit: Unit, tag: string): boolean {
    return (
        hasClassification(unit) &&
        unit.definition.classification.type === "OPERATOR" &&
        unit.definition.classification.side === "ALLY" &&
        hasGroupTag(unit, tag)
    );
}

/** A faction talent applies to current and newly entered units while its parent is active. */
export function groupAura<H extends object>(
    id: string,
    child: Definition<object, Unit & H>,
    eligible: (target: Unit) => target is Unit & H,
): Definition<State, Unit> {
    function attach(battle: BattleState, parent: Ref<Effect<State, Unit>>, reference: Ref<Unit>) {
        const self = parent.get(battle);
        const target = reference.get(battle);
        if (self?.lifecycle !== "ACTIVE" || target?.lifecycle !== "ACTIVE" || !eligible(target)) {
            return battle;
        }

        if (
            self.state.recipients.some(
                (recipient) => recipient.host === reference && recipient.get(battle) !== undefined,
            )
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

        if (recipient?.get(battle) === undefined) {
            return battle;
        }

        const current = parent.get(battle);

        return current?.lifecycle === "ACTIVE"
            ? setState(battle, parent, {
                  recipients: [
                      ...current.state.recipients.filter(
                          (previous) => previous.get(battle) !== undefined,
                      ),
                      recipient,
                  ],
              })
            : remove(battle, recipient);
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
                battle = remove(battle, recipient);
            }

            return battle;
        },
    };
}
