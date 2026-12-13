import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    optional,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { create, resetAttack } from "../../../../common/actions/attack.js";
import { contactAura } from "../../../../common/aura.js";
import { heal, wounded } from "../healing.js";
import type { Parameters } from "./parameters.js";
import type { Saria } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

function calcification(skill: Skill) {
    const debuff: Definition<object, Unit & Vitality> = {
        id: "saria/calcification",
        group: { id: "saria/calcification", type: "DEFAULT", priority: skill.artsScale },
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/calcification`;

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(
                        locomotion.hasLocomotion,
                        locomotion.setSpeedContribution({
                            id,
                            group: null,
                            value: [modifier({ finalScaler: 1 + skill.speed })],
                        }),
                    ),
                    setHook(receiving, {
                        id,
                        priority: 0,
                        accepts: (_battle, context) =>
                            context.type === "DAMAGE" &&
                            context.request.nature !== "LOSS" &&
                            context.basis.type === "ARTS",
                        invoke: (battle, _context, pending) => ({
                            state: battle,
                            value:
                                pending.type === "NORMAL"
                                    ? { ...pending, amount: pending.amount * skill.artsScale }
                                    : pending,
                        }),
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/calcification`;

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(locomotion.hasLocomotion, locomotion.removeSpeedContribution(id)),
                    removeHook(receiving, id),
                ),
            );
        },
    };

    return contactAura(
        "saria/calcification-aura",
        debuff,
        (battle, source: Saria) =>
            all(battle)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(skill.range, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(source)(battle)(target),
    );
}

export function createS3(skill: Skill, normal: string) {
    const aura = calcification(skill);
    const period = secondsToTicks(1);
    const pulse = create<Saria>({
        id: "saria/calcification-heal",
        normalAttack: true,
        applyWay: "NONE",
        hitType: null,
        period: { type: "FIXED", ticks: period },
        timing: {
            type: "FIXED",
            durationTicks: period,
            triggers: [{ type: "RELEASE", offsetTicks: 16 }],
        },
        select: (battle, host) => ({
            state: battle,
            value: wounded(battle, host.get(battle)!, skill.range).map(ref).toArray(),
        }),
        output: (battle, host, self) =>
            heal(battle, host, self, self.state.round.targets, skill.scale),
    });
    const definition: skills.Definition<object, object, Saria> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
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
            onStart(battle, host, self) {
                const activation = ref(self);
                battle = resetAttack(battle, host, pulse);

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return install(battle, host, aura, {
                    source: host,
                    scopes: [activation],
                    resistable: false,
                    durable: false,
                    enabled: true,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    };

    return { pulse, skill: definition };
}
