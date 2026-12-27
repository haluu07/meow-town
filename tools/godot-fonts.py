"""Build a static title face and text face from the licensed local web subsets."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
from fontTools.varLib.instancer import instantiateVariableFont
import shutil

root=Path(__file__).resolve().parents[1]
cache=root/'tmp/godot/cache'
cache.mkdir(parents=True,exist_ok=True)
target=root/'godot/fonts'
target.mkdir(parents=True,exist_ok=True)
for face,weight,name in [('baloo-2',800,'HemNho'),('nunito',820,'HemViet')]:
    pieces=[]
    used=set()
    for group in ('latin','vietnamese','latin-ext'):
        path=root/'public/fonts'/f'{face}-{group}.woff2'
        font=TTFont(path)
        font=instantiateVariableFont(font,{'wght':weight},inplace=True)
        font.flavor=None
        for table in ('DSIG','STAT','gasp','fpgm','prep','cvt ','gvar','HVAR','MVAR'):
            if table in font:
                del font[table]
        for t in font['cmap'].tables:
            if t.isUnicode():
                for k in used:
                    t.cmap.pop(k,None)
        used.update(font.getBestCmap())
        file=cache/(path.stem+'.ttf')
        font.save(file)
        pieces.append(str(file))
    merged=Merger().merge(pieces)
    for rec in merged['name'].names:
        if rec.nameID in (1,4,6,16):
            rec.string=name.encode(rec.getEncoding())
        if rec.nameID in (2,17):
            rec.string='ExtraBold'.encode(rec.getEncoding())
    for char in 'Quầy pha chế Mèo Ối ợ ủ ắ Ứ ỳ Đ Tí Tách':
        assert ord(char) in merged.getBestCmap(),(char,face)
    merged.save(target/(name+'.ttf'))
    shutil.copyfile(root/'public/fonts'/f'{face}.txt',target/f'{name}_OFL.txt')
    print(name,len(used))
