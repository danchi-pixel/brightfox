import { useState } from "react";
import type { Figure } from "./engine";

function World() {
  return <>
    <rect width="600" height="300" fill="#b9e6f4" />
    <g fill="#93c998" stroke="#367760" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M20 40 56 32 91 37 108 30 134 34 150 45 131 55 145 65 164 58 163 47 188 52 203 69 174 75 158 90 164 108 146 99 138 110 151 113 158 108 151 118 169 132 164 137 144 123 126 116 111 97 104 82 92 69 82 55 60 51 46 58 26 59 38 51 17 47Z"/>
      <path d="M153 20 180 18 201 29 182 42 160 37 177 32ZM187 18 231 9 265 15 246 34 221 51 207 47 209 31Z"/>
      <path d="M166 135 183 130 200 137 214 149 241 159 232 177 224 188 213 193 206 209 188 224 184 238 192 245 178 241 173 229 178 208 178 184 167 177 155 160 160 146Z"/>
      <path d="M283 89 286 77 300 77 294 68 310 64 316 57 306 52 322 39 344 31 375 37 417 29 448 26 472 33 526 30 564 37 599 39 583 48 566 48 569 57 557 68 552 56 520 57 525 75 510 85 499 83 502 93 481 112 483 128 469 120 472 138 458 110 447 115 432 106 427 118 418 132 409 109 394 104 397 112 379 127 363 101 352 100 356 88 340 87 337 74 326 77 337 90 320 79 323 91 312 77 303 79 298 89Z"/>
      <path d="M289 92 309 90 323 98 344 97 354 112 367 134 384 130 379 142 366 154 364 172 351 188 339 206 326 206 315 182 316 163 307 153 300 142 277 141 269 129 273 111Z"/>
      <path d="M383 173 379 191 372 192 371 183ZM482 179 498 173 512 164 525 168 535 160 539 179 547 192 555 197 549 211 538 217 529 209 517 202 496 208 485 204Z"/>
      <path d="M295 66 284 63 286 54 294 59ZM266 47 260 40 277 39 280 43ZM527 95 532 84 538 73 535 89ZM460 149 448 143 465 163 480 165ZM481 142 497 138 496 155 485 154ZM515 153 529 150 548 162 538 167ZM571 222 590 208 580 222 568 231Z"/>
      <path d="M0 278 80 273 144 275 196 257 185 275 237 284 303 270 355 263 433 272 480 263 548 271 600 275V300H0Z" fill="#f3f9f8"/>
    </g>
    <g stroke="#307186" strokeDasharray="5 6" fill="none" strokeWidth="1.6"><path d="M0 150H600 M300 0V300"/></g>
  </>;
}

function Grid() {
  return <g fontSize="16" textAnchor="middle" fill="#193e52" fontWeight="bold">
    {Array.from({ length: 9 }, (_, i) => <g key={i} transform={`translate(${60 + 60 * i} 0)`}>
      <path d="M0 15V285" stroke={i === 4 ? "#1978a3" : "#8cbfcd"} strokeWidth={i === 4 ? 3 : 1.5} />
      <text y={32}>{Math.abs(i - 4) * 30}°{i === 4 ? "" : i < 4 ? "Z" : "V"}</text>
    </g>)}
    {Array.from({ length: 7 }, (_, i) => <g key={i} transform={`translate(0 ${15 + 45 * i})`}>
      <path d="M60 0H540" stroke={i === 3 ? "#c14027" : "#8cbfcd"} strokeWidth={i === 3 ? 3 : 1.5}/>
      <text x="29" y="6">{Math.abs(i - 3) * 30}°{i === 3 ? "" : i < 3 ? "S" : "J"}</text>
    </g>)}
  </g>;
}

