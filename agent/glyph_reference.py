"""Render bounded user calibration samples as a visual OCR reference (stdlib only)."""
import base64
import math
import struct
import zlib

def glyph_reference(glyphs):
    samples = []
    for g in glyphs[:200]:
        try:
            ch = g["ch"]
            if not isinstance(ch, str) or len(ch) != 1 or not ch.isprintable():
                continue
            strokes = g["data"].get("strokes") or g["data"]["points"]
            if strokes and isinstance(strokes[0][0], (int, float)):
                strokes = [strokes]
            lines = []
            for stroke in strokes[:20]:
                points = [(float(p[0]), float(p[1])) for p in stroke[:800]]
                if points and all(math.isfinite(x) and math.isfinite(y) for x,y in points):
                    lines.append(points)
            if lines:
                samples.append((ch, int(g["sampleNo"]), lines))
        except (KeyError, TypeError, ValueError, OverflowError, AttributeError):
            continue
    if not samples:
        return None
    cell, cols = 48, 10
    rows = math.ceil(len(samples)/cols)
    w,h = cell*cols, cell*rows
    pixels = bytearray([255])*(w*h)
    def dot(x,y,color=20):
        for dx,dy in ((0,0),(1,0),(0,1),(-1,0),(0,-1)):
            xx,yy = x+dx,y+dy
            if 0<=xx<w and 0<=yy<h:
                pixels[yy*w+xx]=color
    for i, (_,_,lines) in enumerate(samples):
        ox,oy=(i%cols)*cell,(i//cols)*cell
        points=[p for s in lines for p in s]
        x0,y0=min(x for x,y in points),min(y for x,y in points)
        x1,y1=max(x for x,y in points),max(y for x,y in points)
        scale=36/max(x1-x0,y1-y0,1)
        def loc(p):
            return (round(ox+6+(p[0]-x0)*scale),round(oy+6+(p[1]-y0)*scale))
        for s in lines:
            prev=loc(s[0])
            dot(*prev)
            for p in s[1:]:
                x,y=loc(p)
                dx,dy=x-prev[0],y-prev[1]
                n=max(abs(dx),abs(dy),1)
                for j in range(n+1):
                    dot(round(prev[0]+dx*j/n),round(prev[1]+dy*j/n))
                prev=x,y
        for x in range(ox,ox+cell):
            pixels[(oy+cell-1)*w+x]=210
        for y in range(oy,oy+cell):
            pixels[y*w+ox+cell-1]=210
    def chunk(kind,data):
        return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data)&0xffffffff)
    raw=b"".join(b"\0"+pixels[y*w:(y+1)*w] for y in range(h))
    png=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,0,0,0,0))+chunk(b"IDAT",zlib.compress(raw))+chunk(b"IEND",b"")
    labels="\n".join(" | ".join(f"{ch} (sample {n})" for ch,n,_ in samples[i:i+cols]) for i in range(0,len(samples),cols))
    return base64.b64encode(png).decode("ascii"),labels
