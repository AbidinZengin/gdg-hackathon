import type { GlyphDto, PageDto, AnnotationDto } from '../api/types';
import { isPenData, isTextData } from '../api/types';
import { lineToY, PAGE_GEOMETRY } from '../config/brand';

type Point = [number, number];
function shape(g: GlyphDto): Point[][] {
  const raw: unknown = g.data.strokes ?? g.data.points;
  if (!Array.isArray(raw) || !raw.length) return [];
  const lines = typeof raw[0]?.[0] === 'number' ? [raw] : raw;
  return lines.filter(Array.isArray).map(line => line.filter(p =>
    Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])
  ).map(p => [Number(p[0]), Number(p[1])] as Point)).filter(line => line.length);
}
export function usedGlyphs(text: string, glyphs: GlyphDto[]) {
  const chars = new Set(Array.from(text));
  return glyphs.filter(g => chars.has(g.ch) && shape(g).length);
}

export function suggestionPosition(page: PageDto, ann: AnnotationDto) {
  let right = 60;
  const y = lineToY(ann.line);
  for (const d of page.drawings) {
    if (d.lineFrom > ann.line || d.lineTo < ann.line) continue;
    if (isPenData(d.data)) {
      for (const pt of d.data.points) right = Math.max(right, pt[0]);
    } else if (isTextData(d.data)) right = Math.max(right, d.data.x+d.data.width);
  }
  const x = right > PAGE_GEOMETRY.WIDTH-220 ? 60 : right+12;
  return {x,y:Math.min(PAGE_GEOMETRY.HEIGHT-40, right > PAGE_GEOMETRY.WIDTH-220 ? y+40 : y),width:PAGE_GEOMETRY.WIDTH-x-16};
}

export function PersonalText({text,glyphs,size=24}:{text:string;glyphs:GlyphDto[];size?:number}) {
  const map = new Map<string,GlyphDto[]>();
  for(const g of glyphs) if(shape(g).length) map.set(g.ch,[...(map.get(g.ch)??[]),g]);
  return <span aria-label={text} style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>
    {text.split(/(\s+)/).map((word,wi)=>/^\s+$/.test(word)?word:
      <span key={wi} style={{display:'inline-block',maxWidth:'100%'}}>
        {Array.from(word).map((ch,i)=>{
          const samples=map.get(ch);
          if(!samples?.length)return <span key={i}>{ch}</span>;
          const g=samples[(i+wi)%samples.length], lines=shape(g), pts=lines.flat();
          const minX=Math.min(...pts.map(p=>p[0])), maxX=Math.max(...pts.map(p=>p[0]));
          const scale=size/Math.max(1,g.height===100?35:g.height*0.35);
          const w=Math.max(3,(maxX-minX)*scale), h=size*1.35;
          return <svg key={i} width={w+2} height={h} aria-hidden="true" style={{display:'inline-block',verticalAlign:'middle',overflow:'visible'}}>
            {lines.map((line,j)=><polyline key={j} points={(line.length===1?[line[0],[line[0][0]+0.2,line[0][1]+0.2]]:line).map(([x,y])=>`${1+(x-minX)*scale},${h*.72+(y-g.baseline)*scale}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={Math.max(1,size/14)} strokeLinecap="round" strokeLinejoin="round"/>)}
          </svg>;
        })}
      </span>)}
  </span>;
}
