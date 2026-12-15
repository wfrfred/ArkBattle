import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Definition } from "../../effect/definition.js";
import { compose, optional, type Change } from "../../unit/change.js";
import { blockable, blocker, type Restriction } from "../../unit/capability/blocking/index.js";
import { update } from "../../unit/operations.js";
import { ref } from "../../unit/query.js";
import type { Unit } from "../../unit/unit.js";
import { hasEffectiveEffect } from "./rules.js";

export type BlockFreeDefinition = Definition<object, Unit>;

const blockFreeRestriction: Restriction = { allows: () => false };

// The target's offset must be cleared before restriction maintenance can notify release.
const releaseBlockable: Change<Unit & blockable.Blockable> = (self) => ({
    next: self,
    settlements: [(battle) => blockable.release(battle, ref(self))],
});

export function blockableDenial(id: string, enabled: boolean): Change<Unit> {
    return optional(
        blockable.hasBlockable,
        enabled
            ? compose(
                  releaseBlockable,
                  blockable.setRestriction({ id, group: null, value: blockFreeRestriction }),
              )
            : blockable.removeRestriction(id),
    );
}

function restrictions(id: string, enabled: boolean): Change<Unit> {
    return compose(
        blockableDenial(id, enabled),
        optional(
            blocker.hasBlocker,
            enabled
                ? blocker.setRestriction({ id, group: null, value: blockFreeRestriction })
                : blocker.removeRestriction(id),
        ),
    );
}

export const blockFree: BlockFreeDefinition = {
    id: "control/block-free",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(battle, self.ref.host, restrictions(`@effect/${self.id}/block-free`, true)),
    onDisable: (battle, self) =>
        update(battle, self.ref.host, restrictions(`@effect/${self.id}/block-free`, false)),
};

export function isBlockFree(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, blockFree);
}
