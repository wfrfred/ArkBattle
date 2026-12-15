import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { includesMode } from "../../../../../core/battlefield/map/navigation.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { isInvincible } from "../../../../../core/effects/protection/index.js";
import {
    invisibleRestriction,
    camouflageRestriction,
} from "../../../../../core/effects/visibility.js";
import { World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    side,
    type Sided,
    hasSide,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    burstStarting,
    hasElemental,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    removeHook,
    setHook,
    tick,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura, entryAura } from "../../../../common/aura.js";
import { hole } from "../../../../terrain/definition.js";
import type { Parameters } from "./parameters.js";

type Field = NonNullable<Parameters["field"]>;

type Source = Unit & Offense & Sided;

interface Cell {
    readonly tile: TilePosition;
    readonly expires: number;
}

interface Leases {
    readonly cells: readonly Cell[];
}

type Owner = Ref<effects.Effect<Leases, Source>>;

function refresh(battle: BattleState, owner: Owner, target: Ref<Unit>, field: Field) {
    const current = owner.get(battle);
    const enemy = target.get(battle);
    if (current?.lifecycle !== "ACTIVE" || !enemy || !isPresent(enemy)) {
        return battle;
    }

    const tile = World.toTile(enemy.position);
    const cell = get(battle.battlefield.map, tile);
    if (
        !cell ||
        cell.definition.terrain.definition === hole ||
        cell.state.elevation !== "LOWLAND" ||
        !includesMode(cell.state.passability, "WALK")
    ) {
        return battle;
    }

    const others = current.state.cells.filter(
        (c) => c.expires > battle.tick && !Vec2.equal(c.tile, tile),
    );
    if (others.length >= field.limit) {
        return battle;
    }

    return effects.setState(battle, owner, {
        cells: [...others, { tile, expires: battle.tick + field.durationTicks }],
    });
}

function createDetector(field: Field, owner: Owner) {
    const trail: effects.Definition<
        { readonly tile: TilePosition | null; readonly nextTick: number },
        Unit
    > = {
        id: "talulah/trail",
        group: { id: "talulah/trail", type: "EXTEND", partition: (_battle, source) => source },
        initialize: (battle) => ({ tile: null, nextTick: battle.tick + field.intervalTicks }),
        onEnable(battle, self) {
            const trailRef = ref(self);

            // Update the occupied tile before the field samples contact and resolves this tick's pulse.
            return update(
                battle,
                self.ref.host,
                setHook(tick, {
                    id: `@effect/${self.id}/trail`,
                    priority: 0,
                    invoke(state) {
                        const current = trailRef.get(state)!;
                        const host = current.ref.host;
                        const enemy = host.get(state)!;
                        const tile = isPresent(enemy) ? World.toTile(enemy.position) : null;
                        const due = state.tick >= current.state.nextTick;
                        const previous = current.state.tile;
                        if (
                            !due &&
                            (tile === previous || (tile && previous && Vec2.equal(tile, previous)))
                        ) {
                            return { state, value: undefined };
                        }

                        state = effects.setState(state, trailRef, {
                            tile,
                            nextTick: due
                                ? state.tick + field.intervalTicks
                                : current.state.nextTick,
                        });

                        return { state: refresh(state, owner, host, field), value: undefined };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(tick, `@effect/${self.id}/trail`)),
    };

    return entryAura<object, Elemental>(
        "talulah/fire-aura",
        {
            id: "talulah/fire-detector",
            group: null,
            initialize: () => ({}),
            onEnable(battle, self) {
                const detector = ref(self);

                return update(
                    battle,
                    self.ref.host,
                    setHook(burstStarting, {
                        id: `@effect/${self.id}/fire-break`,
                        priority: 0,
                        accepts: (_state, { event }) => event.type === "BURN",
                        invoke(state, { host }) {
                            state = refresh(state, owner, host, field);

                            return {
                                state: effects.install(state, host, trail, {
                                    source: owner.host,
                                    scopes: [detector],
                                    expiration: effects.duration(secondsToTicks(5)),
                                    enabled: true,
                                    resistable: false,
                                    durable: false,
                                }).state,
                                value: undefined,
                            };
                        },
                    }),
                );
            },
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    removeHook(burstStarting, `@effect/${self.id}/fire-break`),
                ),
        },
        (_battle, _source, target): target is Unit & Elemental =>
            hasElemental(target) &&
            side("ENEMY")(target) &&
            targeting.inCategories(["DEFAULT"])(target),
    );
}

function inField(cells: readonly Cell[], enemy: Unit) {
    const tile = World.toTile(enemy.position);

    return cells.some((cell) => Vec2.equal(cell.tile, tile));
}

const presenceId = "talulah/fire-field-presence";

function createBurn(
    field: Field,
    owner: Owner,
): effects.Definition<{ readonly nextTick: number }, Unit & Vitality> {
    const id = "talulah/fire-field-damage";

    return {
        id,
        group: { id, type: "EXTEND", partition: (_battle, source) => source },
        initialize: (battle) => ({ nextTick: battle.tick + field.intervalTicks }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            const target = self.ref.host;
            const enemy = target.get(battle)!;
            const source = owner.host.get(battle)!;
            battle = effects.setState(battle, ref(self), {
                nextTick: battle.tick + field.intervalTicks,
            });

            const present = effects
                .forHost(battle, target)
                .some(
                    (effect) =>
                        effect.definition.id === presenceId &&
                        effect.source === owner.host &&
                        effect.lifecycle === "ACTIVE",
                );
            if (!present) {
                return battle;
            }

            battle = effects.setExpiration(
                battle,
                ref(self),
                effects.duration(2 * field.intervalTicks),
            );

            if (
                isInvincible(battle, target) ||
                !targeting.damage(source, (r) => r === camouflageRestriction)(battle)(enemy)
            ) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: owner.host,
                    target,
                    attackHit: null,
                    attackType: "BUFF",
                    applyWay: "NONE",
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, source), multiplier: field.scale },
                    },
                }),
            ).state;
        },
    };
}

