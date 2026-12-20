import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import { consumeSouls, soulCount } from "../../mechanics/soul.js";
import type { Parameters } from "./parameters.js";
import { launch } from "./projectile.js";

function boost(step: number, cap: number): effects.Definition<{ start: number }, Unit & Offense> {
    const id = "focusing-soul-remnant/laser";

    return {
        id,
        group: null,
        initialize: (battle) => ({ start: battle.tick }),
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.start;
            if (elapsed % TICKS_PER_SECOND !== 0) {
                return battle;
            }

            const multiplier = Math.min(cap, (step * elapsed) / TICKS_PER_SECOND);

            return update(
                battle,
                self.ref.host,
                setAttackContribution({ id, group: null, value: [modifier({ multiplier })] }),
            );
        },
        onDisable: (battle, self) => update(battle, self.ref.host, removeAttackContribution(id)),
    };
}

export function createLaser({ step, ladder, scale, cooldownTicks }: Parameters) {
    const laser = createPrepared<object, { cap: number }, Host>({
        id: "Laser",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const count = soulCount(battle, host);
            if (count === 0) {
                return { state: battle, value: null };
            }

            const source = host.get(battle)!;
            const [x, y] = World.toTile(source.position);
            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter((target) => {
                    const [tx, ty] = World.toTile(target.position);

                    return tx === x || ty === y;
                });
            const targets = topK(candidates, 1, hatred(battle)).map(ref);
            if (targets.length === 0) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets:
                        source.blockable.relation === null
                            ? targets
                            : selectBlocker(battle, source),
                    data: { cap: ladder * count },
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 240,
                        triggers: [{ type: "RELEASE", offsetTicks: 6 }],
                    },
                },
            };
        },
        onStart(battle, host, self) {
            battle = faceTarget(battle, host, self);

            return effects.install(battle, host, boost(step, self.state.round.data.cap), {
                source: host,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        onRelease: (battle, host) => consumeSouls(battle, host, "ALL"),
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0].get(battle);

            return target === undefined
                ? battle
                : launch(
                      battle,
                      host.get(battle)!,
                      ref(self),
                      target.position,
                      roundHit(round),
                      scale,
                  );
        },
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });

    return silenceableAction(laser, "BLOCK_START");
}
