import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { createFear } from "../../../../../core/effects/abnormal/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { hasRoute } from "../../../../../core/unit/capability/route/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { melee } from "../../../../common/targeting.js";
import { hole } from "../../../../terrain/definition.js";
import { hasMeleeTarget } from "../../../common/attack.js";
import { strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Talulah } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

const fear = createFear(
    (battle, position) => get(battle.battlefield.map, position, hole) !== undefined,
);

export function createS1(skill: Skill) {
    const cast = createPrepared<object, { readonly activation: skills.ActivationRef }, Talulah>({
        id: "talulah/s1",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 36,
                        triggers: [{ type: "RELEASE", offsetTicks: 10 }],
                    },
                    targets: melee(battle, source, resolveRange(source), 1),
                    data: { activation: ref(active) },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const primary = round.targets[0].get(battle);
            if (primary === undefined) {
                return battle;
            }

            const tile = World.toTile(primary.position);
            const targets = all(battle)
                .filter(targeting.damage(host.get(battle)!)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter((target) => Vec2.equal(World.toTile(target.position), tile))
                .map(ref);

            return strike(
                battle,
                host,
                ref(self),
                round,
                targets,
                skill.scale,
                (state, request) => {
                    state = damage.deal(state, request).state;
                    const victim = request.target.get(state);
                    if (!victim || !living(victim) || !hasRoute(victim)) {
                        return state;
                    }

                    return effects.install(state, ref(victim), fear, {
                        source: host,
                        scopes: [],
                        expiration: effects.duration(skill.fearTicks),
                        enabled: true,
                        resistable: true,
                        durable: false,
                    }).state;
                },
            );
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });

    const definition: skills.Definition<object, object, Talulah> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => hasMeleeTarget(battle, host.get(battle)!),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(self), cast, "INTERRUPTED");
            },
            onEnd: (battle, host, self) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                ),
        },
    };

    return { cast, skill: definition };
}
