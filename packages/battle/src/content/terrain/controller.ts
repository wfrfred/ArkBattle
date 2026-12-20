import type { Ref } from "../../core/common/ref.js";
import type { State as BattleState, Result } from "../../core/battle/index.js";
import type { Terrain } from "../../core/battlefield/map/terrain.js";
import { contains } from "../../core/battlefield/map/map.js";
import { World } from "../../core/geometry/coordinate.js";
import * as units from "../../core/unit/index.js";
import type { Unit } from "../../core/unit/index.js";
import { inCategories } from "../../core/battle/targeting/index.js";

import * as effects from "../../core/effect/index.js";
import type { Definition as EffectDefinition, Effect } from "../../core/effect/index.js";

import { hasLayer, resolveType } from "../../core/unit/capability/layer/capability.js";
import * as presence from "../../core/unit/capability/presence/index.js";
import { hasLocomotion } from "../../core/unit/capability/locomotion/index.js";
import { hasTargetable } from "../../core/unit/capability/targetable/capability.js";
import { living } from "../../core/unit/capability/vitality/index.js";
import { hasProfession, side } from "../../core/unit/capability/classification/index.js";
import { invisible } from "../../core/effects/visibility.js";
import * as terrain from "./definition.js";
import {
    createDeepseaEffect,
    createInfectionEffect,
    createMireEffect,
    createSpeedupContact,
} from "./effects.js";
import { tileContact, switchContact } from "./yin-yang.js";
import { grasslandContact } from "./grassland.js";

const enemySide = side("ENEMY");
const allySide = side("ALLY");

export interface Contact {
    readonly index: number;
    readonly effect: Ref<Effect> | null;
}

export interface TerrainControllerState {
    readonly indices: readonly number[] | null;
    readonly contacts: ReadonlyMap<Ref<Unit>, Contact>;
}

export type TerrainControllerEffect = Effect<TerrainControllerState, null>;

export type TerrainControllerDefinition = EffectDefinition<TerrainControllerState, null>;

function selectGroundUnit(unit: Unit): Unit | undefined {
    return !hasLayer(unit) || resolveType(unit) === "GROUND" ? unit : undefined;
}

function selectGroundEnemy(unit: Unit): Unit | undefined {
    return enemySide(unit) ? selectGroundUnit(unit) : undefined;
}

function selectGrasslandUnit(unit: Unit) {
    if (!hasTargetable(unit) || (!allySide(unit) && !enemySide(unit))) {
        return undefined;
    }

    const walking = hasLocomotion(unit)
        ? unit.locomotion.mode === "WALK"
        : selectGroundUnit(unit) !== undefined;

    return walking ? unit : undefined;
}

function selectSpeedupUnit(unit: Unit): Unit | undefined {
    if (!living(unit) || selectGroundUnit(unit) === undefined) {
        return undefined;
    }
    if (enemySide(unit)) {
        return unit;
    }

    return allySide(unit) && hasProfession(unit) && unit.definition.profession.base !== "TRAP"
        ? unit
        : undefined;
}

function scan<P extends object, H extends Unit>(
    battle: BattleState,
    self: TerrainControllerEffect,
    definition: Terrain<P>["definition"],
    select: (unit: Unit) => H | undefined,
) {
    const map = battle.battlefield.map;
    const indices =
        self.state.indices ??
        Array.from({ length: map.tiles.size }, (_, index) => index).filter(
            (index) => map.tiles.get(index, definition) !== undefined,
        );
    const selected = new Set(indices);
    if (self.state.indices === null) {
        battle = effects.setState(battle, effects.ref(self), { ...self.state, indices });
    }

    function locate(state: BattleState, reference: Ref<Unit>) {
        const current = reference.get(state);
        if (current?.lifecycle !== "ACTIVE" || !presence.isPresent(current)) {
            return undefined;
        }

        const unit = select(current);
        if (unit === undefined) {
            return undefined;
        }

        const position = World.toTile(unit.position);
        const index = position[1] * map.columns + position[0];
        if (!contains(map, position) || !selected.has(index)) {
            return undefined;
        }

        const tile = map.tiles.get(index, definition);

        return tile && { unit, index, params: tile.definition.terrain.params };
    }

    return { state: battle, value: { locate, candidates: units.all(battle).map(units.ref) } };
}

function setContact(
    battle: BattleState,
    controller: Ref<TerrainControllerEffect>,
    host: Ref<Unit>,
    contact: Contact | null,
): BattleState {
    const { state } = controller.get(battle)!;
    const contacts = new Map(state.contacts);
    if (contact === null) {
        contacts.delete(host);
    } else {
        contacts.set(host, contact);
    }

    return effects.setState(battle, controller, { ...state, contacts });
}