function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}><path d="M0 0V-21" stroke="#724e37" strokeWidth="6"/><path d="M0-65 -17-31H-10L-24-11H24L10-31H17Z" fill="#186359"/><path d="M0-65V-11H24L10-31H17Z" fill="#0c504b"/></g>;
}
function Valley() {
  return <>
    <rect width="600" height="300" fill="#d4f1ef"/>
    <circle cx="471" cy="61" r="37" fill="#ffcc57"/>
    <path d="M0 136 101 38 163 100 247 24 377 142 459 92 600 177V230H0Z" fill="#67949c"/>
    <path d="M101 38 144 81 111 69 102 81 84 68 58 81ZM247 24 302 74 251 55 227 74 220 62 197 71Z" fill="white"/>
    <path d="M0 114Q131 111 332 189L600 151V300H0Z" fill="#76ae80"/>
    <path d="M600 122Q358 136 0 263V300H600Z" fill="#c6d984"/>
    <path d="M244 158Q328 171 261 188Q114 215 344 300H420Q161 221 286 194Q345 170 244 158" fill="#439ebe"/>
    <path d="M470 202l116-19 63 93-180 10Z" fill="#e0b14f"/>
    <path d="M484 200l20 84m10-89 32 88m-4-95 42 92" stroke="#fae095" strokeWidth="8"/>
    {[355,407,459].map((x, i) => <g transform={`translate(${x} ${160 + (i % 2) * 18})`} key={x}>
      <rect x="-18" y="-13" width="38" height="28" fill="#fff3cd"/><path d="M-25-13 0-33 25-13Z" fill="#be542c"/><path d="M0 14V-4" stroke="#674a3a" strokeWidth="10"/>
    </g>)}
    <path d="M185 230Q245 204 312 215" fill="none" stroke="#724e37" strokeWidth="12"/>
    {[0,1,2,3,4,5].map(i => <Tree key={i} x={26 + i * 24} y={169 + i % 2 * 24} size={.8 + (i % 3) * .17}/>)}
    <Tree x={60} y={277} size={1.6}/><Tree x={116} y={272}/>
  </>;
}
function LandscapeMap() {
  return <>
    <rect width="600" height="300" fill="#cfe5bc"/>
    <path d="M0 81 54 99 103 80 80 175 21 217 0 205ZM265 0H600V143L379 104Z" fill="#80b887"/>
    <path d="M135-10Q275 149 172 190T240 312" fill="none" stroke="#4a9dcc" strokeWidth="18"/>
    <path d="M-10 146L395 122 484 307" stroke="#fff4e0" strokeWidth="10" fill="none"/>
    <g stroke="#425d59" opacity=".35" strokeDasharray="4 5"><path d="M120 0V300 M240 0V300 M360 0V300M0 75H400M0 150H400M0 225H400"/></g>
    <circle cx="303" cy="128" r="9" fill="#9d4136"/>
    <path d="M13 14H259V64H13ZM397 55H589V180H397ZM370 204H589V289H370Z" fill="#fffcf0"/>
    <g fontWeight="bold" fill="#274446" fontSize="20"><text x="104" y="45">Dolina jelš</text>
      <circle cx="426" cy="89" r="8" fill="#9d4136"/><text x="499" y="94">kraj</text>
      <path d="M411 142H452" stroke="#4a9dcc" strokeWidth="7"/><text x="499" y="149">reka</text>
      <path d="M386 252v-14h176v14M474 238v14" fill="none" stroke="#284b50" strokeWidth="4"/>
      <text x="387" y="229">0</text><text x="514" y="229">2 km</text>
    </g>
  </>;
}
function Diagram({ scene }: { scene: string }) {
  switch (scene) {
    case "alps": return <>
      <rect width="600" height="300" fill="#d2e8b3"/>
      <path d="M0 50L99 37 168 75 225 74 298 53 375 101 432 35 517 21 600 42V0H0Z" fill="#fcf1d4"/>
      <path d="M0 50L99 37 168 75 225 74 298 53 375 101 432 35 517 21 600 42" stroke="#604839" fill="none" strokeWidth="3" strokeDasharray="9 6"/>
      <path d="M68 40Q175 69 192 115T259 170Q300 252 369 229T500 251L595 298" fill="none" stroke="#3184b4" strokeWidth="7"/>
      <path d="M260 300L300 251 362 232 M420 105Q440 156 529 168L491 242" stroke="#3184b4" strokeWidth="4" fill="none"/>
      <path d="M302 252L293 172 260 170 225 75M300 252L426 182 531 168" fill="none" stroke="#cc7141" strokeWidth="4"/>
      {[[31,135],[61,102],[124,120],[99,145],[152,103],[189,82],[257,85],[313,110],[354,123],[385,99]].map(([x,y]) =>
        <path key={x} transform={`translate(${x} ${y})`} d="M-21 7 0-22 21 7Z" fill="#956848"/>)}
      <g fill="#203f44" fontWeight="bold" fontSize="18">
        <text x="274" y="34" textAnchor="middle">AVSTRIJA</text><text x="184" y="189">Kranj</text>
        <circle cx="259" cy="170" r="6"/><circle cx="301" cy="251" r="22"/><circle cx="531" cy="168" r="21"/>
        <text x="318" y="182" fontSize="33">✈</text><text x="19" y="24">↑ S</text>
      </g>
    </>;
    case "valley": return <Valley/>;
    case "grid": return <Grid/>;
    case "world": return <World/>;
    case "map": return <LandscapeMap/>;
    case "hill": return <g stroke="#815f32" strokeWidth="2">
      {["#b9d597","#c8dc86","#efd77c","#e3b970","#ce915a"].map((fill, i) =>
        <ellipse key={fill} cx={314-i*16} cy={150} rx={207-i*34} ry={133-i*22} fill={fill}/>)}
      <text x="287" y="152" fill="#422e1e" stroke="none" fontSize="22">▲</text>
    </g>;
    case "scale": return <g fontSize="25" textAnchor="middle" fill="#214457">
      <path d="M60 94V73H420V94" stroke="#ad381d" fill="none" strokeWidth="4"/>
      <text x="60" y="60">X</text><text x="420" y="60">Y</text>
      {[0,1,2,3].map(i => <rect key={i} x={60+120*i} y="125" width="120" height="29" stroke="#214457" strokeWidth="3" fill={i%2 ? "#fff" : "#214457"}/>)}
      <text x="60" y="196">0</text><text x="180" y="196">200 m</text><text x="540" y="196">800 m</text>
    </g>;
    case "inside": return <g>
      <circle cx="280" cy="150" r="144" fill="#70482d" stroke="#438969" strokeWidth="6"/>
      <circle cx="280" cy="150" r="122" fill="#db592b"/><circle cx="280" cy="150" r="70" fill="#ffbb34"/>
      <circle cx="280" cy="150" r="36" fill="#ffe491"/>
    </g>;
    case "plates": return <g fill="#225861">
      {[110,300,490].map((x,i) => <g key={x} transform={`translate(${x} 0)`}>
        <rect x="-84" y="55" width="168" height="128" rx="8" fill="#f2bc71"/>
        <path d={i===2 ? "M-84 55H0L34 183H-84Z" : "M-84 55H-6V183H-84Z"} fill="#8ecba1"/>
        <g fontSize="49" fontWeight="bold" textAnchor="middle">
          <text x="-46" y="132">{["←","↑","→"][i]}</text><text x="46" y="132">{["→","↓","←"][i]}</text>
        </g>
      </g>)}
    </g>;
    case "volcano": return <>
      <path d="M0 230 130 195 278 83 300 96 322 83 468 194 600 228V300H0Z" fill="#86533d"/>
      <path d="M0 252 144 219 281 132 296 188 333 139 464 223 600 248V300H0" fill="#493442"/>
      <path d="M294 254V95L310 91V254" fill="#f97b1f"/><ellipse cx="300" cy="255" rx="98" ry="31" fill="#ff7a23"/>
      <path d="M290 93L324 87 352 113 373 116 395 143 417 153 441 179" fill="none" stroke="#ed4d21" strokeWidth="13"/>
      <path d="M303 74Q232 66 258 39T323 23Q362-9 395 19Q464 15 445 49T344 62Z" fill="#9ba0a3"/>
      <path d="M269 67 254 62M296 61 282 44M325 64 342 52" stroke="#b53a19" strokeWidth="7" strokeLinecap="round"/>
    </>;
  }
}

