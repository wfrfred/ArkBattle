import { cpus } from "node:os";
import { parseArgs } from "node:util";
import { measureScenario, profileScenario } from "./measure.mjs";
import { battleScenarios } from "./scenarios/battle.mjs";
import { pressureScenarios } from "./scenarios/pressure.mjs";

const scenarios = [...battleScenarios, ...pressureScenarios];

const usage = `Usage: npm run bench -- [options]

  --list                     List available scenarios
  --scenario <id,id|all>     Select scenarios (default: ${scenarios[0].id})
  --ticks <n>                Override scenario's tick count
  --repeats <n>              Measured repeats (default: 3)
  --warmup <n>               Separate untimed runs (default: 1)
  --history <n>              Retained snapshots, 0 = latest only (default: 0)
  --profile <file>           Profile one scenario replay into a CPU profile (no timing report)
  --json                     Output machine-readable JSON
  --help                     Show this help
`;

function numeric(value, option, fallback, minimum) {
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(value)) throw new Error(`--${option} expects an integer >= ${minimum}`);
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < minimum) {
        throw new Error(`--${option} expects an integer >= ${minimum}`);
    }
    return number;
}

const ms = (value) => value.toFixed(3);
const mib = (value) => (value / (1024 * 1024)).toFixed(2);

function print(result) {
    const { timing, memory, gc, verification } = result;
    console.log(
        `${result.id} (${result.ticks} ticks × ${result.repeats}, history=${result.history})`,
    );
    console.log(
        `  ms/tick: mean ${ms(timing.meanMs)} | P50 ${ms(timing.p50Ms)} | P95 ${ms(timing.p95Ms)} | P99 ${ms(timing.p99Ms)}`,
    );
    console.log(
        `  Throughput: ${timing.ticksPerSecond.toFixed(1)} tick/s | retained heap Δ ${mib(memory.medianRetainedHeapDeltaBytes)} MiB | natural GC ${gc.meanCount.toFixed(1)} events / ${ms(gc.meanMs)} ms per run`,
    );
    console.log(
        `  Peak: ${verification.peak.units} units, ${verification.peak.effects} effects, ${verification.peak.projectiles} projectiles, ${verification.peak.lifetimeNodes} lifetime nodes`,
    );
    console.log(
        `  Events: ${JSON.stringify(verification.events)} | damage ${verification.damageAmount} | healing ${verification.healAmount}`,
    );
    console.log(`  Observable trace: ${verification.traceDigest}`);
}

async function main() {
    const { values } = parseArgs({
        options: {
            list: { type: "boolean" },
            scenario: { type: "string" },
            ticks: { type: "string" },
            repeats: { type: "string" },
            warmup: { type: "string" },
            history: { type: "string" },
            profile: { type: "string" },
            json: { type: "boolean" },
            help: { type: "boolean" },
        },
    });
    if (values.help) {
        console.log(usage);
        return;
    }
    if (values.list) {
        for (const scenario of scenarios) {
            console.log(`${scenario.id} (${scenario.defaultTicks} ticks): ${scenario.description}`);
        }
        return;
    }
    const requested = values.scenario ?? scenarios[0].id;
    const selected =
        requested === "all"
            ? scenarios
            : requested.split(",").map((id) => {
                  const scenario = scenarios.find((candidate) => candidate.id === id.trim());
                  if (scenario === undefined)
                      throw new Error(`Unknown scenario ${JSON.stringify(id)}; use --list.`);
                  return scenario;
              });
    const options = {
        ticks: numeric(values.ticks, "ticks", undefined, 1),
        repeats: numeric(values.repeats, "repeats", 3, 1),
        warmup: numeric(values.warmup, "warmup", 1, 0),
        history: numeric(values.history, "history", 0, 0),
    };
    const environment = {
        node: process.version,
        platform: process.platform,
        arch: process.arch,
        cpu: cpus()[0]?.model ?? null,
    };
    if (!values.json)
        console.log(
            `${environment.node} | ${environment.platform}/${environment.arch} | ${environment.cpu}`,
        );
    if (values.profile !== undefined) {
        if (selected.length !== 1) throw new Error("--profile requires exactly one scenario.");
        const profile = await profileScenario(selected[0], values.profile, options);
        if (values.json) console.log(JSON.stringify({ environment, profile }, null, 2));
        else console.log(`Profiled ${profile.id} (${profile.ticks} ticks) into ${profile.path}`);
        return;
    }
    const results = [];
    for (const scenario of selected) {
        const result = await measureScenario(scenario, options);
        results.push(result);
        if (!values.json) print(result);
    }
    if (values.json) console.log(JSON.stringify({ environment, results }, null, 2));
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
});
