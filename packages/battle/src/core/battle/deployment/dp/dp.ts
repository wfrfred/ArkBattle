import type { Ref } from "../../../common/ref.js";
import { replace, type Deployment } from "../deployment.js";
import {
    assertFiniteNumber,
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../common/assert.js";
import * as entries from "../../../common/collection/entries.js";
import type { Contribution } from "../../../common/contribution.js";
import type { Modifier } from "../../../common/modifier.js";
import { replaceIn } from "../../../common/object.js";
import type { State as BattleState } from "../../state.js";
import { resolveMax, resolveMin } from "./query.js";

export interface Definition {
    readonly initial: number;
    readonly min: number;
    readonly max: number;
    readonly recoveryInterval: number | null;
}

export interface State {
    readonly definition: Definition;
    readonly balance: number;
    readonly progress: number;
    readonly min: readonly Contribution<Modifier>[];
    readonly max: readonly Contribution<Modifier>[];
    readonly recoverySpeed: readonly Contribution<Modifier>[];
}

export function initialize(definition: Definition): State {
    const { initial, min, max, recoveryInterval } = definition;
    assertFiniteNumber(initial, "initial deployment points");
    assertFiniteNumber(min, "deployment point minimum");
    assertNonnegativeNumber(max, "deployment point limit");

    if (initial < min || initial > max) {
        throw new RangeError("initial deployment points are outside the account limits");
    }
    if (recoveryInterval !== null) {
        assertPositiveSafeInteger(recoveryInterval, "deployment point recovery interval");
    }

    return {
        definition,
        balance: initial,
        progress: 0,
        min: [],
        max: [],
        recoverySpeed: [],
    };
}

export function setMinContribution(
    battle: BattleState,
    deployment: Ref<Deployment>,
    entry: Contribution<Modifier>,
): BattleState {
    const account = deployment.get(battle)!;
    const { dp } = account;
    const next = replaceIn(dp, ["min"], entries.set(dp.min, entry));
    if (next === dp) {
        return battle;
    }

    const min = resolveMin(next);

    return replace(
        battle,
        replaceIn(account, ["dp"], next.balance < min ? replaceIn(next, ["balance"], min) : next),
    );
}

export function removeMinContribution(
    battle: BattleState,
    deployment: Ref<Deployment>,
    id: string,
): BattleState {
    const account = deployment.get(battle)!;
    const { dp } = account;
    const next = replaceIn(dp, ["min"], entries.remove(dp.min, id));
    if (next === dp) {
        return battle;
    }

    const min = resolveMin(next);

    return replace(
        battle,
        replaceIn(account, ["dp"], next.balance < min ? replaceIn(next, ["balance"], min) : next),
    );
}

export function setMaxContribution(
    battle: BattleState,
    deployment: Ref<Deployment>,
    entry: Contribution<Modifier>,
    clamp: boolean,
): BattleState {
    const account = deployment.get(battle)!;
    const { dp } = account;
    const next = replaceIn(dp, ["max"], entries.set(dp.max, entry));
    if (!clamp) {
        return replace(battle, replaceIn(account, ["dp"], next));
    }

    const max = resolveMax(next);

    return replace(
        battle,
        replaceIn(account, ["dp"], next.balance > max ? replaceIn(next, ["balance"], max) : next),
    );
}

export function removeMaxContribution(
    battle: BattleState,
    deployment: Ref<Deployment>,
    id: string,
): BattleState {
    const account = deployment.get(battle)!;
    const { dp } = account;

    return replace(battle, replaceIn(account, ["dp", "max"], entries.remove(dp.max, id)));
}

export function setRecoverySpeedContribution(
    battle: BattleState,
    deployment: Ref<Deployment>,
    entry: Contribution<Modifier>,
): BattleState {
    const account = deployment.get(battle)!;
    const { dp } = account;

    return replace(
        battle,
        replaceIn(account, ["dp", "recoverySpeed"], entries.set(dp.recoverySpeed, entry)),
    );
}

export function removeRecoverySpeedContribution(
    battle: BattleState,
    deployment: Ref<Deployment>,
    id: string,
): BattleState {
    const account = deployment.get(battle)!;
    const { dp } = account;

    return replace(
        battle,
        replaceIn(account, ["dp", "recoverySpeed"], entries.remove(dp.recoverySpeed, id)),
    );
}
