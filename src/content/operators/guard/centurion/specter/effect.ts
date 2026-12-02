import * as observers from "../../../../../core/battle/unit-hook.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { install, ref as effectRef, type Definition } from "../../../../../core/effect/index.js";
import {
    hasClassification,
    hasGroupTag,
} from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    all,
    ref,
    update,
    setHook,
    removeHook,
    type Unit,
} from "../../../../../core/unit/index.js";

const id = "specter/abyssal-experience";

export function abyssalAura(scale: number): Definition<object, Unit> {
    const child: Definition<object, Unit> = {
        id: `${id}/recipient`,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(damage.output, {
                    id: `@effect/${self.id}/damage`,
                    priority: 0,
                    accepts(state, { request }) {
                        const source = self.source?.get(state);

                        return (
                            request.nature !== "LOSS" &&
                            source?.lifecycle === "ACTIVE" &&
                            isPresent(source)
                        );
                    },
                    invoke: (state, _context, amount) => ({ state, value: amount * scale }),
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(damage.output, `@effect/${self.id}/damage`)),
    };

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const attach = (state: BattleState, target: Unit) =>
                hasClassification(target) &&
                target.definition.classification.type === "OPERATOR" &&
                target.definition.classification.side === "ALLY" &&
                hasGroupTag(target, "abyssal")
                    ? install(state, ref(target), child, {
                          source: self.ref.host,
                          scopes: [effectRef(self)],
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }).state
                    : state;
            battle = observers.setHook(battle, observers.entered, {
                id: `${id}/${self.id}`,
                priority: 0,
                invoke: (state, target) => ({ state: attach(state, target), value: undefined }),
            });

            for (const target of all(battle)) {
                battle = attach(battle, target);
            }

            return battle;
        },
        onDisable: (battle, self) =>
            observers.removeHook(battle, observers.entered, `${id}/${self.id}`),
    };
}
