import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { forceDisarm } from "../../../../../core/effects/abnormal/index.js";
import { massLoss } from "../../../../../core/effects/attribute.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import { shiftable, type Shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../../core/unit/index.js";
import { create as attack, resetAttack } from "../../../../common/actions/attack.js";
import { entryAura } from "../../../../common/aura.js";
import { volley } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Angelina } from "./unit.js";

const beginTicks = 15;
const loopTicks = 14;
const releaseFrame = 7;
const idleMode: effects.Definition<object, units.Unit> = {
    id: "angelina/idle",
    group: null,
    initialize: () => ({}),
};
const idle = effects.composeEffect(idleMode, [forceDisarm]);

function disarm(battle: BattleState, host: Ref<units.Unit>) {
    const current = host.get(battle);
    if (
        current?.lifecycle !== "ACTIVE" ||
        !skills.hasSkill(current) ||
        current.skill.activation?.lifecycle === "ACTIVE"
    ) {
        return battle;
    }

    return effects.install(battle, host, idle, {
        source: host,
        scopes: [],
        enabled: true,
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

export const idleHooks = Hooks.empty().set(units.entered, {
    id: idle.id,
    priority: 0,
    invoke: (battle, self) => ({ state: disarm(battle, ref(self)), value: undefined }),
});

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

export function mode(skill: Exclude<Parameters["skill"], { type: "S1" }>, slowTicks: number) {
    const shots =
        skill.type === "S2"
            ? volley({ id: "projectile_aglina_s2", warmupTicks: 0, flightTicks: 6 }, slowTicks, 1)
            : volley("projectile_aglina", slowTicks, skill.maxTargets);
    const action = attack<Angelina>({
        id: skill.id,
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing(battle, host) {
            const owner = host.get(battle)!;
            const elapsed = battle.tick - owner.skill.activation!.startedAtTick - beginTicks;
            const next =
                (releaseFrame - (elapsed % loopTicks) + loopTicks) % loopTicks || loopTicks;
            const durationTicks = Math.max(1, roundToEven(actions.resolveAttackPeriod(owner)));

            return {
                type: "FIXED",
                durationTicks,
                triggers: [{ type: "RELEASE", offsetTicks: Math.min(next, durationTicks) }],
            };
        },
        ...shots,
    });
    const start =
        skill.type === "S2"
            ? units.compose(
                  actions.setIntervalContribution({
                      id: skill.id,
                      group: null,
                      value: [modifier({ finalScaler: skill.intervalScale })],
                  }),
                  units.setHook(sourceOutput, {
                      id: skill.id,
                      priority: 0,
                      invoke: (state, _context, amount) => ({
                          state,
                          value: amount * skill.damageScale,
                      }),
                  }),
              )
            : units.compose(
                  offense.setAttackContribution({
                      id: skill.id,
                      group: null,
                      value: [modifier({ multiplier: skill.attack })],
                  }),
                  setTiles(skill.range),
              );

    const definition: skills.Definition<object, object, Angelina> = {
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
                const previous = effects
                    .forHost(battle, host)
                    .find((item) => item.definition === idle);
                if (previous !== undefined) {
                    battle = effects.remove(battle, ref(previous));
                }
                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = units.update(battle, host, start);

                if (skill.type === "S3" && ref(active).get(battle)?.lifecycle === "ACTIVE") {
                    battle = effects.install(battle, host, antiGravity, {
                        source: host,
                        scopes: [ref(active)],
                        enabled: true,
                        resistable: false,
                        durable: false,
                        expiration: { type: "INFINITE" },
                    }).state;
                }

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, action)
                    : battle;
            },
            onEnd(battle, host) {
                const owner = host.get(battle)!;
                battle =
                    skill.type === "S2"
                        ? units.update(
                              battle,
                              host,
                              units.compose(
                                  actions.removeIntervalContribution(skill.id),
                                  units.removeHook(sourceOutput, skill.id),
                              ),
                          )
                        : units.update(
                              battle,
                              host,
                              units.compose(
                                  offense.removeAttackContribution(skill.id),
                                  setTiles(owner.definition.range.tiles),
                              ),
                          );

                return disarm(battle, host);
            },
        },
    };

    return {
        action: {
            definitions: [action],
            select: (state: BattleState, self: Angelina) => {
                const active = self.skill.activation;

                return {
                    state,
                    value:
                        active?.lifecycle === "ACTIVE" &&
                        state.tick >= active.startedAtTick + beginTicks
                            ? [action.id]
                            : [],
                };
            },
        },
        skill: { definition },
    };
}
