import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import {
    composeEffect,
    forHost,
    install,
    ref as effectRef,
    setEnabled,
    type Definition,
} from "../../../../../core/effect/index.js";
import { disarm } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, optional, ref, update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const id = "aurora/cryogenic-rest";

export function hooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const { recoveryRatio, spRatio } = talent;
    const definition = composeEffect(
        {
            id,
            group: null,
            initialize: () => ({}),
            onEnable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    optional(
                        vitality.hasVitality,
                        vitality.setContribution("recoveryRatio", {
                            id,
                            group: null,
                            value: [modifier({ addition: recoveryRatio })],
                        }),
                    ),
                ),
            onDisable: (battle, self) =>
                update(
                    battle,
                    self.ref.host,
                    optional(
                        vitality.hasVitality,
                        vitality.removeContribution("recoveryRatio", id),
                    ),
                ),
        } satisfies Definition<object, Unit>,
        [disarm],
    );

    function eligible(battle: BattleState, self: Unit & skills.SkillCapability): boolean {
        return (
            self.lifecycle === "ACTIVE" &&
            self.skill.activation?.lifecycle !== "ACTIVE" &&
            skills.hasSp(self) &&
            self.skill.sp.value <= skills.resolveSpCapacity(battle, self) * spRatio
        );
    }

    function sync(battle: BattleState, host: Ref<Unit & skills.SkillCapability>): BattleState {
        const self = host.get(battle);
        const effect = forHost(battle, host).find(
            (candidate) => candidate.definition === definition,
        );

        return self !== undefined && effect !== undefined
            ? setEnabled(battle, effectRef(effect), eligible(battle, self))
            : battle;
    }

    const refresh = {
        id,
        priority: 0,
        invoke(
            battle: BattleState,
            { host }: { readonly host: Ref<Unit & skills.SkillCapability> },
        ) {
            return { state: sync(battle, host), value: undefined };
        },
    };

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                return {
                    state: skills.hasSkill(self)
                        ? install(battle, ref(self), definition, {
                              source: ref(self),
                              scopes: [],
                              enabled: eligible(battle, self),
                              resistable: false,
                              durable: false,
                              expiration: { type: "INFINITE" },
                          }).state
                        : battle,
                    value: undefined,
                };
            },
        })
        .set(skills.spRecovered, refresh)
        .set(skills.spPaid, refresh)
        .set(skills.spModified, refresh)
        .set(skills.activationStarted, refresh)
        .set(skills.activationEnded, refresh);
}
