"""Where each part is in the picture that the game reads"""
import json
d=json.load(open('things.json'));o=[];f=lambda v:('%.4f'%v).rstrip('0').rstrip('.') or '0'
for n,p in d['parts'].items():
    ex=''.join(f", {k}: [{f(v[0])}, {f(v[1])}]" for k,v in p.items() if k not in('at','size'))
    o.append(f"  {n}: {{ at: [{', '.join(f(v) for v in p['at'])}], size: [{round(p['size'][0])}, {round(p['size'][1])}]{ex} }},")
open('../../src/town/plays/cut-map.ts','w').write('''// Written by model/stall/cutmap.py. Do not edit.

/** Where each painted part is in the picture (from its upper left corner), how large it was painted, and its joints. */
export const CUTS = {
'''+'\n'.join(o)+'''
} as const;
export type Cut = keyof typeof CUTS;
''')
