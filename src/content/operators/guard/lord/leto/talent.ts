import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as battleUnits from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { forHost, install, setState, type Definition } from "../../../../../core/effect/index.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasClassification,
    hasGroupTag,
    type Classification,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Leto } from "./unit.js";

const talentId = "leto/student-speed";

function student(target: units.Unit): target is units.Unit & Classification {
    return (
        target.lifecycle === "ACTIVE" &&
        isPresent(target) &&
        hasClassification(target) &&
        target.definition.classification.type === "OPERATOR" &&
        target.definition.classification.side === "ALLY" &&
        hasGroupTag(target, "student")
    );
}

export function triggerStudents(battle: BattleState) {
    for (const reference of units
        .all(battle)
        .filter(student)
        .filter(skills.hasSkill)
        .map(ref)
        .toArray()) {
        const current = reference.get(battle);
        if (current !== undefined && student(current)) {
            battle = skills.activate(battle, ref(current.skill), null).state;
        }
    }

    return battle;
}

export function studentAura(speed: number): Definition<object, Leto> {
    const child: Definition<object, units.Unit & actions.ActionCapability> = {
        id: talentId,
        group: { id: talentId, type: "DEFAULT", priority: speed },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                actions.setSpeedContribution({
                    id: `${talentId}/${self.id}`,
                    group: null,
                    value: [modifier({ addition: speed })],
                }),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`${talentId}/${self.id}`),
            ),
    };

    return {
        id: `${talentId}/aura`,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const apply = (state: BattleState, candidate: units.Unit) => {
                const current = ref(candidate).get(state);
                if (
                    current === undefined ||
                    !student(current) ||
                    !actions.hasAction(current) ||
                    ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                    forHost(state, ref(current)).some(
                        (effect) => effect.definition === child && effect.source === self.ref.host,
                    )
                ) {
                    return state;
                }

                return install(state, ref(current), child, {
                    source: self.ref.host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            };

            battle = battleUnits.setHook(battle, battleUnits.entered, {
                id: `${talentId}/${self.id}`,
                priority: 0,
                invoke: (state, target) => ({ state: apply(state, target), value: undefined }),
            });

            for (const candidate of units.all(battle)) {
                battle = apply(battle, candidate);
            }

            return battle;
        },
        onDisable: (battle, self) =>
            battleUnits.removeHook(battle, battleUnits.entered, `${talentId}/${self.id}`),
    };
}

const moduleId = "leto/module-speed";
const interval = secondsToTicks(0.1);

interface ModuleState {
    readonly next: number;
    readonly accelerated: boolean;
}

function moduleTalent(
    parameters: NonNullable<Parameters["module"]>,
): Definition<ModuleState, units.Unit & actions.ActionCapability & Occupancy> {
    return {
        id: moduleId,
        group: null,
        initialize: (battle) => ({ next: battle.tick, accelerated: false }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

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
            battle = setState(battle, ref(self), { next: battle.tick + interval, accelerated });

            if (accelerated === self.state.accelerated) {
                return battle;
            }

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
        onDisable: (battle, self) =>
            units.update(battle, self.ref.host, actions.removeSpeedContribution(moduleId)),
    };
}

export function createHooks(parameters: Parameters) {
    if (parameters.module === null) {
        return Hooks.empty();
    }

    const definition = moduleTalent(parameters.module);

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
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
