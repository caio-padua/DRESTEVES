import re, os, json, subprocess
ROOT='/dev-server/src'
exec(open('screens.py').read())
def read(p): return open(p,encoding='utf8').read()
def resolve(spec, frm):
    if spec.startswith('@/'): base=os.path.join(ROOT,spec[2:])
    elif spec.startswith('.'): base=os.path.normpath(os.path.join(os.path.dirname(frm),spec))
    else: return None
    for ext in ('.tsx','.ts','/index.tsx','/index.ts'):
        if os.path.isfile(base+ext): return base+ext
    return None
IMP=re.compile(r'import\s+(type\s+)?(?:\{([^}]*)\}|(\w+))\s+from\s+"([^"]+)"',re.S)
def imports(p):
    out=[]
    for m in IMP.finditer(read(p)):
        if m.group(1): continue
        names=[n.strip().split(' as ')[-1] for n in (m.group(2) or m.group(3)).split(',') if n.strip() and not n.strip().startswith('type ')]
        r=resolve(m.group(4),p)
        if r: out.append((r,names))
    return out
def tree(p,depth=0,seen=None):
    seen=seen if seen is not None else []
    if p in seen or depth>4: return seen
    seen.append(p)
    for r,_ in imports(p):
        if r.endswith('.tsx') and '/components/' in r and '/components/ui/' not in r: tree(r,depth+1,seen)
    return seen
def brace(s,i):
    d=0;j=i
    while j<len(s):
        c=s[j]
        if c=='{': d+=1
        elif c=='}':
            d-=1
            if d==0: return s[i+1:j]
        j+=1
    return s[i+1:i+300]
def clean(t):
    t=re.sub(r'<[^>]+>',' ',t); t=re.sub(r'\s+',' ',t).strip()
    return t[:90]
def body_of(s,name):
    m=re.search(r'(?:const|function)\s+'+re.escape(name)+r'\b[^\n]*',s)
    if not m: return None,''
    line=s.count('\n',0,m.start())+1
    k=s.find('{',m.end()-len(m.group(0))+len(m.group(0).split('=>')[0]) if '=>' in m.group(0) else m.start())
    seg=s[m.start():m.start()+2500]
    return line,seg
def buttons(p):
    s=read(p); rel=os.path.relpath(p,'/dev-server')
    lib={}
    for r,names in imports(p):
        if '/lib/' in r or '/integrations/' in r or '/hooks/' in r:
            for n in names: lib[n]=os.path.relpath(r,'/dev-server')
    out=[]
    for m in re.finditer(r'<(button|Button|Link|a)\b',s):
        tag=m.group(1); i=m.start()
        # end of opening tag
        j=i; d=0
        while j<len(s):
            c=s[j]
            if c=='{': d+=1
            elif c=='}': d-=1
            elif c=='>' and d==0 and s[j-1]!='=': break
            j+=1
        open_tag=s[i:j+1]
        selfclose=open_tag.rstrip().endswith('/>')
        inner=''
        if not selfclose:
            e=s.find('</'+tag+'>',j)
            inner=s[j+1:e] if e>0 else ''
        label=clean(inner)
        al=re.search(r'aria-label=(?:"([^"]*)"|\{)',open_tag)
        tid=re.search(r'data-testid=(?:"([^"]*)"|\{`?([^}`]*))',open_tag)
        k=open_tag.find('onClick={'); on=''
        if k>=0: on=brace(open_tag,k+8)
        to=re.search(r'\b(?:to|href)=(?:"([^"]*)"|\{([^}]*)\})',open_tag)
        if tag in('Link','a') and not to and not on: continue
        if tag in('button','Button') and not on and 'type="submit"' not in open_tag: on='(sem onClick direto: formulário ou componente pai)'
        ids=set(re.findall(r'[A-Za-z_]\w*',on))
        links={}; defs=[]
        called=set(re.findall(r'([A-Za-z_]\w*)(?:\.mutate(?:Async)?)?\(',on))|({on.strip()} if re.fullmatch(r'\w+',on.strip()) else set())
        for n in sorted(ids):
            if n in lib: links[n]=lib[n]
            if re.fullmatch(r'set[A-Z]\w*',n):
                st=n[3].lower()+n[4:]
                for line in s.split('\n'):
                    if re.search(r'\b'+st+r'\b',line) and ('useMemo' in line or 'useEffect' in line or re.search(r'^\s*(const|let)\s',line)) and 'useState' not in line:
                        for q in set(re.findall(r'[A-Za-z_]\w*',line)):
                            if q in lib: links[q+' (pelo estado '+st+')']=lib[q]
                continue
            if n not in called: continue
            ln,seg=body_of(s,n)
            if ln and n not in('void','true','false','null','undefined'):
                defs.append(f'{n} (linha {ln})')
                for q in set(re.findall(r'[A-Za-z_]\w*',seg[:1500])):
                    if q in lib: links[q]=lib[q]
        out.append({'arquivo':rel,'linha':s.count('\n',0,i)+1,'tipo':tag,'texto':label or (al.group(1) if al and al.group(1) else ''),'aria':(al.group(1) if al and al.group(1) else None),'testid':(tid.group(1) or tid.group(2)) if tid else None,'destino':(to.group(1) or to.group(2)) if to else None,'aoClicar':re.sub(r'\s+',' ',on)[:200],'funcoesLocais':sorted(defs),'ligaEm':[f'{k} → {v}' for k,v in sorted(links.items())]})
    return out,lib
