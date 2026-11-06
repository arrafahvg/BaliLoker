export function CandiBentarVector() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 z-0 hidden h-[300px] w-80 md:block lg:h-[360px] lg:w-[420px]" style={{ filter: "blur(1.5px)", maskImage: "linear-gradient(to bottom, #000 82%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, #000 82%, transparent 100%)" }}>
      <svg viewBox="0 0 420 360" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMinYMax meet">
        <defs>
          <linearGradient id="cb-stone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#A7C8B5" />
            <stop offset="1" stopColor="#047857" />
          </linearGradient>
          <path id="cb-frond" d="M0 0 C18-22 43-26 70-8 C45-13 24-8 0 0Z" />
          <g id="cb-tower">
            <path d="M12 350V318H20V292H28V260H36V226H43V193L58 165L73 193V226H80V260H88V292H96V318H104V350Z" fill="url(#cb-stone)" />
            <path d="M6 350V337H110V350Z" fill="#064E3B" opacity=".7" />
            <path d="M17 318H99M25 292H91M33 260H83M41 226H75M47 193H69" fill="none" stroke="#DCEBE2" strokeWidth="2" opacity=".72" />
            <path d="M31 283V266Q58 242 85 266V283Z" fill="#064E3B" opacity=".42" />
            <path d="M40 281V267Q58 249 76 267V281Z" fill="none" stroke="#C6A15B" strokeWidth="1.6" opacity=".9" />
            <path d="M43 249V235Q58 220 73 235V249Z" fill="#064E3B" opacity=".38" />
            <path d="M48 246V236Q58 226 68 236V246Z" fill="none" stroke="#DCEBE2" strokeWidth="1.5" opacity=".85" />
            <path d="M58 165L52 179H64Z" fill="#C6A15B" />
            <path d="M58 181V210M58 226V260M58 292V318" stroke="#DCEBE2" strokeWidth="1.5" opacity=".55" />
            <path d="M24 307H92M32 274H84M40 240H76" stroke="#064E3B" strokeWidth="2" opacity=".34" />
            <circle cx="58" cy="299" r="4" fill="#C6A15B" opacity=".9" />
          </g>
        </defs>
        <g opacity=".28">
          <path d="M0 350H420" stroke="#047857" strokeWidth="2" opacity=".65" />
          <path d="M137 350L166 310H248L278 350Z" fill="#A7C8B5" opacity=".58" />
          <path d="M170 350L187 316M245 350L228 316" stroke="#047857" strokeWidth="1.5" opacity=".65" />
          <use href="#cb-tower" transform="translate(6 0)" />
          <use href="#cb-tower" transform="translate(194 0)" />
          <path d="M118 350V337M194 350V337" stroke="#064E3B" strokeWidth="2" opacity=".5" />
          <g fill="none" stroke="#C6A15B" strokeWidth="1.5" opacity=".9">
            <path d="M64 213Q76 197 88 213Q76 229 64 213Z" />
            <path d="M252 213Q264 197 276 213Q264 229 252 213Z" />
            <path d="M76 214V226M264 214V226" />
          </g>
          <path d="M35 350C31 295 35 239 54 181" fill="none" stroke="#064E3B" strokeWidth="7" strokeLinecap="round" />
          <g transform="translate(54 181)" fill="#047857" opacity=".9">
            <use href="#cb-frond" transform="rotate(-172) scale(1.05)" />
            <use href="#cb-frond" transform="rotate(-140)" />
            <use href="#cb-frond" transform="rotate(-108) scale(.92)" />
            <use href="#cb-frond" transform="rotate(-75)" />
            <use href="#cb-frond" transform="rotate(-42) scale(.95)" />
            <use href="#cb-frond" transform="rotate(-10)" />
            <use href="#cb-frond" transform="rotate(22) scale(.8)" />
          </g>
          <path d="M38 292L45 294M36 270L44 272M38 248L46 250" stroke="#C6A15B" strokeWidth="2" opacity=".75" />
          <path d="M375 350C371 310 369 274 378 238" fill="none" stroke="#064E3B" strokeWidth="5" strokeLinecap="round" />
          <g transform="translate(378 238) scale(.72)" fill="#047857">
            <use href="#cb-frond" transform="rotate(-170)" />
            <use href="#cb-frond" transform="rotate(-132)" />
            <use href="#cb-frond" transform="rotate(-94)" />
            <use href="#cb-frond" transform="rotate(-56)" />
            <use href="#cb-frond" transform="rotate(-18)" />
            <use href="#cb-frond" transform="rotate(18)" />
          </g>
          <path d="M0 350Q36 339 72 350M330 350Q372 337 420 350" fill="none" stroke="#A7C8B5" strokeWidth="5" opacity=".8" />
        </g>
      </svg>
    </div>
  );
}

