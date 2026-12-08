import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { diff } from "../../../../../core/common/collection/diff.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    hasProfession,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";

type Host = Unit & Sided & Occupancy & Range;

type Recipient = Unit & Vitality;

interface State {
    readonly children: ReadonlyMap<Ref<Recipient>, Ref<Effect>>;
}

export function aura(id: string, child: Definition<object, Recipient>): Definition<State, Host> {
    function refresh(battle: BattleState, self: Effect<State, Host>) {
        const source = self.ref.host.get(battle);
        if (source?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const wanted = isPresent(source)
            ? all(battle)
                  .filter(living)
                  .filter(isPresent)
                  .filter(side(source.side.value))
                  .filter(hasProfession)
                  .filter(
                      (target) =>
                          target.definition.profession.base !== "TOKEN" &&
                          target.definition.profession.base !== "TRAP",
                  )
                  .filter(targeting.inLayers(["GROUND", "AIR"]))
                  .filter(targeting.inCategories(["DEFAULT"]))
                  .filter(allowsRestrictions(battle, source))
                  .filter(
                      targeting.inRange(
                          source.position,
                          fromTiles(source.range.tiles, source.occupancy.direction),
                      ),
                  )
                  .map(ref)
                  .toArray()
            : [];
        const parent = ref(self);
        const children = new Map(
            [...self.state.children].filter(([, effect]) => effect.get(battle) !== undefined),
        );
        if (children.size !== self.state.children.size) {
            battle = setState(battle, parent, { children: new Map(children) });
        }

        const { removed, added } = diff(children.keys(), wanted);

        for (const target of removed) {
            const current = parent.get(battle);
            if (current?.lifecycle !== "ACTIVE" || !current.enabled) {
                return battle;
            }

            const effect = current.state.children.get(target);
            if (effect === undefined) {
                continue;
            }

            const remaining = new Map(current.state.children);
            remaining.delete(target);
            battle = setState(battle, parent, { children: remaining });
            battle = remove(battle, effect);
        }

        for (const target of added) {
            const current = parent.get(battle);
            if (current?.lifecycle !== "ACTIVE" || !current.enabled) {
                return battle;
            }

            const receiver = target.get(battle);
            if (current.state.children.has(target) || receiver === undefined || !living(receiver)) {
                continue;
            }

            const attached = install(battle, target, child, {
                source: self.ref.host,
                scopes: [parent],
                enabled: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            });
            battle = attached.state;

            if (attached.value !== null) {
                const latest = parent.get(battle);
                if (latest?.lifecycle !== "ACTIVE" || !latest.enabled) {
                    return remove(battle, attached.value);
                }

                battle = setState(battle, parent, {
                    children: new Map(latest.state.children).set(target, attached.value),
                });
            }
        }

        return battle;
    }

    return {
        id,
        group: null,
        initialize: () => ({ children: new Map() }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { children: new Map() });

            for (const child of self.state.children.values()) {
                battle = remove(battle, child);
            }

            return battle;
        },
    };
}
