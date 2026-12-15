import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Map as BattleMap } from "../../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import type { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, entered, removing, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { forwardTile } from "../manual-throw.js";
import { anchorFor, placeAnchor, retire } from "./anchor.js";
import type { Parameters } from "./parameters.js";

const roads = Symbol("thorns-the-lodestar/roads");

interface Snapshot {
    readonly [roads]: ReadonlySet<number>;
}

export function snapshot(map: BattleMap, length: number): Snapshot {
    const result = new Set<number>();

    function scan(start: number, count: number, stride: number) {
        let run = 0;

        for (let i = 0; i < count; i++) {
            const index = start + i * stride;
            const { elevation, passability } = map.tiles.get(index)!.state;
            if (elevation !== "LOWLAND" || (passability !== "ALL" && passability !== "WALK_ONLY")) {
                run = 0;
                continue;
            }

            run++;

            if (run === length) {
                for (let j = 1; j < length; j++) {
                    result.add(index - j * stride);
                }
            }

            if (run >= length) {
                result.add(index);
            }
        }
    }

    for (let y = 0; y < map.rows; y++) {
        scan(y * map.columns, map.columns, 1);
    }
    for (let x = 0; x < map.columns; x++) {
        scan(x, map.rows, map.columns);
    }

    return { [roads]: result };
}

function isSnapshot(state: object): state is Snapshot {
    return roads in state;
}

type Recipient = Unit & actions.ActionCapability & Sided;

function speed(id: string, ally: number, enemy: number): Definition<object, Recipient> {
    return {
        id,
        group: { type: "DEFAULT", id, priority: Math.abs(ally) },
        initialize: () => ({}),
        onEnable(battle, self) {
            const addition = self.ref.host.get(battle)!.side.value === "ALLY" ? ally : enemy;

            return update(
                battle,
                self.ref.host,
                actions.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ addition })],
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };
}

function eligible(battle: BattleState, source: Unit, target: Unit): target is Recipient {
    return (
        actions.hasAction(target) &&
        living(target) &&
        hasSide(target) &&
        target.side.value !== "NEUTRAL" &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        allowsRestrictions(battle, source)(target)
    );
}

function recipients(battle: BattleState, source: Unit) {
    return all(battle).filter((target) => eligible(battle, source, target));
}

function installRoads(battle: BattleState, unit: Unit, talent: NonNullable<Parameters["roads"]>) {
    const source = ref(unit);
    const state = cardForUnit(battle, source)?.get(battle)?.state;
    const tiles = (
        state !== undefined && isSnapshot(state)
            ? state
            : snapshot(battle.battlefield.map, talent.length)
    )[roads];
    const global = contactAura(
        "thorns-the-lodestar/global",
        speed("thorns-the-lodestar/speed", talent.ally, talent.enemy),
        recipients,
        eligible,
    );
    const extra = contactAura(
        "thorns-the-lodestar/roads",
        speed("thorns-the-lodestar/extra-speed", talent.allyExtra, talent.enemyExtra),
        (current, host) => {
            const anchor = anchorFor(current, ref(host));
            const center =
                anchor !== undefined && anchor.state.arrives <= current.tick
                    ? anchor.state.destination
                    : null;
            const { columns, rows } = current.battlefield.map;

            return recipients(current, host).filter((target) => {
                const [x, y] = World.toTile(target.position);

                return (
                    (x >= 0 && x < columns && y >= 0 && y < rows && tiles.has(y * columns + x)) ||
                    (center !== null &&
                        Math.abs(x - center[0]) <= 1 &&
                        Math.abs(y - center[1]) <= 1)
                );
            });
        },
        eligible,
    );

    for (const aura of [global, extra]) {
        if (source.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        battle = install(battle, source, aura, {
            source,
            scopes: [],
            resistable: false,
            durable: true,
            expiration: { type: "INFINITE" },
            enabled: true,
        }).state;
    }

    return battle;
}

export function roadHooks(hooks: Hooks, { roads: talent, anchorId }: Parameters) {
    if (talent === null) {
        return hooks;
    }
    if (anchorId !== null) {
        hooks = hooks.set(removing, {
            id: "thorns-the-lodestar/retire",
            priority: 0,
            invoke: (battle, { unit }) => ({ state: retire(battle, ref(unit)), value: undefined }),
        });
    }

    return hooks.set(entered, {
        id: "thorns-the-lodestar/roads",
        priority: 0,
        invoke(battle, self) {
            if (anchorId !== null && hasRange(self) && hasOccupancy(self) && hasSide(self)) {
                battle = placeAnchor(battle, self, forwardTile(battle, self), anchorId);
            }

            return { state: installRoads(battle, self, talent), value: undefined };
        },
    });
}
