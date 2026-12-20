import type { State as BattleState } from "../../core/battle/index.js";
import * as targeting from "../../core/battle/targeting/index.js";
import { get } from "../../core/battlefield/map/map.js";
import { at } from "../../core/battlefield/occupancy.js";
import { create as modifier } from "../../core/common/modifier.js";
import type { Ref } from "../../core/common/ref.js";
import * as effects from "../../core/effect/index.js";
import { Tile } from "../../core/geometry/coordinate.js";
import { Hooks } from "../../core/hook.js";
import { side } from "../../core/unit/capability/classification/index.js";
import { hasOccupancy, type Occupancy } from "../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../core/unit/capability/presence/index.js";
import {
    allowsRestrictions,
    type Targetable,
} from "../../core/unit/capability/targetable/capability.js";
import {
    living,
    removeContribution,
    setContribution,
    type Vitality,
} from "../../core/unit/capability/vitality/index.js";
import {
    add,
    all,
    entered,
    initialize,
    ref,
    remove,
    update,
    type Unit,
} from "../../core/unit/index.js";
import { contactAura } from "../common/aura.js";
import { targetable, vitality } from "../common/capabilities.js";
import { woodenWall } from "../terrain/definition.js";
import type { Device } from "./device.js";
import type { Parameters } from "./parameters.js";

type Tree = Device & Vitality & Targetable & Occupancy;

export type Definition = Tree["definition"];

export const treeId = "trap_015_tree";

const stump: Definition = {
    id: "trap_017_wooden_broke",
    side: { value: "ALLY" },
    profession: { base: "TRAP", sub: null, extra: [] },
    tags: { groups: [], filters: [] },
    targetable: targetable("DEVICE", "CREATION_ORDER", 0),
    vitality: vitality({ maxHp: 100, defense: 0, resistance: 0, recoverySpeed: 0 }),
    occupancy: { slot: "OCCUPANT" },
    hooks: Hooks.empty(),
};

export function create(
    { maxHp, recoverySpeed, taunt, groupTags }: Parameters,
    defense: number,
): Definition {
    const protection: effects.Definition<object, Unit & Vitality> = {
        id: "tree/defense",
        group: { id: "tree/defense", type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ addition: defense })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    };
    const aura = contactAura(
        "tree/aura",
        protection,
        (battle, source) =>
            all(battle).filter(
                targeting.inRange(source.position, [
                    { type: "BOX", offset: [0, 0], halfExtents: [1.5, 0.5] },
                    { type: "BOX", offset: [0, 0], halfExtents: [0.5, 1.5] },
                ]),
            ),
        (battle, source, target): target is Unit & Vitality =>
            side("ALLY")(target) &&
            living(target) &&
            isPresent(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );

    return {
        id: treeId,
        side: { value: "ALLY" },
        profession: { base: "TRAP", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: targetable("DEVICE", "CREATION_ORDER", taunt),
        vitality: vitality({ maxHp, defense: 0, resistance: 0, recoverySpeed }),
        occupancy: { slot: "OCCUPANT" },
        hooks: Hooks.empty().set(entered, {
            id: aura.id,
            priority: 0,
            invoke(battle, self) {
                const host = ref(self);
                const { state } = effects.install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                });

                return { state, value: undefined };
            },
        }),
    };
}

function canFell(battle: BattleState, unit: Unit): unit is Unit & Occupancy {
    return (
        unit.definition.id === treeId &&
        living(unit) &&
        hasOccupancy(unit) &&
        get(battle.battlefield.map, unit.occupancy.tile, woodenWall) !== undefined
    );
}

export function trees(battle: BattleState): readonly Ref<Unit>[] {
    return all(battle)
        .filter((unit) => canFell(battle, unit))
        .map(ref)
        .toArray();
}

export function fell(battle: BattleState, tree: Ref<Unit>, source: Ref<Unit>): BattleState {
    const unit = tree.get(battle);
    if (!unit || !canFell(battle, unit)) {
        return battle;
    }

    const { tile } = unit.occupancy;
    battle = remove(battle, tree, { reason: "DEATH", killer: source });

    if (at(battle.battlefield, tile)?.occupant != null) {
        return battle;
    }

    const spawned = initialize(battle, {
        definition: stump,
        hooks: Hooks.empty(),
        position: Tile.center(tile),
        initial: { occupancy: { tile, direction: null } },
    });

    return add(spawned.state, spawned.value);
}
