import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import type { Modifier } from "../../../../../core/common/modifier.js";
import { Tile, World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import {
    install,
    ref as effectRef,
    forHost,
    remove,
    type Effect,
    type Definition,
} from "../../../../../core/effect/index.js";
import {
    hasClassification,
    matchesProfession,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasDirection, hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasTargetable,
    allowsRestrictions,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, update, type Unit } from "../../../../../core/unit/index.js";

export function protectionAura(
    id: string,
    tiles: readonly TilePosition[],
    modifier: Modifier,
    operatorsOnly: boolean,
    guardOrVanguard: boolean,
): Definition<object, Unit> {
    function eligible(
        battle: BattleState,
        source: Unit,
        target: Unit & vitality.Vitality,
    ): boolean {
        if (
            source.lifecycle !== "ACTIVE" ||
            !isPresent(source) ||
            target.lifecycle !== "ACTIVE" ||
            !isPresent(target) ||
            !vitality.isAlive(target) ||
            source.ref === target.ref ||
            !hasClassification(target) ||
            target.definition.classification.side !== "ALLY" ||
            (operatorsOnly && target.definition.classification.type !== "OPERATOR") ||
            (guardOrVanguard && !matchesProfession(target, ["GUARD", "VANGUARD"], true)) ||
            !hasTargetable(target) ||
            target.targetable.category !== "DEFAULT" ||
            !allowsRestrictions(battle, source)(target) ||
            !hasDirection(source)
        ) {
            return false;
        }

        const [x, y] = source.occupancy.tile;
        const [tx, ty] = hasOccupancy(target)
            ? target.occupancy.tile
            : World.toTile(target.position);

        return tiles.some((tile) => {
            const [dx, dy] = Tile.rotate(tile, source.occupancy.direction);

            return x + dx === tx && y + dy === ty;
        });
    }

    const child: Definition<object, Unit & vitality.Vitality> = {
        id: `${id}/recipient`,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value(state, target) {
                        const source = self.source?.get(state);

                        return source !== undefined && eligible(state, source, target)
                            ? [modifier]
                            : [];
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };

    function refresh(
        battle: BattleState,
        self: Effect<object, Unit>,
        candidate: Unit,
    ): BattleState {
        const host = self.ref.host;
        const source = host.get(battle);
        const target = ref(candidate).get(battle);
        if (
            source === undefined ||
            target === undefined ||
            !vitality.hasVitality(target) ||
            effectRef(self).get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        const existing = forHost(battle, ref(target)).find(
            (effect) =>
                effect.definition === child &&
                effect.source === host &&
                effect.lifecycle !== "ENDING",
        );
        if (eligible(battle, source, target)) {
            return existing === undefined
                ? install(battle, ref(target), child, {
                      source: host,
                      scopes: [effectRef(self)],
                      enabled: true,
                      expiration: { type: "INFINITE" },
                  }).state
                : battle;
        }

        return existing === undefined ? battle : remove(battle, effectRef(existing));
    }

    function refreshAll(battle: BattleState, self: Effect<object, Unit>): BattleState {
        for (const target of all(battle)) {
            battle = refresh(battle, self, target);
        }

        return battle;
    }

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            battle = observers.setHook(battle, observers.entered, {
                id: `${id}/${self.id}`,
                priority: 0,
                invoke: (state, target) => ({
                    state: refresh(state, self, target),
                    value: undefined,
                }),
            });

            return refreshAll(battle, self);
        },
        onTick: refreshAll,
        onDisable(battle, self) {
            battle = observers.removeHook(battle, observers.entered, `${id}/${self.id}`);

            for (const target of all(battle)) {
                for (const effect of forHost(battle, ref(target)).filter(
                    (effect) => effect.definition === child && effect.source === self.ref.host,
                )) {
                    battle = remove(battle, effectRef(effect));
                }
            }

            return battle;
        },
    };
}
