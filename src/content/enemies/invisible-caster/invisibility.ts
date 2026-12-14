import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { install, removeMatching, type Definition } from "../../../core/effect/index.js";
import { invisible, type InvisibleDefinition } from "../../../core/effects/visibility.js";
import { Hooks } from "../../../core/hook.js";
import { secondsToTicks } from "../../../core/tick.js";
import {
    blockable,
    type Blockable,
    type Hook,
} from "../../../core/unit/capability/blocking/index.js";
import { hasTargetable } from "../../../core/unit/capability/targetable/capability.js";
import { entered, ref, type Unit } from "../../../core/unit/index.js";

const id = "invisible-caster/invisibility";

const cloak: InvisibleDefinition = {
    ...invisible,
    group: { id, type: "UNIQUE" },
};

function conceal(battle: BattleState, host: Ref<Unit>): BattleState {
    const self = host.get(battle);
    if (
        self?.lifecycle !== "ACTIVE" ||
        !blockable.hasBlockable(self) ||
        self.blockable.relation !== null ||
        !hasTargetable(self)
    ) {
        return battle;
    }

    return install(battle, ref(self), cloak, {
        source: host,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: true,
        expiration: { type: "INFINITE" },
    }).state;
}

const recovery: Definition<object, Unit & Blockable> = {
    id: "invisible-caster/recovery",
    group: null,
    initialize: () => ({}),
    onEnd: (battle, self, reason) =>
        reason === "EXPIRED" ? conceal(battle, self.ref.host) : battle,
};

const onBlockChange: Hook<Unit & Blockable> = {
    id,
    priority: 0,
    invoke(battle, { host }) {
        battle = removeMatching(
            battle,
            host,
            (effect) => effect.definition === cloak || effect.definition === recovery,
            "BLOCK_CHANGED",
        );

        const self = host.get(battle);
        if (self?.lifecycle !== "ACTIVE" || self.blockable.relation !== null) {
            return { state: battle, value: undefined };
        }

        const { state } = install(battle, host, recovery, {
            source: host,
            scopes: [],
            enabled: true,
            resistable: false,
            durable: true,
            expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(3) },
        });

        return { state, value: undefined };
    },
};

export const invisibility = Hooks.empty()
    .set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({ state: conceal(battle, ref(self)), value: undefined }),
    })
    .set(blockable.acquired, onBlockChange)
    .set(blockable.released, onBlockChange);
