import { updateTile } from "../../../../core/battle/battlefield.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import type { State as TileState } from "../../../../core/battlefield/map/tile.js";
import { at } from "../../../../core/battlefield/occupancy.js";
import { install, type Definition as EffectDefinition } from "../../../../core/effect/index.js";
import { groundBoundImmunity, teleportImmunity } from "../../../../core/effects/abnormal/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import { allyUntargetable } from "../../../../core/effects/visibility.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { entered, ref, remove, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry, circle } from "../../common/aura.js";
import { innateImmunities } from "../../common/hook.js";
import { kinematicShiftable, standardLocomotion } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import type { Parameters } from "./parameters.js";

export type SimulatedTreasure = Enemy & Route & Presence & Shiftable;

export type Definition = SimulatedTreasure["definition"];

type Placement = Pick<TileState, "placement" | "siteCondition">;

function reserve(position: TilePosition): EffectDefinition<Placement, Unit> {
    return {
        id: "simulated-treasure/tile",
        group: null,
        initialize(battle) {
            const { placement, siteCondition } = get(battle.battlefield.map, position)!.state;

            return { placement, siteCondition };
        },
        onInstall(battle) {
            const state = get(battle.battlefield.map, position)!.state;
            battle = updateTile(battle, position, {
                ...state,
                placement: "NONE",
                siteCondition: null,
            });
            const occupant = at(battle.battlefield, position)?.occupant;

            return occupant ? remove(battle, occupant, { reason: "SCRIPT" }) : battle;
        },
        onEnd(battle, self) {
            const { state } = get(battle.battlefield.map, position)!;

            return updateTile(battle, position, { ...state, ...self.state });
        },
    };
}

const contact: EffectDefinition<object, Unit> = {
    id: "simulated-treasure/contact",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        return remove(battle, self.source!, { reason: "SCRIPT" });
    },
};

const aura = auraOnEntry(
    contactAura(
        "simulated-treasure/aura",
        contact,
        circle(0.5),
        (battle, source, target): target is Unit =>
            targeting.damage(source, () => true)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND"])(target),
    ),
);

export function create(parameters: Parameters): Definition {
    const hooks = innateImmunities(parameters.immunities).set(entered, {
        id: "simulated-treasure/entry",
        priority: 0,
        invoke(battle, self) {
            if (!hasTargetable(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const initial = {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            } as const;

            for (const immunity of [groundBoundImmunity, teleportImmunity]) {
                battle = install(battle, host, immunity, initial).state;
            }

            const passive = { ...initial, durable: false };

            for (const effect of [healFree, allyUntargetable]) {
                battle = install(battle, host, effect, passive).state;
            }

            const tile = reserve(World.toTile(self.position));
            battle = install(battle, host, tile, passive).state;

            return { state: battle, value: undefined };
        },
    });

    return {
        ...baseUnit(parameters),
        side: { value: "ALLY" },
        hooks: hooks.merge(aura),
        layer: { type: "GROUND" },
        locomotion: { ...standardLocomotion(0), speed: { default: 0, min: 0, max: 0 } },
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
    };
}
