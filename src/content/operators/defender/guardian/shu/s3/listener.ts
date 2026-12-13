import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { sourceOutput } from "../../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { World, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { side } from "../../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../../core/unit/capability/offense/index.js";
import type { ActivationRef } from "../../../../../../core/unit/capability/skill/index.js";
import {
    disappeared,
    hasPresence,
    isPresent,
} from "../../../../../../core/unit/capability/presence/index.js";
import { living } from "../../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    optional,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import { extend, sown, type Tiles } from "../farm.js";
import type { Parameters } from "../parameters.js";
import { markEnemy } from "./blink.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Host = Unit & Occupancy;

interface Listener {
    readonly tiles: Tiles;
    readonly contacts: ReadonlyMap<Ref<Unit>, TilePosition>;
}

function harvest(skill: Skill, listener: Ref<effects.Effect<Listener, Host>>) {
    const bonus: effects.Definition<object, Unit> = {
        id: "shu/harvest-bonus",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/harvest`;

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(
                        offense.hasOffense,
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: skill.allyAttack })],
                        }),
                    ),
                    optional(
                        actions.hasAction,
                        actions.setSpeedContribution({
                            id,
                            group: null,
                            value: [modifier({ addition: skill.speed })],
                        }),
                    ),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/harvest`;

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(offense.hasOffense, offense.removeAttackContribution(id)),
                    optional(actions.hasAction, actions.removeSpeedContribution(id)),
                ),
            );
        },
    };

    return contactAura(
        "shu/harvest-aura",
        bonus,
        (battle, source: Host) => {
            const current = listener.get(battle);
            if (current?.lifecycle !== "ACTIVE" || current.state.contacts.size === 0) {
                return [];
            }

            return all(battle)
                .filter(side("ALLY"))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(skill.range, source.occupancy.direction),
                    ),
                );
        },
        (_battle, _source, target): target is Unit => living(target),
    );
}

function contactId(self: effects.Effect) {
    return `@effect/${self.id}/contact`;
}

function observeContact(listener: Ref<effects.Effect<Listener, Host>>, id: string) {
    const forget = setHook(disappeared, {
        id,
        priority: 0,
        invoke(battle, target) {
            const current = listener.get(battle);
            if (current?.lifecycle === "ACTIVE") {
                const contacts = new Map(current.state.contacts);
                contacts.delete(target);
                battle = effects.setState(battle, listener, { ...current.state, contacts });
            }

            return { state: update(battle, target, removeHook(disappeared, id)), value: undefined };
        },
    });

    return optional(hasPresence, forget);
}

function releaseContact(battle: BattleState, target: Ref<Unit>, id: string) {
    const unit = target.get(battle);

    return unit !== undefined && hasPresence(unit)
        ? update(battle, ref(unit), removeHook(disappeared, id))
        : battle;
}

function refresh(battle: BattleState, self: effects.Effect<Listener, Host>, distance: number) {
    const { tiles, contacts } = self.state;
    const next = new Map<Ref<Unit>, TilePosition>();
    const arrivals = new Map<Ref<Unit>, TilePosition>();

    for (const enemy of all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(side("ENEMY"))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))) {
        const tile = World.toTile(enemy.position);
        if (!tiles.has(tile.toString())) {
            continue;
        }

        const target = ref(enemy);
        next.set(target, tile);
        const previous = contacts.get(target);
        if (previous === undefined || !Vec2.equal(previous, tile)) {
            arrivals.set(target, tile);
        }
    }
    if (arrivals.size === 0 && next.size === contacts.size) {
        return battle;
    }

    const listener = ref(self);
    const id = contactId(self);

    for (const target of contacts.keys()) {
        if (!next.has(target)) {
            battle = releaseContact(battle, target, id);
        }
    }

    const observe = observeContact(listener, id);

    for (const target of arrivals.keys()) {
        if (!contacts.has(target)) {
            battle = update(battle, target, observe);
        }
    }

    battle = effects.setState(battle, listener, { tiles, contacts: next });

    for (const [target, origin] of arrivals) {
        const current = listener.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            break;
        }

        const enemy = target.get(battle);
        if (
            enemy?.lifecycle === "ACTIVE" &&
            isPresent(enemy) &&
            Vec2.equal(World.toTile(enemy.position), origin)
        ) {
            battle = markEnemy(battle, listener, target, origin, distance);
        }
    }

    return battle;
}

function enemyListener(
    skill: Skill,
    cross: readonly TilePosition[],
    tiles: Tiles,
): effects.Definition<Listener, Host> {
    return {
        id: "shu/enemy-listener",
        group: null,
        initialize: () => ({ tiles, contacts: new Map() }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const listener = ref(self);
            battle = update(
                battle,
                host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/listen`,
                    priority: 0,
                    invoke(battle, { request }, amount) {
                        const target = request.target.get(battle);
                        const current = listener.get(battle);
                        if (current?.lifecycle === "ACTIVE" && target !== undefined) {
                            const tiles = extend(
                                battle,
                                current.state.tiles,
                                target,
                                cross,
                                "LISTEN",
                            );
                            if (tiles !== current.state.tiles) {
                                battle = effects.setState(battle, listener, {
                                    ...current.state,
                                    tiles,
                                });
                                battle = refresh(battle, listener.get(battle)!, skill.distance);
                            }
                        }

                        return { state: battle, value: amount };
                    },
                }),
            );

            return refresh(battle, self, skill.distance);
        },
        onTick: (battle, self) => refresh(battle, self, skill.distance),
        onDisable(battle, self) {
            for (const target of self.state.contacts.keys()) {
                battle = releaseContact(battle, target, contactId(self));
            }

            battle = effects.setState(battle, ref(self), {
                tiles: self.state.tiles,
                contacts: new Map(),
            });

            return update(
                battle,
                self.ref.host,
                removeHook(sourceOutput, `@effect/${self.id}/listen`),
            );
        },
    };
}

export function startListening(
    battle: BattleState,
    host: Ref<Host>,
    activation: ActivationRef,
    skill: Skill,
    cross: readonly TilePosition[],
) {
    const definition = enemyListener(skill, cross, sown(battle, host));
    const initial: effects.Initial = {
        source: host,
        scopes: [activation],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    };
    const installed = effects.install(battle, host, definition, initial);
    battle = installed.state;
    const listener =
        installed.value === null ? undefined : effects.get(battle, installed.value, definition);
    if (listener === undefined) {
        return battle;
    }

    return effects.install(battle, host, harvest(skill, ref(listener)), {
        ...initial,
        scopes: [ref(listener)],
    }).state;
}
