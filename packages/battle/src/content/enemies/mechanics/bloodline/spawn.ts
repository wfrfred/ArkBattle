import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { ref, removing } from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import { nonemptyString } from "../../../../data/json.js";
import { isFalling } from "../../../terrain/controller.js";
import { origin, spawnAfter, summon, type Lookup, type Summon } from "../../common/summon.js";
import { bloodAmber } from "./amber.js";
import { bloodsucker } from "./bloodsucker.js";

function childKey(board: Blackboard, prefix: string) {
    const key = `${prefix}.enemy_key`;

    return nonemptyString(board.find((entry) => entry.key === key)?.valueStr, key);
}

export function readBloodsucker(
    board: Blackboard,
    prefix: "deathrattle" | "Attack" | "Aura",
    lookup: Lookup,
    wait: Summon["wait"],
) {
    const data = lookup(childKey(board, prefix));

    return summon(data, bloodsucker(data), wait);
}

export function readRebirth(board: Blackboard, prefix: "deathrattle" | "Attack", lookup: Lookup) {
    const delayKey = `${prefix}.delay`;
    const delay = board.some((entry) => entry.key === delayKey) ? value(board, delayKey) : 0;

    return {
        child: readBloodsucker(board, prefix, lookup, "WAVE"),
        delayTicks: secondsToTicks(delay),
        count: 1,
    };
}

export function readAmber(board: Blackboard, lookup: Lookup) {
    const data = lookup(childKey(board, "Summon"));
    const count = value(board, "Summon.cnt");
    assertPositiveSafeInteger(count, "blood amber count");

    return { child: summon(data, bloodAmber(data), "WAVE"), count, delayTicks: 0 };
}

export function onDefeat({
    child,
    count,
    delayTicks,
}: {
    readonly child: Summon;
    readonly count: number;
    readonly delayTicks: number;
}) {
    return Hooks.empty().set(removing, {
        id: "bloodline/summon",
        priority: 0,
        invoke(battle, departure) {
            if (departure.reason === "DEATH" && !isFalling(battle, ref(departure.unit))) {
                const from = origin(departure.unit);

                for (let i = 0; i < count; i++) {
                    battle = spawnAfter(battle, from, child, 0.1, delayTicks);
                }
            }

            return { state: battle, value: undefined };
        },
    });
}
