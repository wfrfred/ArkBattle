import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { forHost, install, removeMatching, type Definition } from "../../../core/effect/index.js";
import { invisible, type InvisibleDefinition } from "../../../core/effects/visibility.js";
import { Hooks } from "../../../core/hook.js";
import {
    blockable,
    type Blockable,
    type Hook,
} from "../../../core/unit/capability/blocking/index.js";
import { hasTargetable } from "../../../core/unit/capability/targetable/capability.js";
import { entered, ref, type Unit } from "../../../core/unit/index.js";

const id = "enemy/invisibility";

const standardCloak: InvisibleDefinition = {
    ...invisible,
    group: { id, type: "UNIQUE" },
};

export function createInvisibility(
    restoreTicks: number,
    cloak: InvisibleDefinition = standardCloak,
) {
    function conceal(battle: BattleState, host: Ref<Unit>): BattleState {
        const self = host.get(battle);
        if (
            self?.lifecycle !== "ACTIVE" ||
            !blockable.hasBlockable(self) ||
            self.blockable.relation !== null ||
            !hasTargetable(self) ||
            forHost(battle, host).some(
                (effect) =>
                    effect.lifecycle !== "ENDING" &&
                    (effect.definition === recovery || effect.definition === cloak),
            )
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
        id: "enemy/invisibility-recovery",
        group: { id: "enemy/invisibility-recovery", type: "UNIQUE" },
        initialize: () => ({}),
        onEnd: (battle, self, reason) =>
            reason === "EXPIRED" ? conceal(battle, self.ref.host) : battle,
    };

    function reveal(battle: BattleState, host: Ref<Unit>): BattleState {
        battle = removeMatching(
            battle,
            host,
            (effect) => effect.definition === cloak || effect.definition === recovery,
            "REVEALED",
        );

        const self = host.get(battle);
        if (
            self?.lifecycle !== "ACTIVE" ||
            !blockable.hasBlockable(self) ||
            self.blockable.relation !== null
        ) {
            return battle;
        }
        if (restoreTicks === 0) {
            return conceal(battle, host);
        }

        return install(battle, ref(self), recovery, {
            source: host,
            scopes: [],
            enabled: true,
            resistable: false,
            durable: true,
            expiration: { type: "DEADLINE", tick: battle.tick + restoreTicks },
        }).state;
    }

    const onBlockChange: Hook<Unit & Blockable> = {
        id,
        priority: 0,
        invoke: (battle, { host }) => ({ state: reveal(battle, host), value: undefined }),
    };

    const hooks = Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke: (battle, self) => ({ state: conceal(battle, ref(self)), value: undefined }),
        })
        .set(blockable.acquired, onBlockChange)
        .set(blockable.released, onBlockChange);

    return { hooks, reveal };
}
