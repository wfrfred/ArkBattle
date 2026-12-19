import { ref, type Ref } from "../common/ref.js";
import type { WorldPosition } from "../geometry/coordinate.js";
import type { EndReason } from "./definition.js";
import type { Id, Projectile } from "./projectile.js";

export interface ProjectilePoint {
    readonly projectile: Ref<Projectile>;
    readonly projectileId: Id;
    readonly definitionId: string;
    readonly position: WorldPosition;
}

export function eventPoint(self: Projectile, position = self.position): ProjectilePoint {
    return {
        projectile: ref(self),
        projectileId: self.id,
        definitionId: self.definition.id,
        position,
    };
}

export interface Event extends ProjectilePoint {
    readonly type: "PROJECTILE_ENDED";
    readonly tick: number;
    readonly reason: EndReason;
}
