import type { State as BattleState } from "../../../../../../core/battle/index.js";
import { at } from "../../../../../../core/battlefield/occupancy.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { Tile, type TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import { Hooks } from "../../../../../../core/hook.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { add, entered, initialize, remove } from "../../../../../../core/unit/index.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import { allSite } from "../../card.js";
import { isLive } from "../../rally-point.js";
import { isMain, isFlow, restore, type Flow, type Imprint, type Main } from "./flow.js";

const expiry: effects.Definition<{ readonly enteredAt: number }, Flow> = {
    id: "muelsyse/clone-expiry",
    group: null,
    initialize: (battle) => ({ enteredAt: battle.tick }),
    onEnd: (battle, self, reason) =>
        reason === "EXPIRED" ? remove(battle, self.ref.host, { reason: "EXPIRED" }) : battle,
};

export function expiryHooks(lifetime: number) {
    return Hooks.empty().set(entered, {
        id: expiry.id,
        priority: 0,
        invoke(battle, self) {
            if (isFlow(self)) {
                battle = effects.install(battle, ref(self), expiry, {
                    source: ref(self),
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + lifetime },
                    resistable: false,
                    durable: true,
                    enabled: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

function cloneTimer(battle: BattleState, host: Ref<Flow>) {
    const timer = effects
        .forHost(battle, host)
        .find((item) => item.definition === expiry && item.lifecycle === "ACTIVE");

    return timer ? effects.get(battle, ref(timer), expiry) : undefined;
}

function site(battle: BattleState, tile: TilePosition) {
    if (!allSite(battle, tile)) {
        return undefined;
    }

    const slot = at(battle.battlefield, tile);
    if (slot?.support) {
        return undefined;
    }

    const occupant = slot?.occupant;
    if (!occupant) {
        return { tile, existing: null };
    }

    const current = occupant.get(battle);
    if (
        current?.lifecycle === "ACTIVE" &&
        isFlow(current) &&
        (!isMain(current) || isLive(battle, ref(current)))
    ) {
        const enteredAt = isMain(current)
            ? current.skill.state.enteredAt
            : cloneTimer(battle, ref(current))?.state.enteredAt;

        return enteredAt === undefined ? undefined : { tile, existing: ref(current), enteredAt };
    }

    return undefined;
}

function neighbors(center: TilePosition, direction: Direction) {
    const [x, y] = Direction.vector(direction);
    const offsets: readonly TilePosition[] = [
        [x, y],
        [-x, -y],
        [-y, x],
        [y, -x],
    ];

    return offsets.map((offset) => Vec2.add(center, offset));
}

export function createSplit(
    threshold: number,
    lifetime: number,
    createClone: (copy: Imprint) => Flow["definition"],
) {
    function spawn(battle: BattleState, host: Ref<Main>, tile: TilePosition, copy: Imprint) {
        const current = host.get(battle);
        if (!current || !isLive(battle, host) || current.skill.state.copy !== copy) {
            return battle;
        }

        const selected = site(battle, tile);
        if (!selected) {
            return battle;
        }
        if (selected.existing) {
            const target = selected.existing;
            battle = restore(battle, target);
            const timer = cloneTimer(battle, target);

            return timer
                ? effects.setExpiration(battle, ref(timer), {
                      type: "DEADLINE",
                      tick: battle.tick + lifetime,
                  })
                : battle;
        }

        const created = initialize(battle, {
            definition: createClone(copy),
            hooks: Hooks.empty(),
            position: Tile.center(tile),
            initial: {
                occupancy: { tile, direction: copy.direction },
                facing: { direction: copy.direction === "LEFT" ? "LEFT" : "RIGHT" },
            },
        });

        return add(created.state, inheritOwnership(created.value, current));
    }

    return {
        count: (battle: BattleState, host: Ref<Main>) => {
            const current = host.get(battle);
            const memory = current?.skill.state;
            if (!current || !isLive(battle, host) || memory?.copy?.mode !== "RANGED") {
                return battle;
            }

            const ready = memory.casts + 1 >= threshold;
            battle = skills.setState(battle, ref(current.skill), {
                ...memory,
                casts: ready ? 0 : memory.casts + 1,
            });

            if (!ready) {
                return battle;
            }

            let oldest: { readonly tile: TilePosition; readonly enteredAt: number } | undefined;

            for (const tile of neighbors(current.occupancy.tile, memory.copy.direction)) {
                const candidate = site(battle, tile);
                if (!candidate) {
                    continue;
                }
                if (!candidate.existing) {
                    return spawn(battle, host, tile, memory.copy);
                }
                if (!oldest || candidate.enteredAt < oldest.enteredAt) {
                    oldest = candidate;
                }
            }

            return oldest ? spawn(battle, host, oldest.tile, memory.copy) : battle;
        },
        refresh: (battle: BattleState, host: Ref<Main>) => {
            const current = host.get(battle);
            const copy = current?.skill.state.copy;
            if (!current || !isLive(battle, host) || copy?.mode !== "RANGED") {
                return battle;
            }

            const center = current.occupancy.tile;

            for (const tile of [center, ...neighbors(center, copy.direction)]) {
                battle = spawn(battle, host, tile, copy);
            }

            return battle;
        },
    };
}
