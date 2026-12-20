import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { install } from "../../../../core/effect/index.js";
import { silenceable } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    entered,
    ref,
    removeHook,
    removing,
    setHook,
    update,
    type RemovingHook,
} from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { isFalling } from "../../../terrain/controller.js";
import { readTalentBlackboard } from "../../common/parameters.js";
import { spawnAfter, summon, walkableOrigin, type Lookup } from "../../common/summon.js";
import * as offspring from "./parameters.js";
import { create } from "./unit.js";

export function readBrood(board: Blackboard, prefix: "" | "deathrattle.", lookup: Lookup) {
    const key = board.find((entry) => entry.key === `${prefix}enemy_key`)?.valueStr;
    if (key !== offspring.enemyId && key !== offspring.tumorId) {
        throw new TypeError("unsupported infestation offspring");
    }

    const count = value(board, `${prefix}cnt`);
    assertPositiveSafeInteger(count, "infestation count");
    const data = lookup(key);

    return { child: summon(data, create(offspring.resolve(data)), "WAVE"), count };
}

export function readDeathrattle(data: EnemyData, lookup: Lookup) {
    const board = readTalentBlackboard(data);
    const radius = value(board, "deathrattle.offset_bound");
    const delay = value(board, "deathrattle.delay");
    assertNonnegativeNumber(radius, "deathrattle radius");
    assertNonnegativeNumber(delay, "deathrattle delay");

    return {
        ...readBrood(board, "deathrattle.", lookup),
        radius,
        delayTicks: secondsToTicks(delay),
    };
}

export function splitOnDeath({
    child,
    count,
    radius,
    delayTicks,
}: ReturnType<typeof readDeathrattle>) {
    const split: RemovingHook["invoke"] = (state, departure) => {
        if (departure.reason !== "DEATH") {
            return { state, value: undefined };
        }

        const { unit } = departure;
        if (isFalling(state, ref(unit))) {
            return { state, value: undefined };
        }

        const from = walkableOrigin(state, unit);

        for (let i = 0; i < count; i++) {
            state = spawnAfter(state, from, child, radius, delayTicks);
        }

        return { state, value: undefined };
    };

    const passive = silenceable({
        id: "infestation/deathrattle",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(removing, {
                    id: `@effect/${self.id}/split`,
                    priority: 0,
                    invoke: split,
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/split`)),
    });

    return Hooks.empty().set(entered, {
        id: passive.id,
        priority: 0,
        invoke(battle, unit) {
            const host = ref(unit);
            const { state } = install(battle, host, passive, {
                source: host,
                scopes: [],
                enabled: true,
                durable: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            });

            return { state, value: undefined };
        },
    });
}
