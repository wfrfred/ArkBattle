import type { State } from "../../../../../core/battle/index.js";
import { beforeReceive } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { barrier } from "../../../../../core/effects/protection/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { groupTag } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update, setHook, removeHook } from "../../../../../core/unit/index.js";
import { ownerOf, type Owner } from "../../../common/summon-owner.js";
import type { Operator } from "../../../common/unit.js";
import type { Target } from "../action.js";
import type { Parameters } from "./parameters.js";
import { friendlyAura, interval, permanent, sanctuary } from "./aura.js";

const rhine = groupTag("rhine");

interface Recovery {
    readonly check: number;
    readonly sample: number | null;
}

function wings(
    source: Ref<Operator>,
    p: NonNullable<Parameters["recovery"]>,
): effects.Definition<Recovery, Target> {
    function refresh(battle: State, self: effects.Effect<Recovery, Target>) {
        const id = `@effect/${self.id}/recovery`;
        const target = self.ref.host.get(battle)!;
        let sample = self.state.sample;
        if (vitality.hpRatio(target) < p.threshold) {
            if (sample === null || battle.tick >= sample) {
                const amount =
                    resolveAttack(battle, source.get(battle)!) * p.ratio * (rhine(target) ? 2 : 1);
                battle = update(
                    battle,
                    self.ref.host,
                    vitality.setContribution("recoverySpeed", {
                        id,
                        group: null,
                        value: [modifier({ addition: amount })],
                    }),
                );
                sample = battle.tick + secondsToTicks(1);
            }
        } else if (sample !== null) {
            battle = update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", id),
            );
            sample = null;
        }

        return effects.setState(battle, ref(self), { sample, check: battle.tick + interval });
    }

    return {
        id: "silence-the-paradigmatic/wings",
        group: null,
        initialize: () => ({ check: 0, sample: null }),
        onEnable(battle, self) {
            if (p.maxHp > 0) {
                const multiplier = p.maxHp * (rhine(self.ref.host.get(battle)!) ? 2 : 1);
                battle = update(
                    battle,
                    self.ref.host,
                    vitality.setMaxHpContribution({
                        id: `@effect/${self.id}/hp`,
                        group: null,
                        value: [modifier({ multiplier })],
                    }),
                );
            }

            return refresh(battle, self);
        },
        onTick: (battle, self) =>
            battle.tick >= self.state.check ? refresh(battle, self) : battle,
        onDisable(battle, self) {
            battle = update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/recovery`),
            );
            battle = effects.setState(battle, ref(self), { sample: null, check: 0 });

            return update(
                battle,
                self.ref.host,
                vitality.removeMaxHpContribution(`@effect/${self.id}/hp`),
            );
        },
    };
}

interface Issued {
    readonly recipients: ReadonlySet<Owner["reference"]>;
}

function supply(
    source: Ref<Operator>,
    p: NonNullable<Parameters["barrier"]>,
): effects.Definition<Issued, Operator> {
    return {
        id: "silence-the-paradigmatic/barrier-supply",
        group: null,
        initialize: () => ({ recipients: new Set() }),
        onInstall(battle, parent) {
            const key = ref(parent);

            function grant(battle: State, host: Ref<Target>, amount: number) {
                const owner = source.get(battle),
                    current = key.get(battle),
                    target = host.get(battle);
                if (
                    !current ||
                    owner?.lifecycle !== "ACTIVE" ||
                    target?.lifecycle !== "ACTIVE" ||
                    target.vitality.health.hp - amount >=
                        p.threshold *
                            vitality.resolveMaxHp(target.definition.vitality, target.vitality)
                ) {
                    return battle;
                }

                const { reference } = ownerOf(battle, host);
                if (current.state.recipients.has(reference)) {
                    return battle;
                }

                battle = effects.setState(battle, key, {
                    recipients: new Set(current.state.recipients).add(reference),
                });
                const hp = vitality.resolveMaxHp(owner.definition.vitality, owner.vitality);

                return effects.install(
                    battle,
                    host,
                    barrier(hp * p.ratio * (rhine(target) ? 2 : 1), true, -1000),
                    { ...permanent, source, scopes: [] },
                ).state;
            }

            const monitor: effects.Definition<object, Target> = {
                id: "silence-the-paradigmatic/barrier-monitor",
                group: null,
                initialize: () => ({}),
                onEnable(battle, self) {
                    const host = self.ref.host;
                    battle = update(
                        battle,
                        host,
                        setHook(beforeReceive, {
                            id: `@effect/${self.id}/barrier`,
                            priority: 0,
                            invoke: (state, _context, pending) => ({
                                state:
                                    pending.type === "CANCELLED"
                                        ? state
                                        : grant(state, host, pending.amount),
                                value: pending,
                            }),
                        }),
                    );

                    return grant(battle, host, 0);
                },
                onDisable: (battle, self) =>
                    update(
                        battle,
                        self.ref.host,
                        removeHook(beforeReceive, `@effect/${self.id}/barrier`),
                    ),
            };

            return effects.install(
                battle,
                source,
                friendlyAura("silence-the-paradigmatic/barrier", monitor, true),
                { ...permanent, source, scopes: [key] },
            ).state;
        },
    };
}

export function enter(p: Parameters) {
    return (battle: State, host: Ref<Operator>) => {
        if (p.recovery) {
            battle = effects.install(
                battle,
                host,
                friendlyAura("silence-the-paradigmatic/recovery", wings(host, p.recovery), false),
                { ...permanent, source: host, scopes: [] },
            ).state;
        }
        if (p.shelter) {
            battle = sanctuary(battle, host, p.shelter, 1);
        }
        if (p.barrier) {
            battle = effects.install(battle, host, supply(host, p.barrier), {
                ...permanent,
                source: host,
                scopes: [],
            }).state;
        }

        return battle;
    };
}
