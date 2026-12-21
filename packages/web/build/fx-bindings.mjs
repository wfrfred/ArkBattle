import { readBindingTable } from "./local-assets.mjs";

function table(entries) {
    const pairs = entries.filter(([, value]) => value !== undefined);
    return pairs.length ? Object.fromEntries(pairs) : undefined;
}

function compact(fields) {
    return table(Object.entries(fields));
}

function collect(entries, select) {
    if (!entries) return;
    const result = entries.flatMap(select);
    return result.length ? result : undefined;
}

function compileUnit(unit, animation, select) {
    function cast(ability) {
        return collect(ability?.effects, (row) => {
            if (row.component || row.convertCastEndToAttachFinish || row.activeMode != null) {
                return [];
            }
            return (row.cast ?? []).flatMap((option) => {
                const { prefab, startEvent, endEvent, oneshot, ...conditions } = option;
                if (!prefab || Object.keys(conditions).length || typeof oneshot !== "boolean")
                    return [];
                if (startEvent !== "ON_CAST_START" && startEvent !== "ON_SPELL_ON") return [];
                if (endEvent !== "ON_CAST_END") return [];
                const effect = select(prefab);
                return effect ? [{ ...effect, startEvent, oneshot }] : [];
            });
        });
    }

    function actions(entries) {
        return table(Object.entries(entries ?? {}).map(([id, ability]) => [id, cast(ability)]));
    }

    function mode(data) {
        const { attack } = data;
        return compact({
            attack: cast(attack),
            actions: actions(data.actions ?? attack?.byAction),
            variants: actions(data.variants ?? attack?.byVariant),
        });
    }

    function ownerBuffs(row, field) {
        return (row.buffs ?? []).flatMap((buff) => {
            if (buff.source !== "overrideEffectKey" || !buff.field.startsWith(field + "["))
                return [];
            return select(buff.prefab) ?? [];
        });
    }

    function sustainedEffects(ability, wrapped = false) {
        const effects = (ability.effects ?? []).flatMap((row) => {
            if (
                row.component === "BuffDuringSkill" ||
                (row.component === "ActiveBuffAbility" && !row.hasSelector) ||
                (row.component === "PassiveBuffAbility" && wrapped)
            ) {
                return ownerBuffs(row, "_buffs");
            }
            if (!row.component?.endsWith("AuraAbility")) return [];
            // Aura effects and passive buffs belong to the caster. _buffs belong to recipients.
            return [
                ...(row.aura ?? []).flatMap((prefab) => select(prefab) ?? []),
                ...ownerBuffs(row, "_passiveBuffs"),
            ];
        });
        const wrapper = ability.group === "ActiveAbilityWrapper";
        if (wrapper || ability.group === "AbilityParallelGroup") {
            for (const child of ability.children) {
                if (!child.trigger) effects.push(...sustainedEffects(child, wrapped || wrapper));
            }
        }
        return effects;
    }

    function skill(id, data) {
        const pose = animation?.poses?.skills?.[id];
        const program = animation?.animations?.skills?.[id];
        const replacement = program?.attack !== undefined;
        const sustained = sustainedEffects(data);
        return compact({
            pose: pose && compact(pose),
            attack: replacement ? (cast(data) ?? []) : undefined,
            cast: replacement ? undefined : cast(data),
            sustained: sustained.length ? sustained : undefined,
        });
    }

    return compact({
        default: unit.default,
        modes: table(Object.entries(unit.modes ?? {}).map(([key, data]) => [key, mode(data)])),
        skills: table(Object.entries(unit.skills ?? {}).map(([id, data]) => [id, skill(id, data)])),
    });
}

export function compileFxBindings(bindingsRoot, selectPrefab) {
    const bindings = new Map();
    const mounts = readBindingTable(bindingsRoot, "fx-bindings/mounts.json");
    if (!mounts) return bindings;
    const animations = readBindingTable(bindingsRoot, "spine-bindings/operators.json");
    function select(prefab) {
        const mount = mounts[prefab];
        if (mount && mount.spawn !== "CAMERA" && selectPrefab(prefab)) {
            return { prefab, mount };
        }
    }
    for (const group of ["operators", "enemies"]) {
        const units = readBindingTable(bindingsRoot, `fx-bindings/${group}.json`);
        for (const [id, unit] of Object.entries(units ?? {})) {
            if (!/^[a-z0-9_]+$/i.test(id)) continue;
            let available = false;
            const binding = compileUnit(unit, animations?.[id], (prefab) => {
                const effect = select(prefab);
                if (effect) available = true;
                return effect;
            });
            if (available) bindings.set(`bindings/${id}.json`, binding);
        }
    }
    return bindings;
}
