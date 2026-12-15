import json, glob, os, subprocess, tempfile, sys
from shutil import which

def find_gcc():
    if os.name == "nt":
        vcvars = r"C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
        cl_candidates = (
            r"C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\VC\Tools\MSVC\14.52.37025\bin\Hostx64\x64\cl.exe",
            r"C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\VC\Tools\MSVC\14.52.37025\bin\Hostx86\x64\cl.exe",
        )
        if os.path.isfile(vcvars):
            for cl in cl_candidates:
                if os.path.isfile(cl):
                    return ("msvc", cl, vcvars)
    for name in ("gcc", "clang"):
        found = which(name)
        if found:
            return ("gcc", found)
    if os.name == "nt":
        for candidate in (
            r"C:\msys64\ucrt64\bin\gcc.exe",
            r"C:\msys64\mingw64\bin\gcc.exe",
            r"C:\mingw64\bin\gcc.exe",
        ):
            if os.path.isfile(candidate):
                return ("gcc", candidate)
    print("No C compiler found (looked for gcc and clang)")
    sys.exit(1)

compiler = find_gcc()
exe_suffix = ".exe" if os.name == "nt" else ""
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
                exe = f"{d}/s{exe_suffix}"
                if compiler[0] == "msvc":
                    r = subprocess.run(
                        f'call "{compiler[2]}" && "{compiler[1]}" /nologo /W3 /Fe"{exe}" "{src}"',
                        shell=True,
                        capture_output=True,
                        text=True,
                    )
                else:
                    r = subprocess.run([compiler[1],"-Wall","-o",exe,src],capture_output=True,text=True)
                if r.returncode: print("COMPILE FAIL", aid, r.stderr); ok = False; continue
                for t in a["tests"]:
                    o = subprocess.run([exe],input=t["input"],capture_output=True,text=True).stdout
                    if o != t["expected_output"]: print("TEST FAIL", aid, repr(o)); ok = False
        elif a["type"] in ("quiz","predict_output"):
            if not 0 <= a["answer"] < len(a["options"]): print("BAD ANSWER", aid); ok = False
print("ALL VALID" if ok else "ISSUES FOUND")
sys.exit(0 if ok else 1)