function forgetContact(
    battle: BattleState,
    controller: Ref<TerrainControllerEffect>,
    host: Ref<Unit>,
    effect: Ref<Effect>,
): BattleState {
    return controller.get(battle)?.state.contacts.get(host)?.effect === effect
        ? setContact(battle, controller, host, null)
        : battle;
}

function installContact<S extends object, T extends object>(
    battle: BattleState,
    controller: Ref<TerrainControllerEffect>,
    unit: Unit & T,
    index: number,
    child: EffectDefinition<S, Unit & T>,
    initial: Pick<effects.Initial, "scopes" | "expiration">,
): Result<Ref<Effect> | null> {
    const host = units.ref(unit);
    const definition: EffectDefinition<S, Unit & T> = {
        ...child,
        onInstall(state, self) {
            state = setContact(state, controller, host, { index, effect: effects.ref(self) });

            return child.onInstall?.(state, self) ?? state;
        },
        onEnd(state, self, reason) {
            state = child.onEnd?.(state, self, reason) ?? state;

            return reason === "CLEARED"
                ? forgetContact(state, controller, host, effects.ref(self))
                : state;
        },
    };
    const { state, value } = effects.install(battle, host, definition, {
        ...initial,
        source: null,
        resistable: false,
        durable: false,
        enabled: true,
    });

    return value === null
        ? { state: setContact(state, controller, host, { index, effect: null }), value }
        : { state, value };
}

function clearContacts(battle: BattleState, self: TerrainControllerEffect): BattleState {
    return effects.setState(battle, effects.ref(self), { ...self.state, contacts: new Map() });
}

function createInfectionController(indices: readonly number[] | null): TerrainControllerDefinition {
    return {
        id: "terrain/infection/controller",
        group: null,
        initialize: () => ({ indices, contacts: new Map() }),
        onTick(battle, self) {
            const controller = effects.ref(self);
            const scanned = scan(battle, self, terrain.infection, selectGroundUnit);
            battle = scanned.state;
            const { locate, candidates } = scanned.value;

            for (const host of self.state.contacts.keys()) {
                if (locate(battle, host) === undefined) {
                    battle = setContact(battle, controller, host, null);
                }
            }

            for (const host of candidates) {
                const current = controller.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    break;
                }

                const entry = locate(battle, host);
                if (entry === undefined) {
                    continue;
                }

                const { unit, index, params } = entry;
                const previous = current.state.contacts.get(host);
                if (previous?.index === index) {
                    continue;
                }
                if (previous !== undefined) {
                    battle = setContact(battle, controller, host, null);
                }

                const child = createInfectionEffect(params);
                const installed = installContact(battle, controller, unit, index, child, {
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + params.durationTicks },
                });
                battle = installed.state;

                if (controller.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (installed.value !== null && locate(battle, host)?.index !== index) {
                    battle = forgetContact(battle, controller, host, installed.value);
                }
            }

            return battle;
        },
        onDisable: clearContacts,
    };
}

function createContinuousController<P extends object, S extends object, T extends object>(
    id: string,
    indices: readonly number[] | null,
    definition: Terrain<P>["definition"],
    select: (unit: Unit) => (Unit & T) | undefined,
    createEffect: (params: P) => EffectDefinition<S, Unit & T>,
    continuity: "TILE" | "PARAMETERS",
): TerrainControllerDefinition {
    return {
        id,
        group: null,
        initialize: () => ({ indices, contacts: new Map() }),
        onTick(battle, self) {
            const controller = effects.ref(self);
            const scanned = scan(battle, self, definition, select);
            battle = scanned.state;
            const { locate, candidates } = scanned.value;

            for (const host of self.state.contacts.keys()) {
                const contact = controller.get(battle)?.state.contacts.get(host);
                if (contact !== undefined && locate(battle, host) === undefined) {
                    battle = setContact(battle, controller, host, null);

                    if (contact.effect !== null) {
                        battle = effects.remove(battle, contact.effect, "LEFT_TERRAIN");
                    }
                }
            }

            for (const host of candidates) {
                const current = controller.get(battle);
                if (current?.lifecycle !== "ACTIVE") {
                    break;
                }

                let entry = locate(battle, host);
                if (entry === undefined) {
                    continue;
                }

                const { index, params } = entry;
                const previous = current.state.contacts.get(host);
                if (previous?.effect) {
                    if (previous.index === index) {
                        continue;
                    }

                    const tile = battle.battlefield.map.tiles.get(previous.index, definition);
                    if (continuity === "PARAMETERS" && tile?.definition.terrain.params === params) {
                        battle = setContact(battle, controller, host, { ...previous, index });
                        continue;
                    }
                }

                if (previous !== undefined) {
                    battle = setContact(battle, controller, host, null);
                }
                if (previous?.effect) {
                    battle = effects.remove(battle, previous.effect, "TERRAIN_CHANGED");
                    entry = locate(battle, host);

                    if (entry?.index !== index || controller.get(battle)?.lifecycle !== "ACTIVE") {
                        continue;
                    }
                }

                const child = createEffect(params);
                const installed = installContact(battle, controller, entry.unit, index, child, {
                    scopes: [controller],
                    expiration: { type: "INFINITE" },
                });
                battle = installed.state;
                const effect = installed.value;
                if (effect === null) {
                    continue;
                }
                if (controller.get(battle)?.lifecycle !== "ACTIVE") {
                    return effects.remove(battle, effect, "TERRAIN_UNAVAILABLE");
                }
                if (locate(battle, host)?.index !== index) {
                    battle = forgetContact(battle, controller, host, effect);
                    battle = effects.remove(battle, effect, "LEFT_TERRAIN");
                }
            }

            return battle;
        },
        onDisable(battle, self) {
            battle = clearContacts(battle, self);

            for (const contact of self.state.contacts.values()) {
                if (contact.effect !== null) {
                    battle = effects.remove(battle, contact.effect, "TERRAIN_UNAVAILABLE");
                }
            }

            return battle;
        },
    };
}