export function Illustration({ figure, tag, value, choose, correct }: {
  figure: Figure; tag?: string; value?: string; choose?: (x: string) => void; correct?: string;
}) {
  const [drag, setDrag] = useState<{x: number; y: number}>();
  return <div className="geo-visual">
    {tag && choose && <div className="geo-drag">
      <span onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ x:e.clientX, y:e.clientY });
      }} onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) setDrag({ x:e.clientX, y:e.clientY });
      }} onPointerUp={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>("button.geo-pin");
        if (target && e.currentTarget.closest(".geo-visual")?.contains(target)) choose(target.value);
        setDrag(undefined);
      }} onLostPointerCapture={() => setDrag(undefined)}>{tag}</span>
      {drag && <span className="geo-ghost" aria-hidden style={{left:drag.x,top:drag.y}}>{tag}</span>}
      Povleci oznako ali izberi točko.
    </div>}
    <div className="geo-board">
      <svg viewBox="0 0 600 300" role="img" aria-label={figure.alt}><Diagram scene={figure.scene}/></svg>
      {Object.entries(figure.points).map(([label, [x, y]]) => {
        const style = { left: x / 6 + "%", top: y / 3 + "%" };
        return choose ? <button type="button" className="geo-pin" key={label} style={style} aria-pressed={value === label}
          value={label} onClick={() => choose(label)}>{label}</button>
          : <span className="geo-pin" key={label} style={style} data-correct={label === correct || undefined}>
            {label}{label === correct && <span className="geo-tick" aria-label="Prava točka">✓</span>}
          </span>;
      })}
    </div>
  </div>;
}

