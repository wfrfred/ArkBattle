import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { install, setState, type Definition } from "../../../../../core/effect/index.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { alliedGroup, groupAura } from "../../common/group-aura.js";

const talentId = "leto/student-speed";

function student(target: units.Unit): boolean {
    return target.lifecycle === "ACTIVE" && isPresent(target) && alliedGroup(target, "student");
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

export function studentAura(speed: number) {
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

    return groupAura(
        `${talentId}/aura`,
        child,
        (target): target is units.Unit & actions.ActionCapability =>
            student(target) && actions.hasAction(target),
    );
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
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { ...self.state, accelerated: false });

            return units.update(battle, self.ref.host, actions.removeSpeedContribution(moduleId));
        },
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
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
