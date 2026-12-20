import type { State as BattleState } from "../../../../core/battle/index.js";
import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import {
    composeEffect,
    forHost,
    install,
    setState,
    type Definition,
} from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import * as route from "../../../../core/unit/capability/route/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { circle } from "../../common/aura.js";
import * as elemental from "../../common/elemental-damage.js";
import type { Parameters } from "./parameters.js";

const modeId = "nucleus-broodling/combat";

export function awake(battle: BattleState, self: Unit) {
    return forHost(battle, ref(self)).some(
        (e) => e.definition.id === modeId && e.lifecycle === "ACTIVE",
    );
}

export function awakening({ radius, intervalTicks, neuralRatio, moveBonus }: Parameters) {
    const neural: Definition<PeriodicTimer, Unit & Vitality> = {
        id: "nucleus-broodling/neural",
        group: { id: "nucleus-broodling/neural", type: "DEFAULT", priority: 0 },
        initialize: () => periodic(intervalTicks),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = setState(battle, ref(self), timer);
            const source = self.source?.get(battle);

            return triggered && source?.lifecycle === "ACTIVE" && hasOffense(source)
                ? elemental.deal(
                      battle,
                      self.source,
                      self.ref.host,
                      "NEURAL",
                      resolveAttack(battle, source) * neuralRatio,
                  )
                : battle;
        },
    };
    const aura = contactAura(
        "nucleus-broodling/aura",
        neural,
        circle(radius),
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(source)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );
    const speed: Definition<object, Unit & locomotion.Locomotion & Sided> = {
        id: modeId,
        group: { id: modeId, type: "UNIQUE" },
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/speed`,
                    group: null,
                    value: [modifier({ multiplier: moveBonus })],
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };

    const mode = composeEffect(speed, [aura]);

    return Hooks.empty().set(receiving, {
        id: modeId,
        priority: 0,
        accepts: (_battle, context) => context.type === "DAMAGE",
        invoke(battle, { request }, value) {
            const unit = request.target.get(battle);
            if (
                unit !== undefined &&
                hasSide(unit) &&
                locomotion.hasLocomotion(unit) &&
                !awake(battle, unit)
            ) {
                const host = ref(unit);
                battle = install(battle, host, mode, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                }).state;
                const active = host.get(battle);
                if (active !== undefined && route.hasRoute(active) && awake(battle, active)) {
                    battle = update(
                        battle,
                        ref(active),
                        route.skipWait(ref(route.activeContext(active))),
                    );
                }
            }

            return { state: battle, value };
        },
    });
}