data={'versao':'pax-mapa-botoes/1','commit':subprocess.check_output(['git','-C','/dev-server','rev-parse','--short','HEAD']).decode().strip(),'telas':[]}
md=['# Mapa de botões — DRESTEVES (Lovable)','',f"Gerado do código no commit base `{data['commit']}` + alterações desta rodada. Extraído por script: cada linha aponta arquivo e linha reais. `ligaEm` lista as funções de `src/lib` que o clique alcança (direto ou pela função local). Extração automática: um botão montado dentro de `.map()` aparece uma vez; texto entre chaves é valor calculado.",'']
for path,label,hint,route in SCREENS:
    comp=None
    for r,names in imports(os.path.join(ROOT,'routes',route)):
        if r.endswith('.tsx') and '/components/' in r: comp=r;break
    files=tree(comp) if comp else []
    t={'rota':path,'botaoDaBarra':label,'dica':hint,'arquivoDaRota':'src/routes/'+route,'componentes':[os.path.relpath(f,'/dev-server') for f in files],'motor':{},'botoes':[]}
    md+=[f'## {label} — `{path}`','',f'- Rota: `src/routes/{route}`',f'- Componente principal: `{t["componentes"][0] if files else "?"}`','- Componentes filhos: '+(', '.join(f'`{c}`' for c in t['componentes'][1:]) or 'nenhum'),'']
    rows=[]
    for f in files:
        b,lib=buttons(f); t['botoes']+=b
        for n,v in lib.items(): t['motor'].setdefault(v,[]).append(n)
    t['motor']={k:sorted(set(v)) for k,v in sorted(t['motor'].items())}
    md+=['**Código do motor que esta tela usa**','','| Arquivo | Funções e valores importados |','| :-- | :-- |']+[f'| `{k}` | {", ".join(v)} |' for k,v in t['motor'].items()]+['']
    md+=[f'**Botões e links ({len(t["botoes"])})**','','| # | Texto na tela | Onde está | Ao clicar | Liga em |','| :-- | :-- | :-- | :-- | :-- |']
    for n,b in enumerate(t['botoes'],1):
        esc=lambda x:(x or '').replace('|','\\|')
        txt=esc(b['texto']) or esc(b['aria']) or esc(b['testid']) or '(ícone)'
        act=esc(b['aoClicar']) or ('vai para '+esc(b['destino']) if b['destino'] else '')
        md.append(f"| {n} | {txt} | `{b['arquivo']}:{b['linha']}` | `{act}` | {esc('; '.join(b['ligaEm'])) or '—'} |")
    md.append(''); data['telas'].append(t)
os.makedirs('out',exist_ok=True)
open('out/02-mapa-de-botoes.md','w').write('\n'.join(md))
json.dump(data,open('out/02-mapa-de-botoes.json','w'),ensure_ascii=False,indent=1)
print(sum(len(t['botoes']) for t in data['telas']),'botoes'); [print(t['rota'],len(t['componentes']),len(t['botoes'])) for t in data['telas']]
