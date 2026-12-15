import json, glob, os, subprocess, tempfile, sys
ok = True
for tdir in sorted(glob.glob("content/*/[0-9]*")):
    tj = json.load(open(f"{tdir}/topic.json"))
    for aid in tj["activities"]:
        a = json.load(open(f"{tdir}/activities/{aid}.json"))
        for k in ("id","type","title","required","points","prompt","hints"):
            if k not in a: print("MISSING", aid, k); ok = False
        if len(a["hints"]) != 3: print("NEED 3 HINTS", aid); ok = False
        if a["type"] in ("code","fix_bug","mini_program"):
            with tempfile.TemporaryDirectory() as d:
                src = f"{d}/s.c"; open(src,"w").write(a["reference_solution"])
                r = subprocess.run(["gcc","-Wall","-o",f"{d}/s",src],capture_output=True,text=True)
                if r.returncode: print("COMPILE FAIL", aid, r.stderr); ok = False; continue
                for t in a["tests"]:
                    o = subprocess.run([f"{d}/s"],input=t["input"],capture_output=True,text=True).stdout
                    if o != t["expected_output"]: print("TEST FAIL", aid, repr(o)); ok = False
        elif a["type"] in ("quiz","predict_output"):
            if not 0 <= a["answer"] < len(a["options"]): print("BAD ANSWER", aid); ok = False
print("ALL VALID" if ok else "ISSUES FOUND")
sys.exit(0 if ok else 1)
