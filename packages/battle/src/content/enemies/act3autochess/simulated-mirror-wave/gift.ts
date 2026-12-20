import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { forHost, install, type Definition } from "../../../../core/effect/index.js";
import * as projectile from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { deathProjectile } from "../../mechanics/death-projectile.js";
import { isRefraction } from "../../mechanics/refraction.js";
import type { Parameters } from "./parameters.js";

type Target = Unit & vitality.Vitality;

interface Shot extends tracking.FlightState {
    readonly source: Ref<Unit>;
    readonly target: Ref<Target>;
}

export function gift({ radius, bonus }: Parameters) {
    const id = "simulated-mirror-wave/resistance";
    const buff: Definition<object, Target> = {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("resistance", {
                    id: `@effect/${self.id}/resistance`,
                    group: null,
                    value: [modifier({ addition: bonus })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("resistance", `@effect/${self.id}/resistance`),
            ),
    };

    type GiftProjectile = projectile.Definition<Shot, projectile.Slowable> &
        projectile.Eliminatable["definition"];

    const definition: GiftProjectile = {
        eliminatable: true,
        target: tracking.target,
        id: "projectile_enemy_acrefd",
        onTick(battle, self) {
            const progress = tracking.advance(
                battle,
                self,
                perSecondToPerTick(4),
                projectile.resolveMoveScale(self),
                secondsToTicks(10),
            );
            battle = projectile.update(battle, ref(self), {
                position: progress.position,
                state: {
                    ...self.state,
                    elapsedTicks: progress.elapsedTicks,
                    destination: progress.destination,
                },
            });

            return progress.reason === null
                ? battle
                : projectile.remove(battle, ref(self), progress.reason);
        },
        onEnd(battle, self, reason) {
            const { target, source } = self.state;
            const receiver = target.get(battle);
            if (reason === "ELIMINATED" || receiver === undefined || !vitality.living(receiver)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target);

            return install(battle, target, buff, {
                source,
                scopes: [],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "INFINITE" },
            }).state;
        },
    };

    return deathProjectile("simulated-mirror-wave/gift", (battle, source) => {
        // removing 时宿主已进入 ENDING，此处读取离场前的折射激活状态。
        if (
            !forHost(battle, ref(source)).some(
                (effect) => isRefraction(effect) && effect.lifecycle === "ACTIVE",
            )
        ) {
            return battle;
        }

        const candidates = all(battle)
            .filter(side(source.side.value))
            .filter(vitality.living)
            .filter(isPresent)
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
            )
            .filter((target) => target.ref !== source.ref);
        const [target] = topK(
            candidates,
            1,
            (a, b) => vitality.resolveResistance(battle, a) - vitality.resolveResistance(battle, b),
        );
        if (target === undefined) {
            return battle;
        }

        const shot = projectile.initialize<Shot, projectile.Slowable, GiftProjectile>(battle, {
            move: { contributions: [] },
            definition,
            position: source.position,
            side: source.side.value,
            state: {
                source: ref(source),
                target: ref(target),
                destination: target.position,
                elapsedTicks: 0,
            },
        });

        return projectileEvent.launch(shot.state, shot.value, ref(source));
    });
}
