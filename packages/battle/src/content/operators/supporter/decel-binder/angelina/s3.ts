import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { massLoss } from "../../../../../core/effects/attribute.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { shiftable, type Shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { entryAura } from "../../../../common/aura.js";
import { volley } from "../action.js";
import { createLoop, disarm, enterMode } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Angelina } from "./unit.js";

const antiGravity = entryAura(
    "angelina/anti-gravity",
    massLoss,
    (battle, source, target): target is units.Unit & Shiftable =>
        hasSide(source) &&
        targeting.damage(source, () => true)(battle)(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        shiftable.hasShiftable(target),
);

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>, slowTicks: number) {
    const action = createLoop(skill.id, volley("projectile_aglina", slowTicks, skill.maxTargets));
    const bonus = units.compose(
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setTiles(skill.range),
    );

    const definition: Definition<object, object, Angelina> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                const activation = ref(active);
                battle = enterMode(battle, host, activation, bonus);

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = effects.install(battle, host, antiGravity, {
                    source: host,
                    scopes: [activation],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;

                return activation.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, skill.id)
                    : battle;
            },
            onEnd(battle, host) {
                const remove = units.compose(
                    offense.removeAttackContribution(skill.id),
                    setTiles(host.get(battle)!.definition.range.tiles),
                );

                return disarm(units.update(battle, host, remove), host);
            },
        },
    };

    return { action, skill: { definition } };
}