function createContacts(field: Field, owner: Owner) {
    const burn = createBurn(field, owner);

    return contactAura<object, Source, Vitality>(
        "talulah/fire-contacts",
        {
            id: presenceId,
            group: null,
            initialize: () => ({}),
            onEnable(battle, self) {
                // A short absence ends contact but preserves the phase of the same source's damage.
                return effects.install(battle, self.ref.host, burn, {
                    source: owner.host,
                    scopes: [owner],
                    expiration: effects.duration(2 * field.intervalTicks),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
        },
        (battle) => {
            const current = owner.get(battle);
            if (current?.lifecycle !== "ACTIVE" || current.state.cells.length === 0) {
                return [];
            }

            return all(battle)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter((enemy) => inField(current.state.cells, enemy));
        },
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(
                source,
                (r) => r === invisibleRestriction || r === camouflageRestriction,
            )(battle)(target),
    );
}

function createField(field: Field): effects.Definition<Leases, Source> {
    return {
        id: "talulah/fire-field",
        group: null,
        initialize: () => ({ cells: [] }),
        onTick(battle, self) {
            const { cells } = self.state;
            if (!cells.some((cell) => cell.expires <= battle.tick)) {
                return battle;
            }

            return effects.setState(battle, ref(self), {
                cells: cells.filter((cell) => cell.expires > battle.tick),
            });
        },
        onInstall(battle, self) {
            const owner = ref(self);
            const initial: effects.Initial = {
                source: owner.host,
                scopes: [owner],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            };
            battle = effects.install(
                battle,
                owner.host,
                createDetector(field, owner),
                initial,
            ).state;

            return effects.install(battle, owner.host, createContacts(field, owner), initial).state;
        },
    };
}

export function fireField(field: Parameters["field"]) {
    if (field === null) {
        return Hooks.empty();
    }

    const definition = createField(field);

    return Hooks.empty().set(entered, {
        id: "talulah/fire-field",
        priority: 0,
        invoke(battle, self) {
            if (!hasOffense(self) || !hasSide(self)) {
                throw new TypeError("fire field requires a sided attacker");
            }

            const host = ref(self);

            return {
                state: effects.install(battle, host, definition, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state,
                value: undefined,
            };
        },
    });
}
