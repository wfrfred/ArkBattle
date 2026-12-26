import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { definition, impact, type Swing, type Hit } from "../action.js";
import { timing, swordTargets } from "./attack.js";
import type { RefreshContacts } from "./module.js";
import type { Parameters } from "./parameters.js";
import type { Qiubai } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Host = Unit & actions.ActionCapability;

function acceleration(skill: Skill): effects.StackDefinition<object, Host> {
    const id = "qiubai/snow-speed";

    function apply(battle: BattleState, self: effects.StackEffect<object, Host>) {
        return update(
            battle,
            self.ref.host,
            actions.setSpeedContribution({
                id: `@effect/${self.id}/speed`,
                group: null,
                value: [modifier({ addition: skill.speed * self.stackCount })],
            }),
        );
    }

    return {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: skill.limit,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: (battle, self) =>
            self.lifecycle === "ACTIVE" ? apply(battle, self) : battle,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`@effect/${self.id}/speed`),
            ),
    };
}

export function createS3(skill: Skill, refresh: RefreshContacts) {
    const speed = acceleration(skill);
    const base = definition<Qiubai, Swing & { readonly active: skills.ActivationRef }, Hit>({
        id: "qiubai/snow",
        type: "ARTS",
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
                    targets: swordTargets(battle, source, resolveRange(source), ["GROUND", "AIR"])
                        .take(3)
                        .toArray(),
                    timing: {
                        ...timing,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: 13 }],
                    },
                    data: { way: "RANGED", scale: 1, active: ref(active) },
                },
            };
        },
        sample: (battle, _swing, hit) => ({ state: battle, value: hit }),
        impact,
        launch: singleTarget.create<Qiubai, Hit>(
            {
                id: "projectile_chr_qiubai_s3",
                speedPerSecond: 10,
                lifetimeTicks: secondsToTicks(10),
            },
            impact,
        ),
    });
    const attack = createPrepared({
        ...base,
        applyWay: "RANGED",
        onEnd(battle, host, self, _action, end) {
            const { active } = self.state.round.data;

            return end.type === "FINISHED" && active.get(battle)?.lifecycle === "ACTIVE"
                ? effects.install(battle, host, speed, {
                      stackCount: 1,
                      source: host,
                      scopes: [active],
                      expiration: { type: "INFINITE" },
                      enabled: true,
                      resistable: false,
                      durable: false,
                  }).state
                : battle;
        },
    });
    const bonus = compose(
        setTiles(skill.range),
        offense.setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
    );
    const selected: skills.Definition<object, object, Qiubai> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) =>
                refresh(resetAttack(update(battle, host, bonus), host, attack), host),
            onEnd(battle, host) {
                const clear = compose(
                    setTiles(host.get(battle)!.definition.range.tiles),
                    offense.removeAttackContribution(skill.id),
                );

                return refresh(
                    resetAttack(update(battle, host, clear), host, "normal-attack"),
                    host,
                );
            },
        },
    };

    return { attack, skill: selected };
}