export function RiceTerraceVector() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 z-0 hidden h-[260px] w-80 md:block lg:h-[350px] lg:w-[500px]" style={{ filter: "blur(1.5px)", maskImage: "linear-gradient(to bottom, #000 82%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, #000 82%, transparent 100%)" }}>
      <svg viewBox="0 0 520 360" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMaxYMax meet">
        <defs>
          <linearGradient id="rt-fade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" />
            <stop offset=".18" stopColor="#000" />
            <stop offset=".58" stopColor="#FFF" />
            <stop offset="1" stopColor="#FFF" />
          </linearGradient>
          <linearGradient id="rt-sun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#E5C987" />
            <stop offset="1" stopColor="#C6A15B" />
          </linearGradient>
          <mask id="rt-mask">
            <rect width="520" height="360" fill="url(#rt-fade)" />
          </mask>
          <path id="rt-leaf" d="M0 0C11-13 28-14 43-2C27-6 13-4 0 0Z" />
        </defs>
        <g mask="url(#rt-mask)" opacity=".22">
          <circle cx="386" cy="94" r="55" fill="#C6A15B" opacity=".10" />
          <circle cx="386" cy="94" r="38" fill="url(#rt-sun)" opacity=".68" />
          <circle cx="386" cy="94" r="48" fill="none" stroke="#C6A15B" strokeWidth="1.5" opacity=".6" />
          <path d="M386 34V24M386 164V154M326 94H316M456 94H446M344 52L337 45M435 143L428 136M428 52L435 45" stroke="#C6A15B" strokeWidth="2" strokeLinecap="round" opacity=".65" />
          <path d="M0 220L72 168L126 190L190 145L250 174L318 94L374 154L423 130L520 204V360H0Z" fill="#A7C8B5" opacity=".32" />
          <path d="M230 174L318 94L374 154L350 146L337 155L318 129L299 151L280 147Z" fill="#DCEBE2" opacity=".78" />
          <path d="M292 120L318 94L337 122L328 116L318 106L309 119Z" fill="#FFF" opacity=".82" />
          <path d="M0 238C84 209 142 226 216 204S365 188 520 220V360H0Z" fill="#7FAE96" opacity=".32" />
          <path d="M0 259C90 229 168 248 245 224S400 213 520 238V360H0Z" fill="#047857" opacity=".22" />
          <path d="M0 264C85 239 160 258 238 240S409 225 520 248" fill="none" stroke="#DCEBE2" strokeWidth="3" opacity=".78" />
          <path d="M0 282C92 257 174 278 260 257S422 244 520 264" fill="none" stroke="#064E3B" strokeWidth="2" opacity=".36" />
          <path d="M0 296C86 276 179 291 270 274S420 262 520 280V360H0Z" fill="#047857" opacity=".31" />
          <path d="M0 302C92 282 181 299 271 282S420 270 520 288" fill="none" stroke="#DCEBE2" strokeWidth="2.5" opacity=".75" />
          <path d="M0 322C106 302 194 318 284 302S431 291 520 306" fill="none" stroke="#064E3B" strokeWidth="2" opacity=".42" />
          <path d="M0 338C104 320 198 336 290 322S430 310 520 325" fill="none" stroke="#DCEBE2" strokeWidth="2" opacity=".65" />
          <path d="M0 347C118 335 214 348 306 337S440 328 520 338V360H0Z" fill="#064E3B" opacity=".28" />
          <g fill="none" stroke="#064E3B" strokeWidth="1.6" opacity=".33">
            <path d="M44 244C112 226 164 239 226 222" />
            <path d="M104 278C164 265 212 274 263 261" />
            <path d="M284 246C351 230 418 233 480 246" />
            <path d="M300 315C370 301 438 300 500 310" />
          </g>
          <path d="M438 237V215L457 198L477 215V237Z" fill="#064E3B" opacity=".62" />
          <path d="M432 216L457 193L483 216Z" fill="#064E3B" opacity=".8" />
          <path d="M451 237V221Q457 214 463 221V237" fill="none" stroke="#DCEBE2" strokeWidth="2" opacity=".75" />
          <path d="M492 291C490 267 494 250 501 233" fill="none" stroke="#064E3B" strokeWidth="3.5" strokeLinecap="round" />
          <g transform="translate(501 233) scale(.62)" fill="#047857">
            <use href="#rt-leaf" transform="rotate(-165)" />
            <use href="#rt-leaf" transform="rotate(-125)" />
            <use href="#rt-leaf" transform="rotate(-85)" />
            <use href="#rt-leaf" transform="rotate(-45)" />
            <use href="#rt-leaf" transform="rotate(-5)" />
          </g>
        </g>
      </svg>
    </div>
  );
}

