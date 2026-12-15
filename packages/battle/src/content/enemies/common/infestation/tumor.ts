import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceable } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import {
    blockable,
    type Relation,
    type Blockable,
} from "../../../../core/unit/capability/blocking/index.js";
import { ref, setHook, removeHook, update, type Unit } from "../../../../core/unit/index.js";

export function slowBlocker(multiplier: number) {
    const id = "tumor/slow-blocker";
    const slow: effects.Definition<object, Unit & action.ActionCapability> = {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ multiplier })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };

    function contactFor(relation: Relation) {
        const contact: effects.Definition<object, Unit & Blockable> = {
            id: "tumor/contact",
            group: null,
            initialize: () => ({}),
            onInstall(battle, self) {
                const refToContact = ref(self);

                return update(
                    battle,
                    self.ref.host,
                    setHook(blockable.released, {
                        id: `@effect/${self.id}/release`,
                        priority: 0,
                        invoke: (state, released) => ({
                            state:
                                released.relation === relation
                                    ? effects.remove(state, refToContact, "RELEASED")
                                    : state,
                            value: undefined,
                        }),
                    }),
                );
            },
            onEnd: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    removeHook(blockable.released, `@effect/${self.id}/release`),
                ),
            onEnable(battle, self) {
                const blocker = relation.blocker.get(battle);
                if (!blocker || !action.hasAction(blocker)) {
                    return battle;
                }

                return effects.install(battle, ref(blocker), slow, {
                    source: self.ref.host,
                    scopes: [ref(self)],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onDisable(battle, self) {
                return effects.removeMatching(
                    battle,
                    relation.blocker,
                    (e) => e.definition === slow && e.source === self.ref.host,
                    "SUPPRESSED",
                );
            },
        };

        return silenceable(contact);
    }

    return Hooks.empty().set(blockable.acquired, {
        id,
        priority: 0,
        invoke(battle, { host, relation }) {
            if (host.get(battle)?.blockable.relation !== relation) {
                return { state: battle, value: undefined };
            }

            const talent = contactFor(relation);
            const { state } = effects.install(battle, host, talent, {
                source: host,
                scopes: [relation.blocker],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "INFINITE" },
            });

            return { state, value: undefined };
        },
    });
}
