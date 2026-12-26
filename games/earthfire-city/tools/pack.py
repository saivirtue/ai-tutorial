"""把 Blender 產生的 .glb 包成 .json。公開連結的訪客拿不到 .glb（會被當成下載檔擋掉），.json 誰都拿得到。
用法：python tools/pack.py assets    （包好以後會刪掉原本的 .glb）"""
import base64, json, pathlib, sys
for f in sorted(pathlib.Path(sys.argv[1]).glob('*.glb')):
    f.with_suffix('.json').write_text(json.dumps({'glb': base64.b64encode(f.read_bytes()).decode()})); f.unlink(); print(f.stem)
