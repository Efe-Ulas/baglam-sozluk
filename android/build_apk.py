"""Compile, align, sign, and verify release Android APK (dist/BaglamSozluk.apk) using official Android SDK tools."""
import glob
import os
import shutil
import subprocess
import sys
import zipfile

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS_ROOT = os.environ.get(
    "BAGLAM_ANDROID_TOOLS",
    os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "BaglamAndroidTools"),
)


def find_jdk_bin():
    candidates = [
        os.environ.get("JAVA_HOME", ""),
        *glob.glob(os.path.join(TOOLS_ROOT, "jdk*")),
        *glob.glob(r"C:\Program Files\Eclipse Adoptium\jdk*"),
        *glob.glob(r"C:\Program Files\Java\jdk*"),
        *glob.glob(r"C:\Program Files\Microsoft\jdk*"),
    ]
    for c in candidates:
        if c and os.path.exists(os.path.join(c, "bin", "javac.exe")):
            return os.path.join(c, "bin")
    raise RuntimeError("JDK 17+ (javac.exe) bulunamadı. Önce scripts/setup_android_tools.py çalıştırın.")


def find_android_sdk():
    candidates = [
        os.environ.get("ANDROID_HOME", ""),
        os.environ.get("ANDROID_SDK_ROOT", ""),
        os.path.join(TOOLS_ROOT, "sdk"),
        os.path.join(os.environ.get("LOCALAPPDATA", ""), "Android", "Sdk"),
    ]
    for c in candidates:
        if c and os.path.isdir(os.path.join(c, "platforms")) and os.path.isdir(os.path.join(c, "build-tools")):
            return c
    raise RuntimeError("Android SDK bulunamadı. Önce scripts/setup_android_tools.py çalıştırın.")


def run(cmd, env=None, cwd=None):
    print(">>", " ".join(cmd))
    subprocess.check_call(cmd, env=env, cwd=cwd)


