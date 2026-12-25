"""Prepare verified client assets from public releases or a local, flat --cache directory."""
import argparse
from io import BytesIO
from urllib.request import Request, urlopen
from hashlib import sha256
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "assets"
TINY = "https://raw.githubusercontent.com/dkaraush/tinyasr/"
ENGINE = TINY + "9511b37225efa610c9b7c7740d735c81f3fd03aa/"
WEIGHTS = TINY + "fd5849b95a9bc7512f0c834158451aae219191fe/models/"
FONT = "https://raw.githubusercontent.com/rastikerdar/vazirmatn/v33.003/"
FILES = {
    "tinyasr-mt.wasm": (ENGINE + "web/tinyasr-mt.wasm", "0bbc879d1ae18945d96794e90379cb745122ee1c33574136558209068214bf3b"),
    "en-fa.tzf.gz": (WEIGHTS + "en-fa.tzf.gz", "026ec5da9f9eede7619f2c18e1fe2766a389dd6368f998572d2edc7cb9e36411"),
    "fa.tzf.gz": ("https://huggingface.co/TelegramMessenger/TinyASR/resolve/7a22af6ecb5b28aab96afb92be6b528b079a4d7d/models/fa.tzf.gz", "88dce8f9af55e337f325834222808017fe5764a35e5a8ac52375b4779808e71f"),
    "ar.tzf.gz": (WEIGHTS + "ar.tzf.gz", "5fe1ead077de58c3ad899b9ca8f25bf64797872ca8f8a380d41a8ed927e8cbb4"),
    "vad.gz": (WEIGHTS + "silero_vad.onnx.gz", "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13"),
    "tinyasr.wasm": (ENGINE + "web/tinyasr.wasm", "ef3850040ecbe7a8bddca33b6329f5614d516246224b0dbefcd0df827918c3cf"),
    "TinyASR-LICENSE.txt": (ENGINE + "LICENSE", "3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986"),
    "Vazirmatn.ttf": (FONT + "fonts/variable/Vazirmatn%5Bwght%5D.ttf", "696249a2c74b39ffdef55de4df2809c5b639d3ff80d618d8160a095d2fd49dca"),
    "OFL-Vazirmatn.txt": (FONT + "OFL.txt", "17e355067c8284f47743a1ee3b1ef7ff684ff0601eda357f9353b10b3016ab31"),
}
QURAN_REV = "beddf9c00e2e8203704394cd115ea700c8bec5b7"
NAMES = """فاتحه بقره آل‌عمران نساء مائده انعام اعراف انفال توبه یونس هود یوسف رعد ابراهیم حجر نحل اسراء کهف مریم طه انبیاء حج مؤمنون نور فرقان شعراء نمل قصص عنکبوت روم لقمان سجده احزاب سبأ فاطر یس صافات ص زمر غافر فصلت شوری زخرف دخان جاثیه احقاف محمد فتح حجرات ق ذاریات طور نجم قمر رحمن واقعه حدید مجادله حشر ممتحنه صف جمعه منافقون تغابن طلاق تحریم ملک قلم حاقه معارج نوح جن مزمل مدثر قیامت انسان مرسلات نبأ نازعات عبس تکویر انفطار مطففین انشقاق بروج طارق اعلی غاشیه فجر بلد شمس لیل ضحی شرح تین علق قدر بینه زلزال عادیات قارعه تکاثر عصر همزه فیل قریش ماعون کوثر کافرون نصر مسد اخلاص فلق ناس""".split()
COUNTS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6]

def obtain(cache, name, url, digest=None):
    path = cache / name
    if path.is_file():
        data = path.read_bytes()
    else:
        print("Downloading", name, flush=True)
        with urlopen(Request(url, headers={"User-Agent":"LiveSpeechSeeker-build"}), timeout=120) as response:
            data = response.read(80 * 1024 * 1024)
    if digest and sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected checksum: {name}. Check the pinned source or use --cache.")
    return data


def build(cache):
    OUT.mkdir(exist_ok=True)
    for name, (url, digest) in FILES.items():
        (OUT / name).write_bytes(obtain(cache, name, url, digest))
    font = obtain(cache, "Amiri-1.003.zip", "https://github.com/aliftype/amiri/releases/download/1.003/Amiri-1.003.zip",
                  "81af0aff7d2086d8af24cea7202f7546130997982534691373485cd96744d05e")
    with zipfile.ZipFile(BytesIO(font)) as z:
        for name, dest in [("AmiriQuran.ttf", "AmiriQuran.ttf"), ("OFL.txt", "OFL-Amiri.txt")]:
            (OUT / dest).write_bytes(z.read("Amiri-1.003/" + name))
    source = obtain(cache, "quran-othmani-main.zip", "https://codeload.github.com/hubaishan/quran-othmani/zip/" + QURAN_REV)
    rows = []
    if len(NAMES) != 114 or len(COUNTS) != 114:
        raise ValueError("Incorrect metadata")
    with zipfile.ZipFile(BytesIO(source)) as z:
        if z.comment != QURAN_REV.encode():
            raise ValueError("Wrong source revision")
        prefix = z.namelist()[0].split("/")[0]
        for sura, size in enumerate(COUNTS, 1):
            lines = z.read(f"{prefix}/text/{sura:03}.txt").decode().splitlines()
            if len(lines) != size:
                raise ValueError(f"Wrong number of verses in {sura}")
            for ayah, line in enumerate(lines, 1):
                m = re.fullmatch(r"(.+?)\s*\u06dd(\d+)\s*", line)
                if not m or int(m[2]) != ayah:
                    raise ValueError(f"Incorrect ayah number {sura}:{ayah} {line[-16:]!r}")
                rows.append([sura, ayah, m[1]])
        notice = z.read(f"{prefix}/README.md")
        if sha256(notice).hexdigest() != "a793bdb199c3f0192c8e2b77666b06a79e2dbc698964add06f0ebe3bd935776f":
            raise ValueError("Hafs source notice changed")
        (OUT / "Hafs-README.md").write_bytes(notice)
    content = json.dumps(dict(names=NAMES, rows=rows), ensure_ascii=False, separators=(',', ':')).encode()
    if sha256(content).hexdigest() != '258e98730df993e14b3e492214b3e9d40c903aac75eb3692422360b6e66f3f9e':
        raise ValueError('Hafs text changed')
    (OUT / 'hafs.json').write_bytes(content)
    print(len(rows), "verses", sha256(content).hexdigest())

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, default=OUT)
    build(parser.parse_args().cache)
