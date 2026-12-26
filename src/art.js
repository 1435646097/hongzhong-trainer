const Art = (() => {
  const icons = {
    book:'<path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14"/>',
    notes:'<path d="M6 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 17h16M9 3v9l3-2 3 2V3"/>',
    next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
    back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
    close:'<path d="M6 6l12 12M6 18 18 6"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
    repeat:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    light:'<path d="M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9Zm1 3h4m-2-3v-6L10 10m2 2 2-2"/>',
    shuffle:'<path d="M3 6h2c7 0 7 12 14 12h2m-4-4 4 4-4 4M3 18c3 0 5-1 7-4m4-6c2-2 3-2 7-2m-4-4 4 4-4 4"/>',
    star:'<path d="m12 2 3 6.2 7 .9-5 4.9 1.2 7-6.2-3.4L5.8 21 7 14 2 9.1l7-.9z"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
    chevron:'<path d="m9 6 6 6-6 6"/>'
  };
  const icon = k=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`;
  const red='#bd2726', green='#087058', blue='#123a63', ink='#172e3b';
  const numerals=[
    'M7 17 Q10 18 15 17 L38 14 Q45 13 48 18 L45 20 Q30 19 13 22 Q9 22 7 17',
    'M14 10 Q22 10 34 7 Q40 7 40 11 Q31 14 18 14 Z M7 24 Q25 22 40 20 Q47 20 48 25 Q29 24 13 28 Z',
    'M12 6Q20 7 35 4Q39 4 41 8Q35 10 16 10Z M16 15L33 13Q40 14 37 17L19 19Z M6 25L41 22Q46 22 48 27Q24 26 11 29Z',
    'M6 9L11 10L42 6L48 9L43 27L38 29L37 26L15 28L12 30Z M14 13L15 24L38 22L40 10L34 11L34 16L38 19Q28 23 29 16L29 11L25 12Q25 20 16 23Q20 17 19 13Z',
    'M11 7L39 4L43 8L29 10L27 14L37 12L42 15L38 23L45 22L49 27Q24 26 9 29L5 25L18 24L21 18L15 19L12 15L21 14L22 10L16 11Z M26 17L23 24L32 23L34 16Z',
    'M23 2Q36 4 29 11L22 6Z M7 12L40 9Q45 9 47 14L11 17Z M18 18L25 20Q20 27 8 29Z M32 18Q46 20 44 29Q39 31 32 18',
    'M5 16L20 13L19 4L27 6L26 12L42 8L47 12L26 16L26 22Q27 26 39 23L43 17L45 26Q40 31 24 29Q20 27 20 23L20 17L10 21Z',
    'M16 9L23 13Q17 26 5 29Q15 17 16 9 M27 6L33 6Q38 17 50 25L41 28Q33 25 27 6',
    'M19 3L27 5L26 11L36 9L42 12L37 23Q38 26 44 23L47 17L49 27Q41 31 33 28Q29 25 35 14L25 16Q20 27 6 30Q16 21 18 17L11 18L7 14L19 12Z'
  ];
  const wan=`<g fill="none" stroke="${red}" stroke-linejoin="round" stroke-width="3.2"><path d="M9 37L43 35M18 32l1 9M34 31l-1 9M15 42l22-1-1 11-20 1zM16 48l20-2M27 41l-1 22M11 68l-1-11 33-2-3 14-5-2M16 63l18-2m-3-3 4 6"/></g>`;
  function pip(x,y,r,color) {
    return `<g transform="translate(${x} ${y}) scale(${r/10})"><circle r="10" fill="${color}"/><circle r="6.6" stroke="#fffae9" stroke-width="1.3" fill="none"/><circle r="3" fill="#fffae9"/><circle r="1.45" fill="${color}"/></g>`;
  }
  function dot(n) {
    if(n===1) return pip(27,36,21,green)+Array.from({length:10},(_,i)=>`<circle cx="27" cy="19" r="1.6" fill="ivory" transform="rotate(${i*36} 27 36)"/>`).join('')+pip(27,36,10,red);
    if(n===2) return pip(27,21,12,blue)+pip(27,51,12,green);
    if(n===3) return pip(13,15,9.5,blue)+pip(27,36,9.5,red)+pip(41,57,9.5,green);
    if(n<=5) return pip(15,17,10,green)+pip(39,17,10,blue)+pip(15,55,10,blue)+pip(39,55,10,green)+(n===5 ? pip(27,36,10,red) : '');
    const rows = {6:[[green,green],[red,red],[red,red]],7:[[green,green,green],[red,red],[red,red]],8:Array(4).fill([blue,blue]),9:[[green,green,green],[red,red,red],[blue,blue,blue]]}[n];
    return rows.map((row,i)=>row.map((color,j)=>pip(row.length===3?11+j*16:16+j*22, n===8?12+i*16:15+i*21+(n===7&&i===0?(j-1)*7:0),n===6?9.7:7.55,color)).join('')).join('');
  }
  function stick(x,y,h,color,angle=0) {
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${h/24})" fill="${color}"><rect x="-4" y="-11" width="8" height="22" rx="3"/><path d="M-5-11Q0-14 5-11V-8L-5-8ZM-5-2H5V2H-5ZM-5 8H5V11Q0 14-5 11Z"/><path stroke="ivory" stroke-width="1.25" d="M-1-8v6m0 4v6"/></g>`;
  }
  function bamboo(n){
    if(n===1) return `<path fill="${green}" d="M24 23Q22 6 43 13L50 17L42 18Q31 18 39 29Q48 45 23 49L5 65L16 44Q4 27 24 23Z"/><path d="M8 58Q35 31 22 27L10 36Q17 57 31 36L14 61" stroke="${blue}" stroke-width="3" fill="none"/><circle cx="36" cy="14" r="2" fill="white"/><path fill="${red}" d="M28 12L21 4L37 10M24 50L29 59H40L31 55Z"/>`;
    if(n===2) return stick(27,20,27,blue)+stick(27,52,27,green);
    if(n===3) return stick(27,20,26,blue)+stick(15,50,26,green)+stick(39,50,26,green);
    if(n===8) return [0,1].map(i=>[0,1,2,3].map(j=>stick(9+j*12,21+30*i,23,j===1||j===2?blue:green,(j%2?-1:1)*(i?-1:1)*16)).join('')).join('');
    const cols = n<=5 ? 2:3, rows = n===9?3:2;
    let svg = n===5? stick(27,36,21,red) : n===7 ? stick(27,15,18,red) : '';
    for(let i=0; i<rows; i++) for(let j=0; j<cols; j++) svg+=stick(cols===2?13+j*28:11+j*16,n===7?36+i*21:n===9?15+i*21:20+i*32,n===7||n===9?18:26, n===9&&j===1?red : i===0&&n!==5?blue:green);
    return svg;
  }
  const faces=Array.from({length:28},(_,t)=>{
    const n=t%9+1;
    const design=t===27 ? `<path fill="#d12e26" fill-rule="evenodd" d="M6 20L12 22L47 19L45 49L39 51L39 47L14 49L14 52L8 51Z M14 27L14 43L39 41L40 25Z M23 7L32 9L30 61L26 67L23 58Z" style="fill-rule:nonzero"/>` : t<9 ? `<path fill="${ink}" fill-rule="evenodd" d="${numerals[n-1]}"/>${wan}`:t<18?dot(n):bamboo(n);
    return `<svg class="face" aria-hidden="true" viewBox="0 0 54 72">${design}</svg>`;
  });
  const tile=t=>`<span class="tile">${faces[t]}</span>`;
  return {tile,icon};
})();
