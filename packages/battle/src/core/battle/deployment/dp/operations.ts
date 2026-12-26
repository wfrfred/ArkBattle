import type { Ref } from "../../../common/ref.js";
import { replace, type Deployment } from "../deployment.js";
import { assertFiniteNumber, assertNonnegativeNumber } from "../../../common/assert.js";
import { replaceIn } from "../../../common/object.js";
import type { Result, State as BattleState } from "../../state.js";
import { canPay, resolveMax, resolveMin, resolveRecoverySpeed } from "./query.js";

export function pay(
    battle: BattleState,
    deployment: Ref<Deployment>,
    amount: number,
): Result<boolean> {
    assertNonnegativeNumber(amount, "deployment point payment");
    const account = deployment.get(battle)!;
    const { dp } = account;
    if (!canPay(dp, amount)) {
        return { state: battle, value: false };
    }

    return {
        state: replace(battle, replaceIn(account, ["dp", "balance"], dp.balance - amount)),
        value: true,
    };
}

export function modify(
    battle: BattleState,
    deployment: Ref<Deployment>,
    amount: number,
): BattleState {
    assertFiniteNumber(amount, "deployment point modification");
    const account = deployment.get(battle)!;
    const { dp } = account;
    const min = resolveMin(dp);
    const max = Math.max(resolveMax(dp), dp.balance);
    const balance = Math.max(min, Math.min(max, dp.balance + amount));

    return replace(battle, replaceIn(account, ["dp", "balance"], balance));
}

export function advance(battle: BattleState, deployment: Ref<Deployment>): BattleState {
    const account = deployment.get(battle)!;
    const { dp } = account;
    const max = resolveMax(dp);
    if (dp.balance >= max) {
        return replace(battle, replaceIn(account, ["dp", "progress"], 0));
    }

    const { recoveryInterval } = dp.definition;
    const speed = resolveRecoverySpeed(dp);
    if (recoveryInterval === null || speed === 0) {
        return battle;
    }

    const baseSpeed = 1 / recoveryInterval;
    const progress = dp.progress + (speed / baseSpeed) * (dp.balance < 0 ? 0.5 : 1);
    const recovered = Math.floor((progress + 1e-8) / recoveryInterval);
    const balance = Math.min(max, dp.balance + recovered);

    return replace(
        battle,
        replaceIn(account, ["dp"], {
            ...dp,
            balance,
            progress: balance === max ? 0 : Math.max(0, progress - recovered * recoveryInterval),
        }),
    );
}
