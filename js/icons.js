/* Lago · icônes complémentaires (v172), même trait que le jeu existant (24 px, trait arrondi, style Lucide). */
LAGO.register(function(A){
  'use strict';
  var add={
    chevron:'<path d="m9 18 6-6-6-6"/>',
    eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff:'<path d="M10.7 5.1A10.5 10.5 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6A16.5 16.5 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20"/>',
    command:'<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.200 9.500l6.100-.9z"/>',
    grip:'<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
    layout:'<rect x="3.500" y="3.500" width="7" height="9" rx="1.500"/><rect x="13.500" y="3.500" width="7" height="5" rx="1.500"/><rect x="13.500" y="11.500" width="7" height="9" rx="1.500"/><rect x="3.500" y="15.500" width="7" height="5" rx="1.500"/>',
    maximize:'<path d="M8 3.500H5.500a2 2 0 0 0-2 2V8M20.500 8V5.500a2 2 0 0 0-2-2H16M3.500 16v2.500a2 2 0 0 0 2 2H8M16 20.500h2.500a2 2 0 0 0 2-2V16"/>',
    panel:'<rect x="3.500" y="3.500" width="17" height="17" rx="2.500"/><path d="M9.500 3.500v17"/>',
    bolt:'<path d="M13 2.500 4 14h7l-1 7.500L19 10h-7z"/>',
    arrowur:'<path d="M7 17 17 7M8 7h9v9"/>',
    trend:'<path d="m21.500 7-8 8-4-4L2.500 17.500"/><path d="M15.500 7h6v6"/>',
    alert:'<path d="M12 3.500 2.500 20h19z"/><path d="M12 10v4M12 17h.010"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.010"/>',
    dots:'<circle cx="5.500" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18.500" cy="12" r="1"/>',
    edit:'<path d="M12 20.500h8.500M16.500 3.500a2.100 2.100 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    resize:'<path d="M20.500 3.500 14 10M20.500 3.500h-5M20.500 3.500v5M3.500 20.500 10 14M3.500 20.500h5M3.500 20.500v-5"/>',
    inbox:'<path d="M3.500 13h5l1.500 3h4l1.500-3h5"/><path d="M5.500 5.500h13L21 13v5.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V13z"/>',
    list:'<path d="M8.500 6h11M8.500 12h11M8.500 18h11M4 6h.010M4 12h.010M4 18h.010"/>'
  };
  Object.keys(add).forEach(function(k){if(!A.IC[k])A.IC[k]=add[k]});
});
