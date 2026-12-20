// Illustrative backdrop only. Coordinates approximate neighbourhoods, never routes.
function drawDelhi(map){
 const labels=[[760,985,'SADAR BAZAR'],[979,955,'OLD DELHI'],[1064,1040,'DARYAGANJ'],[1218,895,'YAMUNA'],[912,663,'CIVIL LINES'],[730,1092,'PAHARGANJ'],[829,1314,'CONNAUGHT PLACE'],[997,769,'KASHMERE GATE'],[568,859,'KAROL BAGH'],[1376,988,'SHAHDARA'],[643,618,'SABZI MANDI'],[1038,371,'TIMARPUR'],[675,1451,'NEW DELHI'],[1408,1280,'LAXMI NAGAR'],[1045,1276,'ITO'],[590,1132,'JHANDEWALAN'],[1090,976,'Red Fort'],[959,1113,'Delhi Gate']]
 const parks=['M1020 888l74-6 22 77-26 29-55-14z','M1100 1013l33-6 30 142-41 45-36-90z','M651 1236l54 6 7 45-74 16z','M811 620l42-71 42 31-61 61z','M740 728l61-51 52 42-38 34-79 3z','M1182 706l-56 59 4-155-40-94 50-56z','M588 807l92 5-30 64-45-19z','M1290 905l96-43-34 91-31 19z','M1107 861l-48-29 29-27 46 23z','M493 1040l-18-135 52-27 46 71-23 78z','M916 980l-41 19-7-31 39-7z','M816 1144l21 31-35 15-23-31z','M675 931l38-47 18 32-39 27z','M950 697l60-15 19 45-43 20z']
 const main=['M-80 1017L608 996 755 974 826 945 943 939 1013 928 1024 871 1002 788 971 745 915 603 829 479 665 218 724 0','M552 1690L849 1245 864 1112 918 1072 1058 1071 1127 1222 1156 1326 1299 1572 1643 1960','M228 648L595 723 763 817 855 839 940 817 1002 788 1160 785 1407 759 1905 495','M190 1297L598 1135 727 1111 865 1112 800 999 826 945 795 821 878 635','M452 378L757 819 767 874 704 921 652 992 620 1128 718 1283 915 1390','M873 56C1012 343 1111 548 1084 678S1157 884 1123 980L1146 1090 1127 1222 1388 1197 1911 1214','M1042 1350L1058 1071 1013 928 826 945 778 927 540 894 337 826','M1123 980L1235 986 1413 926 1612 889','M1024 871L1181 851 1344 859 1650 737','M591 1323L849 1245 1109 1191','M127 1092L635 1072 697 1019 735 876 773 720 746 650 689 398','M706 1600L841 1247 1076 1475']
 const minor=['M595 1034L748 1014 801 998 910 993 966 976 1014 951','M911 940L932 1070M1075 828L1140 925 1066 1024 1086 1100','M737 874L828 905 923 914 1024 871','M919 1072L874 992 873 929 917 834 941 757','M733 1014L823 1093 963 1106 1065 1089','M1077 1105L997 1134 930 1218 1017 1324','M520 1200L677 1126 741 1162 850 1150','M543 715L626 872 673 919 644 1049 666 1170','M1155 912L1073 999 1042 1072 1010 1164','M772 755L855 794 887 869 1044 861 1103 843','M1078 766L1050 695 960 655 857 667']
 const river='M1032 -40C1136 256 1104 598 1174 743S1144 819 1200 959 1161 1126 1235 1260 1258 1511 1458 1972'
 const rail='M12 641Q600 862 780 886T1021 871L1245 843 1994 688M756 876Q865 896 843 1004L857 1136 967 1246 1021 1693'
 const paths=(arr,color,width)=>arr.map(d=>'<path d="'+d+'" stroke="'+color+'" stroke-width="'+width+'"/>').join('')
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 1940" width="3000" height="2910">
 <defs><pattern id="blocks" width="105" height="86" patternTransform="rotate(-14)" patternUnits="userSpaceOnUse">
 <rect width="105" height="86" fill="#e5ebed"/>
 <path fill="#e3e6e3" d="M4 4h19v24H4zM29 5h37v9H29zM68 42h28v23H68zM31 45h19v22H31zM4 52h19v28H4z"/>
 <path fill="none" stroke="white" stroke-width="2.8" d="M0 1h105M1 0v86M26 0v85M0 32l70 6 35-2M62 0v38l-8 48M26 71l79-1M76 0v36M29 18h47M0 48h26M92 39v33"/></pattern></defs>
 <rect width="2000" height="1940" fill="url(#blocks)"/>
 <path fill="url(#blocks)" transform="rotate(28 750 950)" d="M465 780h334v301H465z"/>
 <path fill="#d4e9d4" d="${parks.join(' ')}"/>
 <g fill="none" stroke-linecap="round" stroke-linejoin="round">
 ${paths([river],'#d3e9d7',122)}${paths([river],'#a2d5ec',58)}
 ${paths(minor,'#fff',5)}
 ${paths(main,'#d8d9d4',10)}${paths(main,'#fffefa',7)}
 ${paths([main[4],main[5],main[2]],'#f8e4b6',5)}
 <path d="${rail}" stroke="#c3c6cc" stroke-width="6"/><path d="${rail}" stroke="white" stroke-width="3" stroke-dasharray="7 5"/>
 <circle cx="849" cy="1245" r="47" stroke="white" stroke-width="10"/><circle cx="849" cy="1245" r="28" fill="#cde5cd" stroke="white" stroke-width="6"/>
 </g>
 <g font-family="Segoe UI,Arial" text-anchor="middle" fill="#67757d" stroke="#fff" stroke-width="3" paint-order="stroke" font-weight="600">
 ${labels.map(([x,y,t])=>`<text x="${x}" y="${y}" font-size="${t==='OLD DELHI'?18:14}" letter-spacing="1.3" ${t==='YAMUNA'?'fill="#5288ad" transform="rotate(70 1218 895)"':''}>${t}</text>`).join('')}
 </g></svg>`
 const bounds=[[28.57,77.13],[28.74,77.33]]
 L.imageOverlay('data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg),bounds,{attribution:'Delhi schematic · Illustrative only'}).addTo(map)
 map.setMaxBounds(bounds)
 map.setMinZoom(12.5)
 map.setMaxZoom(16)
 map.setView([28.6564,77.231],13.5)
}

// Field desks use a geographic grid. No invented roads or boundaries.
function drawFieldGrid(map,polygons){
 map.getContainer().classList.add('fieldGrid')
 map.setMaxBounds([[27.6,74.7],[29.7,79.7]])
 map.setView([28.65,77.21],11)
 const grid=L.layerGroup().addTo(map)
 for(const [i,ring] of Object.values(polygons).entries()){
  L.polygon(ring.map(([lng,lat])=>[lat,lng]),{
   weight:1.35,color:'#7d9fbd',opacity:.83,interactive:false,className:'fieldOutline',
   fillColor:['#eff9fe','#e2eefb','#d4f4ef','#e3f6ff'][i%4],fillOpacity:.86
  }).addTo(grid)
 }
 const style={weight:1,color:'#97b8c7',opacity:0.27,interactive:false}
 for(let i=565;i<=580;i++)L.polyline([[i/20,76.5],[i/20,77.8]],style).addTo(grid)
 for(let i=1530;i<=1555;i++)L.polyline([[28.25,i/20],[29,i/20]],style).addTo(grid)
 L.control.scale({imperial:false,position:'bottomleft',maxWidth:95}).addTo(map)
 map.attributionControl.addAttribution('DUSIB map references / offline')
}
function districtLabels(layer,pins,map){
 const labels=new Map()
 for(const s of pins){
  if(!s.district)continue
  if(!labels.has(s.district))labels.set(s.district,[])
  labels.get(s.district).push(s.pin)
 }
 const median=nums=>nums.sort((a,b)=>a-b)[Math.floor(nums.length/2)]
 const placed=[]
 for(const [name,points] of labels){
  const pos=[median(points.map(x=>x[0])),median(points.map(x=>x[1]))]
  const p=map.latLngToLayerPoint(pos)
  if(placed.some(x=>Math.abs(p.x-x.x)<89&&Math.abs(p.y-x.y)<25))continue
  placed.push(p)
  L.marker(pos,{keyboard:false,interactive:false,icon:L.divIcon({className:'districtTag',iconSize:[96,20],iconAnchor:[48,25],html:name})}).addTo(layer)
 }
}
