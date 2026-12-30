"""Build standalone Windows desktop executable (dist/BaglamSozluk.exe) using PyInstaller."""
import os
import shutil
import subprocess
import sys

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(BASE_DIR, "dist")
BUILD_DIR = os.path.join(BASE_DIR, "build", "windows")
WEB_DIR = os.path.join(BASE_DIR, "web")
ICON_PATH = os.path.join(BASE_DIR, "windows", "icon.ico")
MAIN_PY = os.path.join(BASE_DIR, "windows", "main.py")


def main():
    os.makedirs(DIST_DIR, exist_ok=True)
    os.makedirs(BUILD_DIR, exist_ok=True)

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onefile",
        "--windowed",
        "--name",
        "BaglamSozluk",
        "--distpath",
        DIST_DIR,
        "--workpath",
        BUILD_DIR,
        "--specpath",
        BUILD_DIR,
        "--icon",
        ICON_PATH,
        "--add-data",
        f"{WEB_DIR};web",
        "--add-data",
        f"{ICON_PATH};windows",
        "--add-data",
        f"{os.path.join(BASE_DIR, 'windows', 'pocket_tts_worker.py')};windows",
        MAIN_PY,
    ]
    print("Running:", " ".join(cmd))
    subprocess.check_call(cmd, cwd=BASE_DIR)

    exe_path = os.path.join(DIST_DIR, "BaglamSozluk.exe")
    if os.path.exists(exe_path):
        mb = os.path.getsize(exe_path) / (1024 * 1024)
        print(f"SUCCESS: {exe_path} ({mb:.2f} MB)")
    else:
        raise RuntimeError("BaglamSozluk.exe was not generated!")


if __name__ == "__main__":
    main()
