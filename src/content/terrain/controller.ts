import type { Ref } from "../../core/common/ref.js";
import type { Lifetime } from "../../core/lifetime/index.js";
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
import { side } from "../../core/unit/capability/classification/index.js";
import { hasTargetable } from "../../core/unit/capability/targetable/capability.js";
import { invisible } from "../../core/effects/visibility.js";
import * as terrain from "./definition.js";
import { createDeepseaEffect, createInfectionEffect, createMireEffect } from "./effects.js";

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

interface Behaviour<P extends object> {
    readonly id: string;
    readonly retainOnLeave: boolean;
    readonly accepts: (unit: Unit) => boolean;
    readonly enter: (
        battle: BattleState,
        unit: Unit,
        params: P,
        scopes: readonly Ref<Lifetime>[],
        track: <S extends object, H extends Unit>(
            child: EffectDefinition<S, H>,
        ) => EffectDefinition<S, H>,
    ) => Result<Ref<Effect> | null>;
}

function onGround(unit: Unit): boolean {
    return !hasLayer(unit) || resolveType(unit) === "GROUND";
}

function create<P extends object>(
    definition: Terrain<P>["definition"],
    indices: readonly number[] | null,
    behaviour: Behaviour<P>,
): TerrainControllerDefinition {
    return {
        id: behaviour.id,
        group: null,
        initialize: () => ({ indices, contacts: new Map() }),
        onTick(battle, self) {
            const reference = effects.ref(self);
            const map = battle.battlefield.map;
            const selected =
                self.state.indices ??
                Array.from({ length: map.tiles.size }, (_, index) => index).filter(
                    (index) => map.tiles.get(index, definition) !== undefined,
                );
            const selectedSet = new Set(selected);
            const candidates = units.all(battle);
            if (self.state.indices === null) {
                battle = effects.setState(battle, reference, { ...self.state, indices: selected });
            }

            function setContact(
                state: BattleState,
                unitRef: Ref<Unit>,
                contact: Contact | null,
            ): BattleState {
                const current = reference.get(state);
                if (current === undefined) {
                    return state;
                }

                const contacts = new Map(current.state.contacts);

                if (contact === null) {
                    contacts.delete(unitRef);
                } else {
                    contacts.set(unitRef, contact);
                }

                return effects.setState(state, reference, { ...current.state, contacts });
            }

            function indexOf(unit: Unit): number | undefined {
                if (
                    unit.lifecycle !== "ACTIVE" ||
                    !presence.isPresent(unit) ||
                    !behaviour.accepts(unit)
                ) {
                    return undefined;
                }

                const position = World.toTile(unit.position);
                const index = position[1] * map.columns + position[0];

                return contains(map, position) &&
                    selectedSet.has(index) &&
                    map.tiles.get(index, definition) !== undefined
                    ? index
                    : undefined;
            }

            for (const unitRef of self.state.contacts.keys()) {
                const contact = reference.get(battle)?.state.contacts.get(unitRef);
                const current = unitRef.get(battle);
                if (
                    contact !== undefined &&
                    (current === undefined || indexOf(current) === undefined)
                ) {
                    battle = setContact(battle, unitRef, null);

                    if (!behaviour.retainOnLeave && contact.effect !== null) {
                        battle = effects.remove(battle, contact.effect, "LEFT_TERRAIN");
                    }
                }
            }

            for (const candidate of candidates) {
                if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const candidateRef = units.ref(candidate);
                const unit = candidateRef.get(battle);
                const index = unit === undefined ? undefined : indexOf(unit);
                if (unit === undefined || index === undefined) {
                    continue;
                }

                const previous = reference.get(battle)?.state.contacts.get(candidateRef);
                const tile = map.tiles.get(index, definition)!;

                if (previous !== undefined) {
                    if (
                        previous.index === index &&
                        (previous.effect !== null || behaviour.retainOnLeave)
                    ) {
                        continue;
                    }

                    const previousTile = map.tiles.get(previous.index, definition);
                    if (
                        !behaviour.retainOnLeave &&
                        previous.effect !== null &&
                        previousTile?.definition.terrain.params === tile.definition.terrain.params
                    ) {
                        battle = setContact(battle, candidateRef, { ...previous, index });
                        continue;
                    }

                    battle = setContact(battle, candidateRef, null);

                    if (!behaviour.retainOnLeave && previous.effect !== null) {
                        battle = effects.remove(battle, previous.effect, "TERRAIN_CHANGED");
                    }
                }

                const latest = candidateRef.get(battle);
                if (
                    latest === undefined ||
                    indexOf(latest) !== index ||
                    reference.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    continue;
                }

                function forget(state: BattleState, effect: Ref<Effect>): BattleState {
                    return reference.get(state)?.state.contacts.get(candidateRef)?.effect === effect
                        ? setContact(state, candidateRef, null)
                        : state;
                }

                const track = <S extends object, H extends Unit>(
                    child: EffectDefinition<S, H>,
                ): EffectDefinition<S, H> => ({
                    ...child,
                    onInstall(state, self) {
                        state = setContact(state, candidateRef, {
                            index,
                            effect: effects.ref(self),
                        });

                        return child.onInstall?.(state, self) ?? state;
                    },
                    onEnd(state, self, reason) {
                        state = child.onEnd?.(state, self, reason) ?? state;

                        return reason === "CLEARED" ? forget(state, effects.ref(self)) : state;
                    },
                });

                const installed = behaviour.enter(
                    battle,
                    latest,
                    tile.definition.terrain.params,
                    behaviour.retainOnLeave ? [] : [reference],
                    track,
                );
                battle = installed.state;
                const effect = installed.value;

                if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                    return !behaviour.retainOnLeave && effect !== null
                        ? effects.remove(battle, effect, "TERRAIN_UNAVAILABLE")
                        : battle;
                }

                const current = candidateRef.get(battle);
                if (current !== undefined && indexOf(current) === index) {
                    if (
                        effect === null &&
                        !reference.get(battle)?.state.contacts.has(candidateRef)
                    ) {
                        battle = setContact(battle, candidateRef, { index, effect });
                    }
                } else if (effect !== null) {
                    battle = forget(battle, effect);

                    if (!behaviour.retainOnLeave) {
                        battle = effects.remove(battle, effect, "LEFT_TERRAIN");
                    }
                }
            }

            return battle;
        },
        onDisable(battle, self) {
            const owned = [...self.state.contacts.values()];
            battle = effects.setState(battle, effects.ref(self), {
                ...self.state,
                contacts: new Map(),
            });

            if (!behaviour.retainOnLeave) {
                for (const contact of owned) {
                    if (contact.effect !== null) {
                        battle = effects.remove(battle, contact.effect, "TERRAIN_UNAVAILABLE");
                    }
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
        return create(terrain.infection, indices, {
            id: "terrain/infection/controller",
            retainOnLeave: true,
            accepts: onGround,
            enter: (battle, unit, params, _scopes, track) =>
                effects.install(battle, units.ref(unit), track(createInfectionEffect(params)), {
                    source: null,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "DEADLINE", tick: battle.tick + params.durationTicks },
                    enabled: true,
                }),
        });
    }
    if (definition === terrain.mire) {
        return create(terrain.mire, indices, {
            id: "terrain/mire/controller",
            retainOnLeave: false,
            accepts: onGround,
            enter: (battle, unit, params, scopes, track) =>
                effects.install(battle, units.ref(unit), track(createMireEffect(params)), {
                    source: null,
                    scopes,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
        });
    }
    if (definition === terrain.deepsea) {
        return create(terrain.deepsea, indices, {
            id: "terrain/deepsea/controller",
            retainOnLeave: false,
            accepts: (unit) => onGround(unit) && enemySide(unit),
            enter: (battle, unit, params, scopes, track) =>
                effects.install(battle, units.ref(unit), track(createDeepseaEffect(params)), {
                    source: null,
                    scopes,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
        });
    }
    if (definition === terrain.smog) {
        const inDefaultCategory = inCategories(["DEFAULT"]);

        return create(terrain.smog, indices, {
            id: "terrain/smog/controller",
            retainOnLeave: false,
            accepts: (unit) => allySide(unit) && inDefaultCategory(unit),
            enter: (battle, unit, _params, scopes, track) =>
                hasTargetable(unit)
                    ? effects.install(battle, units.ref(unit), track(invisible), {
                          source: null,
                          scopes,
                          resistable: false,
                          durable: false,
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      })
                    : { state: battle, value: null },
        });
    }
    if (definition === terrain.hole) {
        return create(terrain.hole, indices, {
            id: "terrain/hole/controller",
            retainOnLeave: false,
            accepts: (unit) => onGround(unit) && enemySide(unit),
            enter: (battle, unit) => ({
                state: units.remove(battle, units.ref(unit), { reason: "DEATH", killer: null }),
                value: null,
            }),
        });
    }

    throw new TypeError("terrain has no runtime effect");
}
