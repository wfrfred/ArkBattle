import { deploymentOf } from "../../unit/capability/classification/ownership.js";
import type { Ref } from "../../ref.js";
import type { Unit } from "../../unit/unit.js";
import type { Deployable } from "../../unit/capability/deployable/capability.js";
import { canRetreat, resolveRefund } from "../../unit/capability/deployable/query.js";
import { remove } from "../../unit/operations.js";
import type { State as BattleState } from "../state.js";
import type { TilePosition } from "../../geometry/coordinate.js";
import type { Direction } from "../../geometry/direction.js";
import type { Card } from "./deck/card/card.js";
import { deploy } from "./deck/card/operations.js";
import * as deck from "./deck/operations.js";
import * as dp from "./dp/operations.js";
import * as slot from "./slot/operations.js";

export type DeploymentCommand =
    | {
          readonly type: "DEPLOY_UNIT";
          readonly ref: Ref<Card>;
          readonly tilePosition: TilePosition;
          readonly direction: Direction | null;
      }
    | { readonly type: "RETREAT_UNIT"; readonly ref: Ref<Unit & Deployable> };

export function resolveDeploymentCommands(
    battle: BattleState,
    commands: readonly DeploymentCommand[],
): BattleState {
    for (const command of commands) {
        if (command.type === "DEPLOY_UNIT") {
            battle = deploy(battle, {
                card: command.ref,
                tilePosition: command.tilePosition,
                direction: command.direction,
                quote: null,
            });
        } else {
            battle = retreat(battle, command.ref);
        }
    }

    return battle;
}

export function advance(state: BattleState): BattleState {
    const deployments = state.deployments.keys();

    for (const deployment of deployments) {
        state = slot.advance(state, deployment);
    }

    state = deck.advance(state);

    for (const deployment of deployments) {
        state = dp.advance(state, deployment);
    }

    return state;
}

export function retreat(battle: BattleState, reference: Ref<Unit & Deployable>): BattleState {
    if (!canRetreat(battle, reference)) {
        return battle;
    }

    const self = reference.get(battle)!;
    const custom = self.definition.deployable.retreat;
    if (custom !== undefined) {
        return custom(battle, reference);
    }

    const amount = resolveRefund(self);
    const deployment = deploymentOf(self);
    if (amount !== null && deployment !== null) {
        battle = dp.modify(battle, deployment, amount);
    }

    return remove(battle, reference, { reason: "RETREAT" });
}
