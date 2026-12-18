/* Site-wide preference. Run before stylesheet paint; never block on storage access. */
(function () {
  "use strict";
  var key="geosai.theme", media=window.matchMedia("(prefers-color-scheme: dark)"), preference;
  try { preference=localStorage.getItem(key); } catch (_) {}
  if (preference!=="dark" && preference!=="light") preference=null;
  function current(){return preference || (media.matches?"dark":"light");}
  function apply(){
    var dark=current()==="dark";
    document.documentElement.dataset.theme=dark?"dark":"light";
    var meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=dark?"#090e19":"#f6f7f9";
    var button=document.getElementById("theme-toggle");
    if(button){
      button.setAttribute("aria-pressed",String(dark));
      button.setAttribute("aria-label",dark?"Aktifkan mode terang":"Aktifkan mode gelap");
      button.title=dark?"Mode terang":"Mode gelap";
    }
  }
  window.GeoSAITheme={apply:apply,toggle:function(){
    preference=current()==="dark"?"light":"dark";
    try {localStorage.setItem(key,preference);}catch(_){}
    apply();
  }};
  if(media.addEventListener)media.addEventListener("change",apply);
  window.addEventListener("storage",function(event){
    if(event.key===key){preference=event.newValue==="dark"||event.newValue==="light"?event.newValue:null;apply();}
  });
  document.addEventListener("DOMContentLoaded",apply);
  apply();
})();
