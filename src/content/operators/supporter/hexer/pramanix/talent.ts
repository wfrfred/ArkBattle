import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { fragile } from "../../../../../core/effects/protection.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import {
    hpRatio,
    living,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { entered, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { enemyAura } from "./aura.js";

type Target = Unit & Vitality;

interface State {
    readonly child: Ref<Effect<object, Target>> | null;
}

function controller(talent: NonNullable<Parameters["talent"]>): Definition<State, Target> {
    const protection = fragile("GENERAL", talent.ratio);

    function refresh(battle: BattleState, self: Effect<State, Target>): BattleState {
        const host = self.ref.host.get(battle);
        if (host?.lifecycle !== "ACTIVE" || !self.enabled) {
            return battle;
        }

        const reference = ref(self);
        const child = self.state.child;
        if (hpRatio(host) >= talent.threshold) {
            if (child === null) {
                return battle;
            }

            battle = setState(battle, reference, { child: null });

            return remove(battle, child);
        }
        if (child?.get(battle) !== undefined) {
            return battle;
        }

        const result = install(battle, self.ref.host, protection, {
            source: self.source,
            scopes: [reference],
            expiration: { type: "INFINITE" },
            resistable: false,
            durable: false,
            enabled: true,
        });
        battle = result.state;
        const current = reference.get(battle);

        if (current?.lifecycle === "ACTIVE" && current.enabled && current.state === self.state) {
            return setState(battle, reference, { child: result.value });
        }

        return result.value === null ? battle : remove(battle, result.value);
    }

    return {
        id: "pramanix/fragile-controller",
        group: { id: "pramanix/fragile-controller", priority: 0, type: "DEFAULT" },
        initialize: () => ({ child: null }),
        onTick: refresh,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { child: null });

            return self.state.child === null ? battle : remove(battle, self.state.child);
        },
    };
}

export function talentHooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const field = enemyAura("pramanix/fragile-field", controller(talent), living);

    return Hooks.empty().set(entered, {
        id: "pramanix/talent",
        priority: 0,
        invoke(battle, unit) {
            if (!hasSide(unit) || !hasOccupancy(unit) || !hasRange(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);

            return {
                state: install(battle, host, field, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    resistable: false,
                    durable: false,
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