export function PuraMeruVector() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-8 z-0 hidden h-[300px] w-56 md:block lg:h-[370px] lg:w-[270px]" style={{ filter: "blur(1.5px)", maskImage: "linear-gradient(to bottom, #000 82%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, #000 82%, transparent 100%)" }}>
      <svg viewBox="0 0 300 380" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax meet">
        <defs>
          <linearGradient id="pm-roof" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#A7C8B5" />
            <stop offset="1" stopColor="#047857" />
          </linearGradient>
          <g id="pm-tier">
            <path d="M-108 0C-78-5-62-17-43-25Q0-46 43-25C62-17 78-5 108 0L94 10Q68 7 47 16H-47Q-68 7-94 10Z" fill="url(#pm-roof)" stroke="#064E3B" strokeWidth="2" strokeLinejoin="round" />
            <path d="M-82 3Q0 19 82 3M-42-24Q0-35 42-24" fill="none" stroke="#DCEBE2" strokeWidth="1.6" opacity=".72" />
            <path d="M-93 10L-98 16M93 10L98 16" stroke="#C6A15B" strokeWidth="2" strokeLinecap="round" />
          </g>
        </defs>
        <g opacity=".23">
          <path d="M150 15C140 29 143 42 150 51C157 42 160 29 150 15Z" fill="#C6A15B" />
          <circle cx="150" cy="14" r="6" fill="#047857" />
          <path d="M150 49V69" stroke="#064E3B" strokeWidth="4" />
          <use href="#pm-tier" transform="translate(150 88) scale(.28 .42)" />
          <path d="M145 96V111M155 96V111" stroke="#064E3B" strokeWidth="2" />
          <use href="#pm-tier" transform="translate(150 124) scale(.39 .45)" />
          <path d="M142 132V148M158 132V148" stroke="#064E3B" strokeWidth="2" />
          <use href="#pm-tier" transform="translate(150 160) scale(.50 .48)" />
          <path d="M139 168V184M161 168V184" stroke="#064E3B" strokeWidth="2" />
          <use href="#pm-tier" transform="translate(150 196) scale(.62 .50)" />
          <path d="M136 204V220M164 204V220" stroke="#064E3B" strokeWidth="2" />
          <use href="#pm-tier" transform="translate(150 232) scale(.74 .52)" />
          <path d="M132 240V256M168 240V256" stroke="#064E3B" strokeWidth="2" />
          <use href="#pm-tier" transform="translate(150 268) scale(.86 .54)" />
          <path d="M128 276V292M172 276V292" stroke="#064E3B" strokeWidth="2" />
          <use href="#pm-tier" transform="translate(150 304) scale(.98 .56)" />
          <path d="M101 316H199V348H101Z" fill="#047857" stroke="#064E3B" strokeWidth="2" />
          <path d="M113 316V348M187 316V348" stroke="#DCEBE2" strokeWidth="3" opacity=".75" />
          <path d="M126 348V319H174V348" fill="#064E3B" opacity=".44" />
          <path d="M137 348V325Q150 311 163 325V348" fill="none" stroke="#C6A15B" strokeWidth="2" />
          <path d="M92 350H208V362H92Z" fill="#064E3B" />
          <path d="M78 362H222V373H78Z" fill="#047857" stroke="#064E3B" strokeWidth="2" />
          <path d="M68 373H232V380H68Z" fill="#064E3B" />
          <path d="M91 355H209M81 368H219" stroke="#DCEBE2" strokeWidth="1.5" opacity=".7" />
          <g fill="none" stroke="#C6A15B" strokeWidth="1.6">
            <path d="M115 334Q122 324 129 334Q122 344 115 334Z" />
            <path d="M171 334Q178 324 185 334Q178 344 171 334Z" />
            <path d="M142 356L150 350L158 356L150 362Z" />
          </g>
        </g>
      </svg>
    </div>
  );
}

