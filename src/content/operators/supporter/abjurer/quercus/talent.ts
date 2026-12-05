import { Hooks } from "../../../../../core/hook.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { shelter } from "../../../../../core/effects/protection.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import {
    hasVitality,
    hpRatio,
    isAlive,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";

interface State {
    readonly children: ReadonlyMap<Ref<Unit & Vitality>, Ref<Effect>>;
    readonly nextTick: number;
}

export function aura(parameters: NonNullable<Parameters["shelter"]>): Definition<State, Unit> {
    const protection = shelter(parameters.ratio);
    const checkInterval = secondsToTicks(0.1);

    function refresh(battle: BattleState, self: Effect<State, Unit>): BattleState {
        const source = self.ref.host.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            !hasClassification(source) ||
            !hasOccupancy(source) ||
            !hasRange(source) ||
            source.occupancy.direction === null
        ) {
            return battle;
        }

        const inRange = targeting.inRange(
            source.position,
            fromTiles(source.range.tiles, source.occupancy.direction),
        );
        const allows = allowsRestrictions(battle, source);
        const wanted = new Set<Ref<Unit & Vitality>>(
            all(battle)
                .filter(hasClassification)
                .filter(
                    (target) =>
                        target.lifecycle === "ACTIVE" &&
                        isPresent(target) &&
                        target.definition.classification.side ===
                            source.definition.classification.side,
                )
                .filter(hasTargetable)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(hasLayer)
                .filter(allows)
                .filter(hasVitality)
                .filter((target) => isAlive(target) && hpRatio(target) >= parameters.threshold)
                .filter(inRange)
                .map(ref)
                .toArray(),
        );
        const children = new Map(self.state.children);
        const reference = ref(self);

        for (const [target, child] of children) {
            if (child.get(battle) === undefined) {
                children.delete(target);
            }
        }

        let dirty = children.size !== self.state.children.size;
        let nextTick = self.state.nextTick;

        const publish = (state: BattleState) => {
            if (!dirty && nextTick === state.tick + checkInterval) {
                return state;
            }

            dirty = false;
            nextTick = state.tick + checkInterval;

            return setState(state, reference, { children: new Map(children), nextTick });
        };
        for (const [target, child] of children) {
            if (wanted.has(target)) {
                continue;
            }

            children.delete(target);
            dirty = true;

            if (child.get(battle) !== undefined) {
                battle = publish(battle);
                battle = remove(battle, child);

                if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
            }
        }
        for (const target of wanted) {
            if (children.has(target)) {
                continue;
            }

            const unit = target.get(battle);
            if (unit?.lifecycle !== "ACTIVE" || !isAlive(unit)) {
                continue;
            }

            battle = publish(battle);
            const installed = install(battle, target, protection, {
                source: self.ref.host,
                scopes: [reference],
                enabled: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            });
            battle = installed.state;

            if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (installed.value === null) {
                continue;
            }

            children.set(target, installed.value);
            dirty = true;
        }

        return publish(battle);
    }

    return {
        id: "quercus/shelter-aura",
        group: null,
        initialize: (battle) => ({ children: new Map(), nextTick: battle.tick }),
        onEnable: refresh,
        onTick: (battle, self) =>
            battle.tick >= self.state.nextTick ? refresh(battle, self) : battle,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { children: new Map(), nextTick: battle.tick });

            for (const child of self.state.children.values()) {
                battle = remove(battle, child);
            }

            return battle;
        },
    };
}

export function hooks(parameters: Parameters) {
    const talent = parameters.shelter === null ? null : aura(parameters.shelter);

    return talent === null
        ? Hooks.empty()
        : Hooks.empty().set(entered, {
              id: "quercus/talent",
              priority: 0,
              invoke(battle, host) {
                  const source = ref(host);

                  return {
                      state: install(battle, source, talent, {
                          source,
                          scopes: [],
                          enabled: true,
                          resistable: false,
                          expiration: { type: "INFINITE" },
                      }).state,
                      value: undefined,
                  };
              },
          });
}
