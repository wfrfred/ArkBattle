import type { EndReason } from "./definition.js";
import type { Projectile } from "./projectile.js";

export interface Event {
    readonly type: "PROJECTILE_ENDED";
    readonly tick: number;
    readonly projectile: Projectile;
    readonly reason: EndReason;
}
