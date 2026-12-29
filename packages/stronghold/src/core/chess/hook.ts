import { key, type Hook } from "../hook.js";
import type { OperatorGainedContext } from "./acquire.js";
import type { PromotedContext } from "./promotion.js";

export const operatorGained = key<Hook<OperatorGainedContext>>("chess.operatorGained");

export const promoted = key<Hook<PromotedContext>>("chess.promoted");
