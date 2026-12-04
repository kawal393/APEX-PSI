#!/usr/bin/env python3
"""Agent Run Envelope — full regression runner (v0.1 + v0.2 + v0.3).

Runs every check suite in order and writes a single report:

  1. v0.1 demo (in a /tmp copy, so the recorded v0.1 demo-out/ is not
     overwritten): three cases + tamper check + gate unit checks,
     all against the public door.
  2. v0.2 Ed25519 interop (Python <-> Node/OpenSSL), offline.
  3. v0.2 signature gate, 12 checks incl. the SG-013 regression
     (nested expiry conflict -> DENY / EXPIRY_CONFLICT), offline.
  4. v0.3 signed registries, 14 checks, offline.
  5. v0.3 batched metering, 7 checks, offline (fake door).
  6. langchain-apex-psi package tests (5 pre-existing + 4 gated),
     offline, in the langchain-hf venv.
  7. v0.3 wall demo, live: LangChain GatedActionTool through the
     v0.3 gateway; ALLOW executes + seals, DENY blocks before
     execution + seals the denial; independent verification;
     batched metering reconciled.

Usage: python3 run_all_checks.py [--skip-live]
Writes regression-out/REGRESSION-REPORT.md; exit 0 iff all suites pass.
"""
import pathlib, shutil, subprocess, sys, time

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent
LC = pathlib.Path.home() / "workspace" / "langchain-hf"
VENV_PY = str(LC / ".venv" / "bin" / "python")
OUT = HERE / "regression-out"
OUT.mkdir(exist_ok=True)


def run(name, cmd, cwd, timeout=900):
    print(f"\n=== {name} ===", flush=True)
    t0 = time.time()
    try:
        proc = subprocess.run(cmd, cwd=str(cwd), capture_output=True,
                              text=True, timeout=timeout)
        tail = (proc.stdout + proc.stderr).strip().splitlines()
        ok = proc.returncode == 0
        rc = proc.returncode
    except subprocess.TimeoutExpired:
        tail, ok, rc = [f"TIMEOUT after {timeout}s"], False, "timeout"
    dt = time.time() - t0
    for line in tail[-6:]:
        print("   ", line)
    print(f"--- {'PASS' if ok else 'FAIL'} ({dt:.0f}s)")
    return {"name": name, "ok": ok, "rc": rc, "seconds": round(dt),
            "tail": tail[-8:]}


def main():
    skip_live = "--skip-live" in sys.argv
    results = []

    # 1. v0.1 demo in a throwaway copy (keeps the recorded outputs intact)
    tmp = pathlib.Path("/tmp/v01-regression")
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir(parents=True)
    for f in ("envelope.py", "demo.py", "envelope.schema.json", "revocations.json"):
        shutil.copy(ROOT / f, tmp / f)
    results.append(run("v0.1 demo (3 cases + tamper + gate units)",
                       [sys.executable, "demo.py"], tmp))

    # 2-3. v0.2 offline suites
    results.append(run("v0.2 Ed25519 interop",
                       [sys.executable, "test_ed25519_interop.py"], ROOT / "v0.2"))
    results.append(run("v0.2 signature gate (12/12, incl. SG-013 regression)",
                       [sys.executable, "test_signature_gate.py"], ROOT / "v0.2"))

    # 4-5. v0.3 offline suites
    results.append(run("v0.3 signed registries (14 checks)",
                       [sys.executable, "test_signed_registries.py"], HERE))
    results.append(run("v0.3 batched metering (7 checks)",
                       [sys.executable, "test_batching.py"], HERE))

    # 6. langchain package tests
    results.append(run("langchain-apex-psi package tests (9)",
                       [VENV_PY, "-m", "pytest", "tests", "-q"],
                       LC / "langchain-apex-psi"))

    # 7. the wall, live
    if skip_live:
        print("\n=== v0.3 wall demo — SKIPPED (--skip-live) ===")
    else:
        results.append(run("v0.3 wall demo (live door, LangChain wiring)",
                           [VENV_PY, "demo_wall.py"], HERE))

    passed = sum(1 for r in results if r["ok"])
    lines = ["# REGRESSION REPORT — Agent Run Envelope (v0.1 + v0.2 + v0.3)",
             "",
             f"Run: {time.strftime('%Y-%m-%d %H:%M:%S %Z')}",
             f"Suites passed: {passed}/{len(results)}",
             ""]
    for r in results:
        lines.append(f"## {'PASS' if r['ok'] else 'FAIL'} — {r['name']} "
                     f"(exit {r['rc']}, {r['seconds']}s)")
        lines.append("")
        lines.append("```")
        lines.extend(r["tail"])
        lines.append("```")
        lines.append("")
    report = "\n".join(lines)
    (OUT / "REGRESSION-REPORT.md").write_text(report)
    print(f"\nREGRESSION: {passed}/{len(results)} suites passed -> "
          f"{OUT / 'REGRESSION-REPORT.md'}")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
