import type { Ref } from "../common/ref.js";
import type { Unit } from "../unit/unit.js";
import type { Definition } from "./definition.js";
import type { Query } from "../common/query.js";
import type { State as BattleState } from "../battle/state.js";
import type { Eliminatable, Projectile } from "./projectile.js";

export { ref } from "../common/ref.js";

export function all(battle: BattleState): Query<Projectile> {
    return battle.battlefield.projectiles.values();
}

export function resolveTarget(battle: BattleState, self: Projectile): Ref<Unit> | null {
    return (self.definition as Definition).target?.(battle, self) ?? null;
}

export function hasEliminatable<P extends Projectile>(self: P): self is P & Eliminatable {
    return "eliminatable" in self.definition && self.definition.eliminatable === true;
}
