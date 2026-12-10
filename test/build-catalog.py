# Rebuild ../kiotviet-products.json from a KiotViet export (Hàng hóa -> Xuất file).
# Usage: python3 build-catalog.py DanhSachSanPham_KV....xlsx   (needs openpyxl)
# Keeps only product name, code of the first row and attribute values; never prices or stock (repo is public).
import json, os, sys, openpyxl
rows = list(openpyxl.load_workbook(sys.argv[1], read_only=True).active.iter_rows(values_only=True))
g = {}
for r in (dict(zip(rows[0], x)) for x in rows[1:]):
    n = str(r['Tên hàng'] or '').strip()  # Excel may store a numeric name as a number
    if r['Loại hàng'] != 'Hàng hóa' or not n:
        continue
    e = g.setdefault(n, [str(r['Mã hàng'] or ''), []])
    v = ' / '.join(p.split(':', 1)[-1].strip() for p in str(r['Thuộc tính'] or '').split('|') if p.strip())
    if v and v not in e[1]:
        e[1].append(v)
out = [[n, c, v] for n, (c, v) in sorted(g.items())]
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kiotviet-products.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'products', sum(len(x[2]) for x in out), 'variants')
