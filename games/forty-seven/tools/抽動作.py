# 從動作檔抽出要用的動作：只留骨架節點和動作，拿掉模型、貼圖
import struct, json, sys
src, dst, keep = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); bin_ = b[20+n+8:]
an = {a['name']: a for a in j['animations']}; miss = [k for k in keep if k not in an]; assert not miss, miss
out, views, accs, amap = bytearray(), [], [], {}
CT = {5126: 4, 5123: 2, 5121: 1, 5125: 4, 5122: 2, 5120: 1}; NC = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    if i in amap: return amap[i]
    a = dict(j['accessors'][i]); v = j['bufferViews'][a['bufferView']]; off = v.get('byteOffset', 0) + a.get('byteOffset', 0); size = a['count'] * CT[a['componentType']] * NC[a['type']]
    assert 'byteStride' not in v or v['byteStride'] == CT[a['componentType']] * NC[a['type']]
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': size}); out.extend(bin_[off:off+size]); a['bufferView'] = len(views) - 1; a.pop('byteOffset', None); accs.append(a); amap[i] = len(accs) - 1; return amap[i]
anims = []
for k in keep:
    a = an[k]; ss = []; ch = []
    for c in a['channels']:
        s = a['samplers'][c['sampler']]; A = j['accessors'][s['output']]
        if c['target']['path'] == 'scale': continue
        nm = j['nodes'][c['target']['node']].get('name', '')
        if 'IK' in nm or 'control' in nm: continue
        ss.append({'input': acc(s['input']), 'output': acc(s['output']), 'interpolation': s.get('interpolation', 'LINEAR')}); ch.append({'sampler': len(ss) - 1, 'target': c['target']})
    anims.append({'name': k, 'samplers': ss, 'channels': ch})
nodes = [{kk: vv for kk, vv in x.items() if kk not in ('mesh', 'skin')} for x in j['nodes']]
J = {'asset': {'version': '2.0', 'generator': 'KayKit Adventurers (CC0), trimmed'}, 'scene': 0, 'scenes': j['scenes'], 'nodes': nodes, 'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(out)}]}
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); out += b'\0' * (-len(out) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print(len(js) // 1024, len(out) // 1024, 'KB', len(anims))
