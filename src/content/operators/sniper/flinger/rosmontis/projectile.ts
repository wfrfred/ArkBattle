import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref } from "../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectile from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { splash, type Impact, type Attachment } from "../aftershock.js";

export interface Center {
    readonly position: WorldPosition;
    readonly air: boolean;
}

interface Shot extends Impact {
    readonly born: number;
    readonly air: boolean;
}

export type Shell = projectile.Definition<Shot>;

export function instant(id: string, scale: number, attach?: Attachment): Shell {
    return {
        id,
        onEnter: (battle, self) => projectile.remove(battle, ref(self), "ARRIVED"),
        onEnd: (battle, self) =>
            splash(
                battle,
                self,
                0.9,
                self.state.air ? ["GROUND", "AIR"] : ["GROUND"],
                scale,
                attach,
            ),
    };
}

export function delayed(id: string, scale: number, attach: Attachment): Shell {
    const lifetime = secondsToTicks(1.2);

    return {
        id,
        onTick: (battle, self) =>
            battle.tick - self.state.born >= lifetime
                ? projectile.remove(battle, ref(self), "EXPIRED")
                : battle,
        onEnd: (battle, self) => splash(battle, self, 1.5, ["GROUND"], scale, attach),
    };
}

export function launch(battle: BattleState, definition: Shell, impact: Impact, center: Center) {
    const shot = projectile.initialize<Shot, object, Shell>(battle, {
        definition,
        side: impact.selectionSource.side.value,
        position: center.position,
        state: { ...impact, born: battle.tick, air: center.air },
    });

    return projectile.add(shot.state, shot.value);
}
