import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { hasOccupancy, type Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { all, entered, ref, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";

const enemy = side("ENEMY");
const layers = targeting.inLayers(["GROUND", "AIR"]);
const mark = { id: "heavyshooter/focus-mark", group: null, initialize: () => ({}) };

export function focused(battle: BattleState, source: Ref<Unit> | null, target: Ref<Unit>) {
    return (
        source !== null &&
        effects
            .forHost(battle, target)
            .some(
                (effect) =>
                    effect.definition.id === mark.id &&
                    effect.lifecycle === "ACTIVE" &&
                    effect.source === source,
            )
    );
}

export function hooks(tiles: readonly TilePosition[], arcY: number | null) {
    const aura = contactAura(
        "heavyshooter/focus",
        mark,
        (battle, source: Unit & Occupancy) =>
            all(battle).filter(
                targeting.inRange(source.position, fromTiles(tiles, source.occupancy.direction)),
            ),
        (_battle, _source, target): target is Unit => enemy(target) && layers(target),
    );
    const hooks = Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, unit) {
            if (hasOccupancy(unit)) {
                battle = effects.install(battle, ref(unit), aura, {
                    source: ref(unit),
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });

    return arcY === null
        ? hooks
        : hooks.set(damage.sourceFormula, {
              id: "heavyshooter/arc-y",
              priority: 0,
              invoke(battle, { source, request }, parameters) {
                  const { attack } = parameters;

                  return {
                      state: battle,
                      value: focused(battle, source, request.target)
                          ? {
                                ...parameters,
                                attack: { ...attack, multiplier: attack.multiplier * arcY },
                            }
                          : parameters,
                  };
              },
          });
}

export function deal(battle: BattleState, request: damage.Request, arcY: number | null) {
    if (arcY === null) {
        return damage.deal(battle, request).state;
    }

    const output = damage.output(damage.formula(battle, request, request.source));

    return damage.apply(
        output,
        output.value?.basis.type === "PHYSICAL" &&
            focused(output.state, request.source, request.target)
            ? { exclude: [], forbidden: new Set(["MISS"]) }
            : null,
    ).state;
}
