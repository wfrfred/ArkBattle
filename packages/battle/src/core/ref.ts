import type { State as BattleState } from "./battle/state.js";
import * as common from "./common/ref.js";

export type { Identity, Phantom } from "./common/ref.js";

export type Identified<I extends object> = common.Identified<BattleState, I>;

export type Ref<T> = common.Ref<BattleState, T>;

export const createRef: <T extends Identified<object>>(
    identity: common.Identity<T>,
    get: Ref<T>["get"],
) => Ref<T> = common.createRef;

export const ref: <T extends Identified<object>>(self: T) => Ref<T> = common.ref;
