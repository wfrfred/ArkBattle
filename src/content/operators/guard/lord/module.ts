import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../core/hook.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { install, setState, type Definition } from "../../../../core/effect/index.js";
import { Tile, World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasClassification } from "../../../../core/unit/capability/classification/index.js";
import { hasOccupancy, type Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/capability.js";
import { hasVitality, isAlive } from "../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../core/unit/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";

export function artsDamage(scale: number) {
    if (scale === 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceFormula, {
        id: "lord/module-arts",
        priority: 0,
        invoke(battle, { request }, parameters) {
            const source = request.source?.get(battle);
            if (source === undefined || !hasOffense(source)) {
                return { state: battle, value: parameters };
            }

            const addition: damage.Request = {
                source: request.source,
                target: request.target,
                killer: request.source,
                attackType: "ADDITION",
                applyWay: "NONE",
                nature: "DAMAGE",
                hitRecovery: true,
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: resolveAttack(battle, source),
                        multiplier: scale,
                        addition: 0,
                    },
                    penetration: { fixed: 0, proportional: 0 },
                },
            };
            const calculated = damage.calculateDamage(battle, addition, {
                exclude: [[damage.sourceFormula, null]],
            });

            return {
                state: damage.applyDamage(addition, calculated, null).state,
                value: parameters,
            };
        },
    });
}

export interface RangeSpeed {
    readonly range: readonly TilePosition[];
    readonly count: number;
    readonly speed: number;
}

const moduleId = "lord/module-speed";

interface ModuleState {
    readonly accelerated: boolean;
}

function moduleTalent(
    parameters: RangeSpeed,
): Definition<ModuleState, units.Unit & actions.ActionCapability & Occupancy> {
    return {
        id: moduleId,
        group: null,
        initialize: () => ({ accelerated: false }),
        onTick(battle, self) {
            const host = self.ref.host.get(battle);
            if (host === undefined) {
                return battle;
            }

            const direction = host.occupancy.direction;
            const tiles =
                direction === null
                    ? []
                    : parameters.range.map((tile) =>
                          Vec2.add(World.toTile(host.position), Tile.rotate(tile, direction)),
                      );
            const accelerated =
                units
                    .all(battle)
                    .filter(
                        (unit) =>
                            unit.lifecycle === "ACTIVE" &&
                            isPresent(unit) &&
                            hasClassification(unit) &&
                            unit.definition.classification.side === "ENEMY" &&
                            (!hasVitality(unit) || isAlive(unit)) &&
                            tiles.some((tile) => Vec2.equal(tile, World.toTile(unit.position))),
                    )
                    .take(parameters.count)
                    .toArray().length === parameters.count;
            if (accelerated === self.state.accelerated) {
                return battle;
            }

            battle = setState(battle, ref(self), { accelerated });

            return units.update(
                battle,
                self.ref.host,
                accelerated
                    ? actions.setSpeedContribution({
                          id: moduleId,
                          group: null,
                          value: [modifier({ addition: parameters.speed })],
                      })
                    : actions.removeSpeedContribution(moduleId),
            );
        },
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { accelerated: false });

            return units.update(battle, self.ref.host, actions.removeSpeedContribution(moduleId));
        },
    };
}

export function rangeSpeed(parameters: RangeSpeed | null) {
    if (parameters === null) {
        return Hooks.empty();
    }

    const definition = moduleTalent(parameters);

    return Hooks.empty().set(units.entered, {
        id: moduleId,
        priority: 0,
        invoke(battle, unit) {
            if (!actions.hasAction(unit) || !hasOccupancy(unit)) {
                return { state: battle, value: undefined };
            }

            const host = ref(unit);

            return {
                state: install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
