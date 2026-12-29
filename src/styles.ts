export const css = `
:root {
  color-scheme:light;
  --bg:var(--orca-background,#f6f8fa);
  --fg:var(--orca-foreground,#21262d);
  --sub:var(--orca-muted-foreground,#535e6d);
  --edge:var(--orca-border,#d3dae2);
  --blue:#0865cc; --orange:#c45504; --green:#16814d; --red:#c83939;
  --hover:color-mix(in srgb,var(--fg) 7%,transparent);
  --active:color-mix(in srgb,var(--blue) 14%,transparent);
  --mono:var(--orca-font-mono,Consolas,monospace);
}
:root.dark{
  color-scheme:dark;
  --bg:var(--orca-background,#181b20);--fg:var(--orca-foreground,#e4e8ed);
  --sub:var(--orca-muted-foreground,#a9b3c0);--edge:var(--orca-border,#353c46);
  --blue:#66abff;--orange:#ff984b;--green:#4ec88f;--red:#ff7c80;
}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--fg);font:13px/1.35 var(--orca-font-sans,"Segoe UI","Microsoft YaHei",sans-serif);overflow:hidden;height:100vh;display:flex;flex-direction:column}
svg{flex:none;display:block}
.graph circle{transform-origin:center;transform:scaleY(var(--scale,1))}
button,select,input{font:inherit;color:inherit;background:transparent;border:0;padding:0}
button,select{cursor:pointer}
button{display:flex;align-items:center;text-align:left;gap:5px}
button:hover, .scope:hover{background:var(--hover)}
:focus-visible{outline:1px solid var(--blue);outline-offset:-1px}
button:disabled{cursor:default;opacity:.55}
[hidden]{display:none!important}
.bar,.file,.meta{display:flex;align-items:center}
.bar{flex:none;gap:1px;padding:0 6px;height:29px}
.top{height:34px;padding:0 9px;gap:7px;border-bottom:1px solid var(--edge)}
.fill{flex:1}
.cut{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sub{color:var(--sub)}
.lang{padding:2px 5px;border-radius:4px;color:var(--sub);font-size:11px;font-weight:600}
.fold{height:100%;font-weight:600;gap:4px;padding:0 2px;flex:1}
.count{font-size:11px;font-weight:500;color:var(--sub);padding:0 5px;background:var(--hover);border-radius:10px;line-height:16px}
.files,#list,#detail{overflow:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--fg) 22%,transparent) transparent}
.files{max-height:min(25vh,132px);padding-bottom:4px}
.file{height:22px;padding:0 11px 0 17px;gap:6px;white-space:pre}
.file:hover{background:var(--hover)}
.filename{flex-shrink:1}
.dir{flex:1 3 auto;font-size:11px;color:var(--sub)}
.status{font:600 12px var(--mono);flex:none;color:var(--orange)}
.add{color:var(--green)}.del{color:var(--red)}
.timeline{border-top:1px solid var(--edge);height:31px}
.tool,.scope{height:24px;color:var(--sub);border-radius:5px;justify-content:center}
.tool{width:25px;flex:none}
.scope{display:flex;align-items:center;position:relative;gap:4px;padding:0 5px;max-width:42%;font-size:12px}
.scope select{position:absolute;inset:0;width:100%;opacity:0}
.scope:focus-within{outline:1px solid var(--blue)}
option,optgroup{background:var(--bg);color:var(--fg)}
#list{flex:1;min-height:0;padding-bottom:4px}
.commit{width:100%;height:22px;gap:0;padding:0 8px 0 0;white-space:nowrap}
.commit.chosen{background:var(--active)}
.commit .author{flex:0 3 auto;max-width:32%;font-size:11.5px;margin-left:6px;color:var(--sub)}
.commit .subject{flex:0 1 auto}
.commit .refs{display:flex;gap:4px;flex:none;margin-left:auto;padding-left:5px;max-width:45%;overflow:hidden}
.pill{display:inline-flex;align-items:center;gap:2px;padding:0 6px 0 3px;border-radius:10px;height:17px;font-weight:500;line-height:17px;color:white;background:#0863c7;font-size:11.5px;white-space:nowrap}
.pill.remote{background:#c95400}.pill.tag{background:#7736aa}
.pill.mini{padding:0 3px;flex:none}
.pill.mini span{display:none}
.hint,.more{font-size:12px;line-height:1.6;color:var(--sub);padding:6px 12px;overflow-wrap:anywhere}
.more{justify-content:center;width:100%;color:var(--blue)}
#detail{border-top:1px solid var(--edge);max-height:44vh;flex:none;padding-bottom:6px}
#detail .bar{position:sticky;top:0;background:var(--bg);padding-left:12px}
.hash{font:12px var(--mono);color:var(--blue);flex:1;user-select:all}
.meta,.message,.labels,.manual{margin:2px 12px 5px;overflow-wrap:anywhere}
.meta{font-size:11.5px;color:var(--sub);gap:5px;flex-wrap:wrap}
.message{white-space:pre-wrap}
.labels{display:flex;gap:3px;flex-wrap:wrap}
.manual{width:calc(100% - 24px);font:12px var(--mono);border:1px solid var(--edge);padding:4px}
.icon-arrow{transition:transform .12s}
[aria-expanded=false] .icon-arrow{transform:rotate(-90deg)}
@media(max-width:245px){.tool{width:21px}.scope{max-width:27%}.commit .author{display:none}.bar{padding-inline:3px}.commit .refs{max-width:40%}}
@media(max-width:190px){.scope span,.pill.mini{display:none}}
@media(max-height:320px){.files{max-height:14vh}#detail{max-height:29vh}.bar{height:24px}}
`