def main():
    jdk_bin = find_jdk_bin()
    sdk_root = find_android_sdk()

    env = os.environ.copy()
    env["JAVA_HOME"] = os.path.dirname(jdk_bin)
    env["PATH"] = jdk_bin + os.pathsep + env.get("PATH", "")

    platforms = sorted(glob.glob(os.path.join(sdk_root, "platforms", "android-*")))
    build_tools = sorted(glob.glob(os.path.join(sdk_root, "build-tools", "*")))
    if not platforms or not build_tools:
        raise RuntimeError("Android platforms veya build-tools eksik!")

    android_jar_src = os.path.join(platforms[-1], "android.jar")
    bt_dir = build_tools[-1]

    aapt2 = os.path.join(bt_dir, "aapt2.exe")
    d8 = os.path.join(bt_dir, "d8.bat")
    zipalign = os.path.join(bt_dir, "zipalign.exe")
    apksigner = os.path.join(bt_dir, "apksigner.bat")
    javac = os.path.join(jdk_bin, "javac.exe")
    keytool = os.path.join(jdk_bin, "keytool.exe")

    print("JDK:", jdk_bin)
    print("SDK:", sdk_root)
    print("Build-tools:", bt_dir)

    build_rel = os.path.join("build", "android")
    build_abs = os.path.join(BASE_DIR, build_rel)
    dist_abs = os.path.join(BASE_DIR, "dist")

    if os.path.exists(build_abs):
        shutil.rmtree(build_abs)
    os.makedirs(build_abs, exist_ok=True)
    os.makedirs(dist_abs, exist_ok=True)

    # Copy android.jar locally so all paths passed to aapt2/d8/apksigner are pure ASCII relative paths
    android_jar_rel = os.path.join(build_rel, "android.jar")
    shutil.copy2(android_jar_src, os.path.join(BASE_DIR, android_jar_rel))

    # 1. Copy web app into build/android/assets/web
    assets_rel = os.path.join(build_rel, "assets")
    shutil.copytree(os.path.join(BASE_DIR, "web"), os.path.join(BASE_DIR, assets_rel, "web"))

    # 2. Compile Android resources with aapt2 (using ASCII relative paths)
    res_zip_rel = os.path.join(build_rel, "res_compiled.zip")
    run([aapt2, "compile", "--dir", os.path.join("android", "res"), "-o", res_zip_rel], env=env, cwd=BASE_DIR)

    # 3. Link resources + manifest + assets -> unsigned.apk + generated R.java
    gen_rel = os.path.join(build_rel, "gen")
    os.makedirs(os.path.join(BASE_DIR, gen_rel), exist_ok=True)
    unsigned_rel = os.path.join(build_rel, "unsigned.apk")
    run([
        aapt2, "link",
        "-o", unsigned_rel,
        "-I", android_jar_rel,
        "--manifest", os.path.join("android", "AndroidManifest.xml"),
        "-A", assets_rel,
        "--java", gen_rel,
        "--min-sdk-version", "24",
        "--target-sdk-version", "34",
        "--version-code", "5",
        "--version-name", "1.3.0",
        "-R", res_zip_rel,
        "--auto-add-overlay",
    ], env=env, cwd=BASE_DIR)

    # 4. Compile Java sources -> .class
    classes_rel = os.path.join(build_rel, "classes")
    os.makedirs(os.path.join(BASE_DIR, classes_rel), exist_ok=True)
    java_files = [
        os.path.relpath(p, BASE_DIR)
        for p in (
            glob.glob(os.path.join(BASE_DIR, gen_rel, "**", "*.java"), recursive=True)
            + glob.glob(os.path.join(BASE_DIR, "android", "java", "**", "*.java"), recursive=True)
        )
    ]
    run([
        javac,
        "-encoding", "UTF-8",
        "-source", "1.8",
        "-target", "1.8",
        "-Xlint:-options",
        "-cp", android_jar_rel,
        "-d", classes_rel,
        *java_files,
    ], env=env, cwd=BASE_DIR)

    # 5. Convert .class -> classes.dex with d8
    dex_rel = os.path.join(build_rel, "dex")
    os.makedirs(os.path.join(BASE_DIR, dex_rel), exist_ok=True)
    class_files = [
        os.path.relpath(p, BASE_DIR)
        for p in glob.glob(os.path.join(BASE_DIR, classes_rel, "**", "*.class"), recursive=True)
    ]
    run([
        d8,
        "--min-api", "24",
        "--lib", android_jar_rel,
        "--output", dex_rel,
        *class_files,
    ], env=env, cwd=BASE_DIR)

    # 6. Repack cleanly with classes.dex (no 0x08 data descriptors; resources.arsc & PNGs stored uncompressed)
    unsigned_abs = os.path.join(BASE_DIR, unsigned_rel)
    repacked_rel = os.path.join(build_rel, "repacked.apk")
    repacked_abs = os.path.join(BASE_DIR, repacked_rel)
    dex_abs = os.path.join(BASE_DIR, dex_rel, "classes.dex")
    with zipfile.ZipFile(unsigned_abs, "r") as zin, zipfile.ZipFile(repacked_abs, "w") as zout:
        for info in zin.infolist():
            data = zin.read(info.filename)
            keep_stored = (
                info.filename == "resources.arsc"
                or info.filename.lower().endswith(".png")
                or info.compress_type == zipfile.ZIP_STORED
            )
            comp = zipfile.ZIP_STORED if keep_stored else zipfile.ZIP_DEFLATED
            zout.writestr(info.filename, data, compress_type=comp)
        zout.write(dex_abs, "classes.dex", compress_type=zipfile.ZIP_DEFLATED)

    # 7. Zipalign (4-byte page alignment)
    aligned_rel = os.path.join(build_rel, "aligned.apk")
    run([zipalign, "-f", "-p", "4", repacked_rel, aligned_rel], env=env, cwd=BASE_DIR)

    # 8. Generate release keystore if missing
    ks_rel = os.path.join("android", "baglamsozluk.jks")
    if not os.path.exists(os.path.join(BASE_DIR, ks_rel)):
        run([
            keytool, "-genkeypair",
            "-keystore", ks_rel,
            "-alias", "baglam",
            "-keyalg", "RSA",
            "-keysize", "2048",
            "-validity", "10000",
            "-storepass", "baglam2026",
            "-keypass", "baglam2026",
            "-dname", "CN=BaglamSozluk, O=BaglamSozluk, L=Istanbul, C=TR",
        ], env=env, cwd=BASE_DIR)

    # 9. Sign APK (v1 + v2 + v3 signatures for maximum compatibility)
    final_rel = os.path.join("dist", "BaglamSozluk.apk")
    run([
        apksigner, "sign",
        "--v1-signing-enabled", "true",
        "--v2-signing-enabled", "true",
        "--v3-signing-enabled", "true",
        "--ks", ks_rel,
        "--ks-key-alias", "baglam",
        "--ks-pass", "pass:baglam2026",
        "--key-pass", "pass:baglam2026",
        "--out", final_rel,
        aligned_rel,
    ], env=env, cwd=BASE_DIR)

    # 10. Verify APK signature
    run([apksigner, "verify", "--verbose", final_rel], env=env, cwd=BASE_DIR)

    # Clean up copied android.jar from build folder
    try:
        os.remove(os.path.join(BASE_DIR, android_jar_rel))
    except OSError:
        pass

    final_abs = os.path.join(BASE_DIR, final_rel)
    kb = os.path.getsize(final_abs) / 1024.0
    print(f"\nSUCCESS: {final_abs} ({kb:.1f} KB)")


if __name__ == "__main__":
    main()