const holeControllerId = "terrain/hole/controller";

function isHoleController(effect: Effect): effect is TerrainControllerEffect {
    return effect.definition.id === holeControllerId;
}

export function isFalling(battle: BattleState, host: Ref<Unit>): boolean {
    return effects
        .forHost(battle, null)
        .some((effect) => isHoleController(effect) && effect.state.contacts.has(host));
}

function createHoleController(indices: readonly number[] | null): TerrainControllerDefinition {
    return {
        id: holeControllerId,
        group: null,
        initialize: () => ({ indices, contacts: new Map() }),
        onTick(battle, self) {
            const controller = effects.ref(self);
            const scanned = scan(battle, self, terrain.hole, selectGroundEnemy);
            battle = scanned.state;
            const { locate, candidates } = scanned.value;

            for (const host of candidates) {
                if (controller.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const contact = locate(battle, host);
                if (contact !== undefined) {
                    battle = setContact(battle, controller, host, {
                        index: contact.index,
                        effect: null,
                    });
                    battle = units.remove(battle, host, { reason: "DEATH", killer: null });

                    if (controller.get(battle) === undefined) {
                        break;
                    }

                    battle = setContact(battle, controller, host, null);
                }
            }

            return battle;
        },
    };
}

export function createTerrainEffect(
    definition: Terrain["definition"],
    indices: readonly number[] | null,
): TerrainControllerDefinition {
    if (definition === terrain.infection) {
        return createInfectionController(indices);
    }
    if (definition === terrain.speedup) {
        return createContinuousController(
            "terrain/speedup/controller",
            indices,
            terrain.speedup,
            selectSpeedupUnit,
            createSpeedupContact,
            "PARAMETERS",
        );
    }
    if (definition === terrain.yinYang || definition === terrain.yinYangSwitch) {
        const ordinary = inCategories(["DEFAULT"]);
        const character = (unit: Unit) =>
            allySide(unit) && ordinary(unit) ? selectGroundUnit(unit) : undefined;
        const enemy = (unit: Unit) => (ordinary(unit) ? selectGroundEnemy(unit) : undefined);

        return definition === terrain.yinYang
            ? createContinuousController(
                  "terrain/yin-yang/controller",
                  indices,
                  terrain.yinYang,
                  character,
                  tileContact,
                  "TILE",
              )
            : createContinuousController(
                  "terrain/yin-yang-switch/controller",
                  indices,
                  terrain.yinYangSwitch,
                  enemy,
                  () => switchContact,
                  "TILE",
              );
    }
    if (definition === terrain.grassland) {
        return createContinuousController(
            "terrain/grassland/controller",
            indices,
            terrain.grassland,
            selectGrasslandUnit,
            () => grasslandContact,
            "PARAMETERS",
        );
    }
    if (definition === terrain.mire) {
        return createContinuousController(
            "terrain/mire/controller",
            indices,
            terrain.mire,
            selectGroundUnit,
            createMireEffect,
            "PARAMETERS",
        );
    }
    if (definition === terrain.deepsea) {
        return createContinuousController(
            "terrain/deepsea/controller",
            indices,
            terrain.deepsea,
            selectGroundEnemy,
            createDeepseaEffect,
            "PARAMETERS",
        );
    }
    if (definition === terrain.smog) {
        const inDefaultCategory = inCategories(["DEFAULT"]);

        return createContinuousController(
            "terrain/smog/controller",
            indices,
            terrain.smog,
            (unit) => (allySide(unit) && inDefaultCategory(unit) ? unit : undefined),
            () => invisible,
            "PARAMETERS",
        );
    }
    if (definition === terrain.hole) {
        return createHoleController(indices);
    }

    throw new TypeError("terrain has no runtime effect");
}
