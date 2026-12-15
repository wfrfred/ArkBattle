import type { State as BattleState } from "../battle/state.js";
import { assert } from "../common/assert.js";
import type { Ref } from "../common/ref.js";
import { forHost, type Definition } from "../effect/index.js";
import { wins } from "../effect/query.js";
import type { Unit } from "../unit/index.js";
import type { SkillCapability } from "../unit/capability/skill/index.js";
import { isEffectiveEffect } from "./abnormal/rules.js";

const spareAmmoGroup = "skill/spare-ammo";

export type SpareAmmoDefinition = Definition<object, Unit & SkillCapability>;

export function spareAmmo(probability: number): SpareAmmoDefinition {
    assert(
        Number.isFinite(probability) && probability >= 0 && probability <= 1,
        "spare ammunition probability must be in [0, 1]",
        RangeError,
    );

    return {
        id: spareAmmoGroup,
        group: { id: spareAmmoGroup, type: "DEFAULT", priority: probability },
        initialize: () => ({}),
    };
}

export function resolveSpareAmmoProbability(battle: BattleState, host: Ref<Unit> | null): number {
    if (host === null) {
        return 0;
    }

    const effect = forHost(battle, host).find(
        (self) =>
            self.definition.id === spareAmmoGroup &&
            self.definition.group?.id === spareAmmoGroup &&
            self.definition.group.type === "DEFAULT" &&
            self.partition === "SHARED" &&
            isEffectiveEffect(battle, self) &&
            wins(battle, self),
    );
    // Only the configured probability is bounded to [0, 1]. A competition priority can be any finite number.
    const group = effect?.definition.group;

    return group?.type === "DEFAULT" ? group.priority : 0;
}
