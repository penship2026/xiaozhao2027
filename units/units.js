(function(){
  var SRC = window.UNITS_DATA_SRC || 'units-data.json';
  var PAGE = document.body ? document.body.getAttribute('data-page') : '';
  var _D = null, _U = null, _F = {sec:'全部', q:''};
  (function(){var s=q('sec');var ok={'央国企':1,'大厂':1,'外企':1,'地方名企':1,'其他':1};if(ok[s])_F.sec=s;})();
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function q(key){var m=location.search.match(new RegExp('[?&]'+key+'=([^&]*)'));return m?decodeURIComponent(m[1].replace(/\+/g,' ')):'';}
  function errBox(e){var b=document.getElementById('u-rows')||document.getElementById('u-unit')||document.getElementById('u-job');
    if(b)b.innerHTML='<div class="empty">数据加载失败：请通过 HTTP 服务访问本模块（file:// 直开无法读取 JSON）。'+(e&&e.message?'<br>详情：'+esc(e.message):'')+'</div>';}
  function load(cb){fetch(SRC).then(function(r){if(!r.ok)throw 0;return r.json();}).then(cb)['catch'](errBox);}
  function secTag(s){
    var m={'央国企':'sec-央国企','大厂':'sec-大厂','外企':'sec-外企','地方名企':'sec-地方名企'}[s]||'sec-其他';
    return '<span class="sec-tag '+m+'">'+esc(s)+'</span>';
  }
  function statCards(items){var h='';for(var i=0;i<items.length;i++){h+='<div class="u-card"><b>'+items[i][0]+'</b><span>'+items[i][1]+'</span></div>';}return '<div class="u-info">'+h+'</div>';}
  function pieChart(el,data){
    if(typeof echarts==='undefined')return;
    var items=[];for(var i=0;i<data.length;i++){items.push({name:String(data[i][0]),value:data[i][1]});}
    var c=echarts.init(el);
    c.setOption({
      tooltip:{trigger:'item',triggerOn:'click',renderMode:'richText',confine:true,
        textStyle:{fontSize:11,lineHeight:15},padding:[6,8]},
      legend:{bottom:0,icon:'circle',itemWidth:12,itemHeight:8,textStyle:{color:'#6B7280',fontSize:11}},
      series:[{name:'板块',type:'pie',radius:['40%','66%'],center:['50%','44%'],
        label:{formatter:'{b}\n{c}（{d}%）',fontSize:11,color:'#555',lineHeight:15},
        labelLine:{length:10,length2:6},itemStyle:{borderColor:'#fff',borderWidth:2},
        data:items}]
    });
    window.addEventListener('resize',function(){c.resize();});
  }
  function dlCell(x){return x==null||x===''?'—':esc(x);}
  function emptyRow(col){return '<tr><td class="empty" colspan="'+col+'">无匹配数据</td></tr>';}
  function findUnit(d,co){var us=d?d.units:[];for(var i=0;i<us.length;i++){if(us[i].co===co)return us[i];}return null;}
  /* ---------- 一级：单位列表 ---------- */
  function renderIndex(d){
    _D=d;var st=d.stats||{};
    var sum=document.getElementById('u-summary');
    if(sum)sum.innerHTML='<span>数据更新：'+esc(d.updated||'')+'</span>'
      +'<span>共 <b>'+st.units+'</b> 家单位</span>'
      +'<span>共 <b>'+st.jobs+'</b> 个岗位</span>';
    if(document.getElementById('unit-pie'))pieChart(document.getElementById('unit-pie'),st.units_by_sector||[]);
    if(document.getElementById('job-pie'))pieChart(document.getElementById('job-pie'),st.sectors||[]);
    renderChips();renderIndexRows();
    var q1=document.getElementById('u-q');
    if(q1)q1.addEventListener('input',function(){_F.q=q1.value.trim();renderIndexRows();});
  }
  function renderChips(){
    var h='';var secs=['全部','央国企','大厂','外企','地方名企','其他'];
    for(var i=0;i<secs.length;i++){h+='<button class="chip'+(secs[i]===_F.sec?' on':'')+'" data-sec="'+secs[i]+'">'+secs[i]+'</button>';}
    var el=document.getElementById('u-chips');if(!el)return;el.innerHTML=h;
    el.onclick=function(e){var b=e.target;if(b&&b.getAttribute('data-sec')){_F.sec=b.getAttribute('data-sec');renderChips();renderIndexRows();}};
  }
  function renderIndexRows(){
    var rows='';var n=0;var us=_D?(_D.units||[]):[];
    for(var i=0;i<us.length;i++){var u=us[i];
      if(_F.sec!=='全部'&&u.sector.indexOf(_F.sec)<0)continue;
      if(_F.q&&u.co.indexOf(_F.q)<0)continue;n++;
      rows+='<tr><td data-label="单位名称" class="u-co-cell"><a class="lnk" href="unit.html?co='+encodeURIComponent(u.co)+'">'+esc(u.co)+'</a></td>'
        +'<td data-label="企业性质">'+secTag(u.sector)+'</td>'
        +'<td data-label="岗位数"><a class="lnk jc" href="unit.html?co='+encodeURIComponent(u.co)+'">'+u.jobs+'</a></td>'
        +'<td data-label="更新时间">'+esc(u.latest)+'</td>'
        +'<td data-label="来源数">'+u.srcs+'</td></tr>';
    }
    var tb=document.getElementById('u-rows');if(tb)tb.innerHTML=rows||emptyRow(5);
    var cnt=document.getElementById('u-cnt');if(cnt)cnt.textContent='共 '+n+' 家单位';
  }
  /* ---------- 二级：单位岗位列表 ---------- */
  function renderUnit(d){
    _U=findUnit(d,q('co'));
    if(!_U){document.getElementById('u-unit').innerHTML='<div class="empty">未找到单位：'+esc(q('co'))+'</div>';return;}
    var crumb=document.getElementById('u-crumb');if(crumb)crumb.textContent=_U.co;
    var ov=_U.overview?'<div class="u-overview"><b>单位简介</b>'+esc(_U.overview)+'</div>':'';
    var url=_U.url?'<div class="u-overview" style="padding:8px 14px"><b style="font-size:12.5px">官网</b>'
      +'<a class="lnk" href="'+esc(_U.url)+'" target="_blank" rel="noopener" style="overflow-wrap:break-word;word-break:break-all">'+esc(_U.url)+'</a></div>':'';
    var hero='<div class="u-hero"><div class="uh-main"><h1>'+esc(_U.co)+'</h1>'
      +'<div class="uh-sub">'+secTag(_U.sector)
      +'<span class="uh-up">最后更新时间：'+esc(_U.latest)+'</span></div></div>'
      +'<div class="uh-stats"><div class="uh-stat"><b>'+_U.jobs+'</b><span>个岗位</span></div></div></div>';
    document.getElementById('u-unit').innerHTML=hero+ov+url;
    renderUnitRows();
    var q1=document.getElementById('u-q');
    if(q1)q1.addEventListener('input',function(){_F.q=q1.value.trim();renderUnitRows();});
  }
  function renderUnitRows(){
    var rows='';var n=0;var ps=_U?(_U.positions||[]):[];
    for(var i=0;i<ps.length;i++){var p=ps[i];
      if(_F.q&&p.t.indexOf(_F.q)<0&&p.dir.indexOf(_F.q)<0)continue;n++;
      var link='job.html?co='+encodeURIComponent(_U.co)+'&t='+encodeURIComponent(p.t);
      var dlx=p.dlx?'<span class="dl-days">'+esc(p.dlx)+'</span>':'';
      var psd=(p.extra&&p.extra['网申开始'])||'—';
      rows+='<tr><td data-label="岗位名称"><a class="lnk" href="'+link+'">'+esc(p.t)+'</a></td>'
        +'<td data-label="方向">'+dlCell(p.dir)+'</td><td data-label="地点">'+esc(p.loc)+'</td>'
        +'<td data-label="学历">'+esc(p.edu)+'</td><td data-label="发布时间">'+esc(p.pub)+'</td>'
        +'<td data-label="网申开始">'+esc(psd)+'</td>'
        +'<td data-label="网申截止">'+esc(p.dl)+' '+dlx+'</td></tr>';
    }
    var tb=document.getElementById('u-rows');if(tb)tb.innerHTML=rows||emptyRow(7);
    var cnt=document.getElementById('u-cnt');if(cnt)cnt.textContent='共 '+n+' 个岗位';
  }
  /* ---------- 三级：岗位详情 ---------- */
  function renderJob(d){
    var co=q('co'),t=q('t');var u=findUnit(d,co);
    if(!u){document.getElementById('u-job').innerHTML='<div class="empty">未找到单位：'+esc(co)+'</div>';return;}
    var p=null;var ps=u.positions||[];
    for(var i=0;i<ps.length;i++){if(ps[i].t===t){p=ps[i];break;}}
    if(!p){document.getElementById('u-job').innerHTML='<div class="empty">未找到岗位：'+esc(t)+'</div>';return;}
    var cco=document.getElementById('u-crumb-co');if(cco)cco.innerHTML='<a class="lnk" href="unit.html?co='+encodeURIComponent(u.co)+'">'+esc(u.co)+'</a>';
    var cjb=document.getElementById('u-crumb-job');if(cjb)cjb.textContent=p.t;
    var srcv=p.su?'<a href="'+esc(p.su)+'" target="_blank" rel="noopener">'+esc(p.src)+'</a>':esc(p.src);
    var dlx=p.dlx?'<span class="dl-days">'+esc(p.dlx)+'</span>':'';
    var hero='<div class="jd-hero"><h1>'+esc(p.t)+'</h1>'
      +'<div class="jd-co"><a class="lnk" href="unit.html?co='+encodeURIComponent(u.co)+'">'+esc(u.co)+'</a>'
      +'<span class="jd-tag">'+esc(u.sector)+'</span></div>'
      +'<div class="jd-stats"><span class="st-strong">网申截止：'+esc(p.dl)+' '+dlx+'</span>'
      +'<span>发布时间：'+esc(p.pub)+'</span>'
      +'<span>工作地点：'+esc(p.loc)+'</span>'
      +'<span>学历要求：'+esc(p.edu)+'</span></div></div>';
    var rows=[['方向',dlCell(p.dir)],['工作地点',esc(p.loc)],['学历要求',esc(p.edu)],
      ['发布时间',esc(p.pub)],['收录日期',esc(p.date||u.latest)],['网申截止',esc(p.dl)+' '+dlx],
      ['信息来源',srcv]];
    var extra=p.extra||{};
    for(var k in extra){rows.push([k,esc(extra[k])]);}
    var jd='';for(var i=0;i<rows.length;i++){
      jd+='<div class="jd-row"><div class="k">'+rows[i][0]+'</div><div class="v">'+rows[i][1]+'</div></div>';}
    var ana=p.ana_html?'<div class="ana-embed">'+p.ana_html+'</div>'
      :'<div class="empty">暂无该岗位的适配分析</div>';
    var main='<div class="jd-main">'
      +'<div class="jd-card"><h2>岗位详情</h2>'+jd+'</div>'
      +'<div class="jd-card"><h2>适配分析</h2>'+ana+'</div>'
      +'</div>';
    var uv='<div class="uv-row"><span class="k">单位名称</span><span class="v">'
      +'<a class="lnk" href="unit.html?co='+encodeURIComponent(u.co)+'">'+esc(u.co)+'</a></span></div>'
      +'<div class="uv-row"><span class="k">企业性质</span><span class="v">'+secTag(u.sector)+'</span></div>';
    if(u.overview)uv+='<div class="uv-row"><span class="k">单位简介</span><span class="v">'+esc(u.overview)+'</span></div>';
    if(u.url)uv+='<div class="uv-row"><span class="k">官网</span><span class="v">'
      +'<a class="lnk" href="'+esc(u.url)+'" target="_blank" rel="noopener" style="overflow-wrap:break-word;word-break:break-all">'+esc(u.url)+'</a></span></div>';
    var side='<aside class="jd-side"><div class="jd-card"><h2>单位信息</h2>'+uv+'</div></aside>';
    document.getElementById('u-job').innerHTML=hero+'<div class="jd-wrap">'+main+side+'</div>';
  }
  load(PAGE==='index'?renderIndex:(PAGE==='unit'?renderUnit:renderJob));
})();
