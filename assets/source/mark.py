# Generates SVG variants of the Moneta mark.
def mark(stroke='#F1FFF3', spark='#D4FF4F', scale=1.0, cx=512, cy=512, width=118):
    # "M" drawn as one rounded polyline; points relative to centre, then scaled.
    pts=[(-212,190),(-212,-160),(0,80),(212,-160),(212,190)]
    p=' '.join(f'{cx+x*scale:.1f},{cy+y*scale:.1f}' for x,y in pts)
    sx,sy,r=cx+292*scale, cy-262*scale, 58*scale
    out=f'<polyline points="{p}" fill="none" stroke="{stroke}" stroke-width="{width*scale:.1f}" stroke-linecap="round" stroke-linejoin="round"/>'
    if spark: out+=f'<circle cx="{sx:.1f}" cy="{sy:.1f}" r="{r:.1f}" fill="{spark}"/>'
    return out
BG='''<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00D09E"/><stop offset="1" stop-color="#008F72"/></linearGradient>
<radialGradient id="glow" cx="0.78" cy="0.2" r="0.6"><stop offset="0" stop-color="#D4FF4F" stop-opacity="0.28"/><stop offset="1" stop-color="#D4FF4F" stop-opacity="0"/></radialGradient></defs>
<rect width="1024" height="1024" fill="url(#g)"/><rect width="1024" height="1024" fill="url(#glow)"/>'''
def svg(body, size=1024, bg=None):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 1024 1024">{bg or ""}{body}</svg>'
files={
 'icon': svg(mark(), bg=BG),
 # Android adaptive: content within the 66% safe zone
 'android-fg': svg(mark(scale=0.62)),
 'android-bg': svg('', bg=BG),
 'android-mono': svg(mark(stroke='#000', spark='#000', scale=0.62)),
 'splash': svg(mark(scale=0.9)),
 'favicon': svg(mark(scale=1.0, width=150), bg=BG.replace('<rect width="1024" height="1024" fill="url(#g)"/>','<rect width="1024" height="1024" rx="230" fill="url(#g)"/>').replace('<rect width="1024" height="1024" fill="url(#glow)"/>','')),
}
for k,v in files.items(): open(k+'.svg','w').write(v)
