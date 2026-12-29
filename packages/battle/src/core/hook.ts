import type { State as BattleState, Result } from "./battle/state.js";
import * as common from "./common/hook.js";

export { Hooks, key, excluded, type Key, type Exclusion, type Options } from "./common/hook.js";

export type Hook<C, T> = common.Hook<BattleState, C, T>;

export type DispatchOptions<C, T> = common.DispatchOptions<BattleState, C, T>;

export const dispatch: <C, T>(
    battle: BattleState,
    context: C,
    initial: T,
    options: DispatchOptions<C, T>,
) => Result<T> = common.dispatch;
