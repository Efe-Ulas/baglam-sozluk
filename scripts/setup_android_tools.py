"""Download and set up minimal portable OpenJDK 17 + Android SDK (platforms;android-34 + build-tools;34.0.0)."""
import glob
import os
import shutil
import subprocess
import urllib.request
import zipfile

TOOLS_ROOT = os.environ.get(
    "BAGLAM_ANDROID_TOOLS",
    os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "BaglamAndroidTools"),
)
SDK_ROOT = os.path.join(TOOLS_ROOT, "sdk")

JDK_URL = "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse"
CMDLINETOOLS_URL = "https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip"


def download_file(url: str, dest: str):
    if os.path.exists(dest) and os.path.getsize(dest) > 1024 * 1024:
        print(f"Already downloaded: {dest}")
        return
    print(f"Downloading {url} -> {dest}")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=180) as resp, open(dest, "wb") as out:
        total = int(resp.headers.get("Content-Length", "0") or "0")
        done = 0
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            out.write(chunk)
            done += len(chunk)
            if total and done % (10 * 1024 * 1024) < 1024 * 256:
                print(f"  {done / (1024*1024):.1f} / {total / (1024*1024):.1f} MB")
    print(f"Downloaded: {dest} ({os.path.getsize(dest)/(1024*1024):.1f} MB)")


def ensure_jdk() -> str:
    existing = glob.glob(os.path.join(TOOLS_ROOT, "jdk*"))
    for d in existing:
        if os.path.exists(os.path.join(d, "bin", "javac.exe")):
            print("JDK already ready:", d)
            return d

    os.makedirs(TOOLS_ROOT, exist_ok=True)
    jdk_zip = os.path.join(TOOLS_ROOT, "jdk17.zip")
    download_file(JDK_URL, jdk_zip)
    print("Extracting JDK 17...")
    with zipfile.ZipFile(jdk_zip, "r") as zf:
        zf.extractall(TOOLS_ROOT)
    try:
        os.remove(jdk_zip)
    except OSError:
        pass

    for d in glob.glob(os.path.join(TOOLS_ROOT, "jdk*")):
        if os.path.exists(os.path.join(d, "bin", "javac.exe")):
            print("JDK ready:", d)
            return d
    raise RuntimeError("JDK extraction failed")


def extract_zip_long(zip_path: str, target_dir: str):
    """Extract zip safely on Windows even when paths exceed 260 chars."""
    abs_target = os.path.abspath(target_dir)
    with zipfile.ZipFile(zip_path, "r") as zf:
        for member in zf.infolist():
            rel = member.filename.replace("/", os.sep).lstrip(os.sep)
            if not rel:
                continue
            dest = os.path.join(abs_target, rel)
            long_dest = "\\\\?\\" + dest if os.name == "nt" and not dest.startswith("\\\\?\\") else dest
            if member.is_dir():
                os.makedirs(long_dest, exist_ok=True)
            else:
                os.makedirs(os.path.dirname(long_dest), exist_ok=True)
                with zf.open(member, "r") as src, open(long_dest, "wb") as dst:
                    shutil.copyfileobj(src, dst)


def ensure_android_sdk(jdk_home: str):
    aapt2 = os.path.join(SDK_ROOT, "build-tools", "34.0.0", "aapt2.exe")
    android_jar = os.path.join(SDK_ROOT, "platforms", "android-34", "android.jar")
    if os.path.exists(aapt2) and os.path.exists(android_jar):
        print("Android SDK already ready:", SDK_ROOT)
        return

    os.makedirs(SDK_ROOT, exist_ok=True)
    latest_dir = os.path.join(SDK_ROOT, "cmdline-tools", "latest")
    sdkmanager = os.path.join(latest_dir, "bin", "sdkmanager.bat")

    if not os.path.exists(sdkmanager):
        zip_path = os.path.join(TOOLS_ROOT, "cmdline-tools.zip")
        download_file(CMDLINETOOLS_URL, zip_path)
        ct_parent = os.path.join(SDK_ROOT, "cmdline-tools")
        if os.path.exists(ct_parent):
            shutil.rmtree("\\\\?\\" + os.path.abspath(ct_parent), ignore_errors=True)
        os.makedirs(ct_parent, exist_ok=True)
        print("Extracting Android cmdline-tools...")
        extract_zip_long(zip_path, ct_parent)
        extracted_sub = os.path.join(ct_parent, "cmdline-tools")
        if os.path.exists(extracted_sub):
            os.rename(extracted_sub, latest_dir)
        try:
            os.remove(zip_path)
        except OSError:
            pass

    env = os.environ.copy()
    env["JAVA_HOME"] = jdk_home
    env["ANDROID_HOME"] = SDK_ROOT
    env["ANDROID_SDK_ROOT"] = SDK_ROOT
    env["PATH"] = os.path.join(jdk_home, "bin") + os.pathsep + env.get("PATH", "")

    print("Accepting Android SDK licenses & installing platforms;android-34 + build-tools;34.0.0...")
    yes_input = "y\n" * 30
    subprocess.run(
        [sdkmanager, f"--sdk_root={SDK_ROOT}", "--licenses"],
        input=yes_input,
        text=True,
        env=env,
        check=False,
    )
    subprocess.run(
        [sdkmanager, f"--sdk_root={SDK_ROOT}", "platforms;android-34", "build-tools;34.0.0"],
        input=yes_input,
        text=True,
        env=env,
        check=True,
    )
    print("Android SDK setup complete!")


def main():
    jdk_home = ensure_jdk()
    ensure_android_sdk(jdk_home)


if __name__ == "__main__":
    main()