export function Expedition() {
  return <svg className="geo-art" viewBox="0 0 490 310" aria-hidden="true">
    <circle cx="299" cy="120" r="102" fill="#ffd46a"/>
    <path fill="#fffef4" d="M62 78q2-15 24-12 9-30 47-19 16 4 20 19 24-3 24 12ZM331 65q3-11 20-11 10-26 35-18 10 2 17 16 20-3 28 13Z"/>
    <path fill="#68aea7" d="M0 271 148 111 199 167 291 68 399 188 442 141 490 179V310H0Z"/>
    <path fill="#32857e" d="M291 68 254 184 310 153 410 288 441 141 490 179V310H170Z"/>
    <path fill="#fff9ed" d="M226 138 291 68 349 132 303 111 279 130 269 114ZM103 160 148 111 188 154 149 140 133 152 131 143Z"/>
    <path fill="#74ad70" d="M0 310Q91 157 314 226L490 166V310Z"/>
    <path fill="#1e6b60" d="M50 310Q128 201 262 244Q412 297 490 173V310Z"/>
    <path d="M105 318Q132 272 226 277T269 245" fill="none" stroke="#f4da98" strokeWidth="16"/>
    <Tree x={145} y={243}/><Tree x={99} y={269} size={.68}/><Tree x={442} y={264} size={1.7}/><Tree x={393} y={259} size={1.25}/><Tree x={475} y={298} size={2}/>
    <g transform="translate(205 99)">
      <path d="M92 158Q164 186 172 93Q156 115 133 114Q102 114 92 158" fill="#e95b10"/>
      <path d="M172 93Q161 110 137 114L152 120 146 128 165 130Z" fill="#fff0d4"/>
      <path d="M54 115Q32 162 57 166H108Q123 141 92 111" fill="#f8751b"/>
      <path d="M56 143 54 169M91 141 95 169" stroke="#60322b" strokeWidth="14" strokeLinecap="round"/>
      <path d="M25 67 16 4Q38 7 59 29L89 28Q119 0 133 2L124 66 146 89Q74 160 4 87Z" fill="#fb771c"/>
      <path d="M31 49 25 17 53 37ZM98 37 126 13 119 50Z" fill="#723532"/>
      <path d="M4 87Q48 68 75 99Q104 67 146 89Q74 160 4 87" fill="#fff5da"/>
      <g fill="#3c2422"><ellipse cx="47" cy="71" rx="6" ry="8"/><ellipse cx="102" cy="71" rx="6" ry="8"/><path d="M65 94Q75 89 85 94Q75 113 65 94"/></g>
      <path d="M65 107Q74 114 83 107" stroke="#48272a" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <path d="M39 116Q74 135 109 116L107 130 71 143 39 128Z" fill="#157069"/>
      <path d="M47 132 22 148M101 133 129 122" stroke="#f8751b" strokeWidth="15" strokeLinecap="round"/>
      <path d="M133 100 139 167" stroke="#572e24" strokeWidth="5"/><path d="M133 101 172 107 135 119Z" fill="#ffb629"/>
    </g>
  </svg>;
}
