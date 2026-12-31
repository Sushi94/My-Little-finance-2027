/* Teckels en SVG, style aquarelle douce : tirelire, coin, calcul, dodo, enveloppe, fete, calendrier, bocal, salut */
let teckelN=0;
function teckel(mood='salut',w=150){
  const fur='#b9765a',dark='#8a4f41',cream='#f0cfae',ink='#3d2730',rose='#d9758c';
  const sleep=mood==='dodo',n=++teckelN;
  const leg=x=>`<rect x="${x}" y="84" width="13" height="24" rx="6.5" fill="${fur}"/><ellipse cx="${x+9}" cy="106" rx="9" ry="5" fill="${cream}"/>`;
  const extra={
    coin:`<circle cx="182" cy="72" r="14" fill="#f2c45a" stroke="#c9942f" stroke-width="3"/><text x="182" y="78" font-size="17" font-weight="700" text-anchor="middle" fill="#8a611a">€</text>`,
    tirelire:`<g transform="translate(166 80)"><ellipse cx="18" cy="14" rx="21" ry="17" fill="#f2aebc"/><path d="M4 2 L6 -9 L16 -1Z" fill="#e58ba0"/><ellipse cx="34" cy="17" rx="7" ry="8" fill="#e58ba0"/><circle cx="32" cy="15" r="1.4" fill="${ink}"/><circle cx="36" cy="19" r="1.4" fill="${ink}"/><circle cx="24" cy="7" r="2" fill="${ink}"/><rect x="9" y="-2" width="14" height="3" rx="1.5" fill="${ink}"/><rect x="5" y="27" width="7" height="8" rx="3" fill="#e58ba0"/><rect x="24" y="27" width="7" height="8" rx="3" fill="#e58ba0"/><circle cx="16" cy="-13" r="7" fill="#f2c45a"/></g>`,
    dodo:`<g fill="${rose}" font-weight="700" class="zz"><text x="168" y="42" font-size="14">z</text><text x="180" y="28" font-size="18">z</text><text x="194" y="13" font-size="22">z</text></g>`,
    calcul:`<g transform="translate(172 66) rotate(8)"><rect width="30" height="42" rx="6" fill="#f6d5da" stroke="${rose}" stroke-width="2.5"/><rect x="5" y="5" width="20" height="9" rx="2" fill="#fff"/>${[0,1,2].map(i=>[0,1,2].map(j=>`<circle cx="${8+j*7}" cy="${21+i*7}" r="2.4" fill="${rose}"/>`).join('')).join('')}</g>`,
    fete:`<path d="M136 32 L152 2 L164 35Z" fill="${rose}"/><circle cx="152" cy="3" r="5" fill="#f2c45a"/>`+[[20,20,'#f2c45a'],[52,32,rose],[88,18,'#8fb8a8'],[112,38,'#f2aebc'],[186,26,'#8f86b8'],[200,58,rose]].map(([x,y,c])=>`<rect x="${x}" y="${y}" width="6" height="10" rx="2" fill="${c}" transform="rotate(${x*3} ${x} ${y})"/>`).join(''),
    salut:`<path d="M178 40c6-9 18 0 0 13c-18-13-6-22 0-13Z" fill="${rose}"/>`
,
    enveloppe:`<g transform="translate(166 66) rotate(-6)"><rect x="4" y="-8" width="30" height="20" rx="2" fill="#a9d1b5"/><text x="19" y="6" font-size="12" font-weight="700" text-anchor="middle" fill="#3f6b52">€</text><rect width="40" height="28" rx="4" fill="#f7f0e7" stroke="#c9899d" stroke-width="2"/><path d="M2 3 L20 17 L38 3" fill="none" stroke="#c9899d" stroke-width="2"/></g>`,
    calendrier:`<g transform="translate(174 14)"><rect width="38" height="40" rx="6" fill="#fff" stroke="#c9899d" stroke-width="2"/><path d="M0 11 V6 Q0 0 6 0 H32 Q38 0 38 6 V11Z" fill="#c9899d"/>${[0,1,2,3].map(i=>[0,1,2].map(j=>`<circle cx="${8+i*7.4}" cy="${19+j*7}" r="2" fill="${i===2&&j===1?'#f2c45a':'#e9bcc3'}"/>`).join('')).join('')}</g>`,
    bocal:`<g transform="translate(170 62)"><rect x="3" width="28" height="8" rx="3" fill="#c9899d"/><rect y="7" width="34" height="42" rx="10" fill="#fff" fill-opacity=".75" stroke="#c9899d" stroke-width="2"/>${[[11,40],[23,41],[16,33],[25,31],[9,29]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" fill="#f2c45a" stroke="#c9942f"/>`).join('')}<circle cx="17" cy="-14" r="7" fill="#f2c45a" stroke="#c9942f"/></g>`
  }[mood]||'';
  return `<svg class="teckel" viewBox="0 0 214 118" width="${w}" role="img" aria-label="Un petit teckel">
  <defs><radialGradient id="aq${n}"><stop offset="0" stop-color="#f4d6dc" stop-opacity=".95"/><stop offset="1" stop-color="#f4d6dc" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="104" cy="66" rx="104" ry="54" fill="url(#aq${n})"/>
  <ellipse cx="100" cy="110" rx="86" ry="5" fill="${rose}" opacity=".18"/>
  ${sleep?'<rect x="14" y="96" width="180" height="20" rx="10" fill="#e9bcc3"/><circle cx="16" cy="106" r="5" fill="#c9899d"/><circle cx="192" cy="106" r="5" fill="#c9899d"/>':''}
  <path class="queue" d="M34 70 C18 66 10 52 12 40" fill="none" stroke="${fur}" stroke-width="9" stroke-linecap="round"/>
  ${sleep?'':leg(40)+leg(58)+leg(118)+leg(134)}
  <g transform="translate(0 ${sleep?14:0})">
  <rect x="27" y="57" width="128" height="40" rx="20" fill="${fur}"/>
  <path d="M112 58 C122 46 130 36 148 36 L158 80 C146 96 122 92 112 84Z" fill="${fur}"/>
  <ellipse cx="136" cy="83" rx="17" ry="12" fill="${cream}"/>
  <path d="M127 61 Q142 76 160 66" fill="none" stroke="${rose}" stroke-width="7" stroke-linecap="round"/>
  <circle cx="145" cy="73" r="5" fill="#f2c45a"/>
  <circle cx="149" cy="45" r="23" fill="${fur}"/>
  <path d="M155 34 C172 38 184 45 186 52 C188 62 170 66 154 63Z" fill="${fur}"/>
  <path d="M160 53 C170 54 180 54 185 56 C180 64 166 65 156 62Z" fill="${cream}"/>
  <ellipse cx="185" cy="50" rx="6" ry="5" fill="${ink}"/>
  <path d="M141 27 C124 28 122 52 130 68 C137 78 150 70 149 54 C149 40 148 30 141 27Z" fill="${dark}"/>
  ${sleep?`<path d="M153 43 q5 4 10 0" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`:`<circle cx="159" cy="42" r="4" fill="${ink}"/><circle cx="160.5" cy="40.5" r="1.4" fill="#fff"/>`}
  <circle cx="161" cy="53" r="4" fill="#e58ba0" opacity=".55"/>
  <path d="M170 60 q5 4 10 0" fill="none" stroke="${dark}" stroke-width="1.8" stroke-linecap="round"/>
  </g>
  ${sleep?`<ellipse cx="52" cy="108" rx="14" ry="6" fill="${cream}"/><ellipse cx="146" cy="108" rx="16" ry="6" fill="${cream}"/>`:''}
  ${extra}</svg>`;
}
