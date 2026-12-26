import type { Ref } from "../../../common/ref.js";
import { replace, type Deployment } from "../deployment.js";
import { replaceIn } from "../../../common/object.js";
import type { State as BattleState } from "../../state.js";
import type { Pending } from "./slot.js";

export function occupy(
    battle: BattleState,
    deployment: Ref<Deployment>,
    amount: number,
): BattleState {
    const account = deployment.get(battle)!;
    const { slot } = account;

    return replace(battle, replaceIn(account, ["slot", "used"], slot.used + amount));
}

export function release(
    battle: BattleState,
    deployment: Ref<Deployment>,
    amount: number,
    delayTicks = 0,
): BattleState {
    if (amount === 0) {
        return battle;
    }

    const account = deployment.get(battle)!;
    const { slot } = account;

    return delayTicks === 0
        ? replace(battle, replaceIn(account, ["slot", "used"], slot.used - amount))
        : replace(
              battle,
              replaceIn(
                  account,
                  ["slot", "pending"],
                  [...slot.pending, { amount, atTick: battle.tick + delayTicks }],
              ),
          );
}

export function advance(battle: BattleState, deployment: Ref<Deployment>): BattleState {
    const account = deployment.get(battle)!;
    const { slot } = account;
    let released = 0;
    const pending: Pending[] = [];

    for (const release of slot.pending) {
        if (release.atTick <= battle.tick) {
            released += release.amount;
        } else {
            pending.push(release);
        }
    }

    return released === 0
        ? battle
        : replace(
              battle,
              replaceIn(account, ["slot"], {
                  ...slot,
                  used: slot.used - released,
                  pending,
              }),
          );
}