export function PenjorVector() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 z-0 hidden h-[320px] w-56 md:block lg:h-[420px] lg:w-[290px]" style={{ filter: "blur(1.5px)", maskImage: "linear-gradient(to bottom, transparent, #000 14%, #000 82%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, transparent, #000 14%, #000 82%, transparent)" }}>
      <svg viewBox="0 0 320 420" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMinYMax meet">
        <defs>
          <path id="pn-leaf" d="M0 0C9-17 24-25 43-20C31-7 16-1 0 0Z" />
          <g id="pn-woven">
            <path d="M0 0L-12 20L0 40L12 20Z" fill="#A7C8B5" stroke="#047857" strokeWidth="1.5" />
            <path d="M0 2V38M-8 20H8M-6 10L6 30M6 10L-6 30" fill="none" stroke="#064E3B" strokeWidth="1.2" opacity=".72" />
            <circle cy="20" r="3" fill="#C6A15B" />
          </g>
        </defs>
        <g opacity=".21">
          <path d="M4 420C20 286 42 157 110 77Q133 49 157 74Q170 90 169 123" fill="none" stroke="#A7C8B5" strokeWidth="7" strokeLinecap="round" />
          <path d="M112 78Q132 59 151 81" fill="none" stroke="#047857" strokeWidth="2" opacity=".7" />
          <path d="M54 420C64 300 80 185 158 83Q188 42 218 70Q235 87 231 132" fill="none" stroke="#064E3B" strokeWidth="8" strokeLinecap="round" />
          <path d="M59 410C69 299 87 194 163 91" fill="none" stroke="#A7C8B5" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M73 324L86 326M83 268L96 271M100 208L112 215M122 151L134 159" stroke="#C6A15B" strokeWidth="3" strokeLinecap="round" />
          <path d="M218 70Q241 91 246 127Q251 161 241 189" fill="none" stroke="#064E3B" strokeWidth="4" strokeLinecap="round" />
          <path d="M223 90Q249 113 257 146" fill="none" stroke="#047857" strokeWidth="2" opacity=".8" />
          <path d="M228 110C244 125 253 148 255 170" fill="none" stroke="#C6A15B" strokeWidth="1.7" strokeDasharray="3 5" />
          <g transform="translate(225 78)" fill="#047857">
            <use href="#pn-leaf" transform="rotate(-150) scale(.85)" />
            <use href="#pn-leaf" transform="rotate(-112)" />
            <use href="#pn-leaf" transform="rotate(-74) scale(.9)" />
            <use href="#pn-leaf" transform="rotate(-36)" />
            <use href="#pn-leaf" transform="rotate(2) scale(.82)" />
            <use href="#pn-leaf" transform="rotate(40) scale(.72)" />
          </g>
          <path d="M242 151L270 171L270 205" fill="none" stroke="#047857" strokeWidth="2" />
          <use href="#pn-woven" transform="translate(270 205) scale(.72)" />
          <path d="M240 185L218 205L218 235" fill="none" stroke="#047857" strokeWidth="2" />
          <use href="#pn-woven" transform="translate(218 235) scale(.56)" />
          <path d="M243 213L260 233L260 260" fill="none" stroke="#047857" strokeWidth="1.7" />
          <use href="#pn-woven" transform="translate(260 260) scale(.44)" />
          <g fill="#A7C8B5" stroke="#047857" strokeWidth="1.2">
            <path d="M128 157Q99 143 93 121Q117 128 128 157Z" />
            <path d="M111 191Q83 184 71 164Q96 166 111 191Z" />
            <path d="M97 233Q69 230 53 211Q80 208 97 233Z" />
          </g>
          <g stroke="#047857" strokeWidth="1" opacity=".7">
            <path d="M128 157L97 124M111 191L75 168M97 233L57 214" />
          </g>
          <path d="M24 420H94L88 408H31Z" fill="#064E3B" opacity=".75" />
          <path d="M20 420H101" stroke="#047857" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
}

