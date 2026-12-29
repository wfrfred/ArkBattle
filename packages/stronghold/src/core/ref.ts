import * as common from "arkbattle/core/common/ref.js";
import type { MatchState } from "./match.js";

export type { Identity, Phantom } from "arkbattle/core/common/ref.js";

export interface Identified<I extends object> extends common.Identified<MatchState, I> {
    readonly ref: Ref<this>;
}

export type Ref<T> = common.Ref<MatchState, T>;

export const createRef: <T extends Identified<object>>(
    identity: common.Identity<T>,
    get: Ref<T>["get"],
) => Ref<T> = common.createRef;

export const ref: <T extends Identified<object>>(self: T) => Ref<T> = common.ref;