export function FrangipaniVector() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 z-0 hidden h-56 w-64 md:block lg:h-[320px] lg:w-[360px]" style={{ filter: "blur(1.5px)", maskImage: "linear-gradient(to bottom, transparent, #000 18%, #000 82%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, transparent, #000 18%, #000 82%, transparent)" }}>
      <svg viewBox="0 0 360 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMaxYMin meet">
        <defs>
          <linearGradient id="fp-petal-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#DCEBE2" />
            <stop offset="1" stopColor="#A7C8B5" />
          </linearGradient>
          <path id="fp-petal" d="M0 0C-12-11-24-33-13-48C-5-60 9-53 13-39C17-24 9-8 0 0Z" />
          <path id="fp-leaf" d="M0 0C22-30 63-43 91-18C69 11 32 17 0 0Z" />
          <g id="fp-flower">
            <g fill="url(#fp-petal-fill)" stroke="#047857" strokeWidth="1.4" strokeLinejoin="round">
              <use href="#fp-petal" />
              <use href="#fp-petal" transform="rotate(72)" />
              <use href="#fp-petal" transform="rotate(144)" />
              <use href="#fp-petal" transform="rotate(216)" />
              <use href="#fp-petal" transform="rotate(288)" />
            </g>
            <circle r="7" fill="#C6A15B" />
            <circle r="2.4" fill="#064E3B" opacity=".8" />
          </g>
        </defs>
        <g opacity=".19">
          <path d="M370 -10C324 43 283 80 250 114C211 154 171 181 139 219C119 242 91 272 64 315" fill="none" stroke="#064E3B" strokeWidth="8" strokeLinecap="round" />
          <path d="M365 -5C321 48 282 84 246 120C209 157 170 190 134 226" fill="none" stroke="#A7C8B5" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M283 83C303 55 319 30 329 4M231 137C202 109 178 88 151 71M177 184C193 211 211 237 239 252M120 244C93 226 69 214 42 210" fill="none" stroke="#047857" strokeWidth="3.5" strokeLinecap="round" />
          <g fill="#A7C8B5" stroke="#047857" strokeWidth="1.5" strokeLinejoin="round">
            <use href="#fp-leaf" transform="translate(285 83) rotate(-42) scale(.82)" />
            <use href="#fp-leaf" transform="translate(231 137) rotate(195) scale(.72)" />
            <use href="#fp-leaf" transform="translate(177 184) rotate(20) scale(.9)" />
            <use href="#fp-leaf" transform="translate(120 244) rotate(194) scale(.78)" />
            <use href="#fp-leaf" transform="translate(328 24) rotate(-72) scale(.65)" />
          </g>
          <g fill="none" stroke="#064E3B" strokeWidth="1.2" opacity=".65">
            <path d="M285 83L345 36M231 137L178 92M177 184L229 237M120 244L54 214M328 24L347 -2" />
          </g>
          <use href="#fp-flower" transform="translate(151 71) scale(.88)" />
          <use href="#fp-flower" transform="translate(239 252) scale(.72) rotate(18)" />
          <use href="#fp-flower" transform="translate(329 4) scale(.62) rotate(-14)" />
        </g>
      </svg>
    </div>
  );
}
