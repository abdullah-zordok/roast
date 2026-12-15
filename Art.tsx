import { useId } from "react";
import { beans } from "./domain";
export function Bag({ id, weight = 250 }: { id: number; weight?: number }) {
  const uid = useId();
  const b = beans[id],
    c = ["#ff5900", "#0c7457", "#ff5900", "#ff5900", "#084535", "#777"][id];
  return (
    <svg viewBox="0 0 380 470" aria-hidden="true" className="bag">
      <defs>
        <linearGradient id={"foil" + uid}>
          <stop stopColor="#121212" />
          <stop offset=".04" stopColor="#444" />
          <stop offset=".09" stopColor="#131313" />
          <stop offset=".17" stopColor="#303030" />
          <stop offset=".54" stopColor="#191919" />
          <stop offset=".82" stopColor="#101010" />
          <stop offset=".95" stopColor="#353535" />
          <stop offset="1" stopColor="#080808" />
        </linearGradient>
        <linearGradient id={"crease" + uid} x2="0" y2="1">
          <stop stopColor="#000" />
          <stop offset=".45" stopColor="#505050" />
          <stop offset=".55" stopColor="#141414" />
          <stop offset="1" stopColor="#242424" />
        </linearGradient>
        <linearGradient id={"glint" + uid} x2="1" y2=".25">
          <stop stopColor="#a0a0a0" stopOpacity=".6" />
          <stop offset=".28" stopColor="#333" stopOpacity=".1" />
          <stop offset=".65" stopColor="#000" stopOpacity=".7" />
          <stop offset=".93" stopColor="#999" stopOpacity=".52" />
          <stop offset="1" stopColor="#151515" />
        </linearGradient>
        <pattern
          id={"film" + uid}
          width="3"
          height="5"
          patternUnits="userSpaceOnUse"
        >
          <path d="M1 1h.5M2 3h1" stroke="white" opacity=".09" />
        </pattern>
        <clipPath id={"pic" + uid}>
          <rect x="90" y="205" width="200" height="98" />
        </clipPath>
      </defs>
      <path
        fill={"url(#foil" + uid + ")"}
        d="M52 21 Q190 15 328 21 L326 80 Q319 145 336 286 L342 438 Q327 456 194 454 Q64 457 38 438 L48 247 Q59 119 52 21"
      />
      <path
        fill="#000"
        opacity=".52"
        d="M52 25L72 122 58 399 38 438 48 247 55 91ZM326 82L316 155 320 404 342 438 330 213Z"
      />
      <path
        fill="#fff"
        opacity=".08"
        d="M53 86L118 109 72 102 61 212ZM326 82L259 108 309 102 319 194ZM42 418L79 367 66 404 135 436ZM329 422L298 390 313 404 325 326Z"
      />
      {[27, 31, 35, 39, 43, 47, 51, 55, 72, 80, 425, 433].map((y) => (
        <path
          key={y}
          d={
            y < 100
              ? "M54 " + y + " q137 -4 272 0"
              : "M45 " + y + " q145 18 290 0"
          }
          fill="none"
          stroke={"url(#crease" + uid + ")"}
          strokeWidth={y < 60 ? 3 : 6}
        />
      ))}
      <path
        fill={"url(#film" + uid + ")"}
        d="M54 22H325L323 123 339 436Q190 466 40 436L55 111Z"
      />
      <g fill={"url(#glint" + uid + ")"}>
        <path d="M52 82L137 96 71 90 61 195ZM326 83L318 198 303 103 247 108ZM324 144L314 239 327 311 320 239Z" />
        <path d="M39 435L59 365 52 413 91 397ZM335 394L330 427 255 440 327 416 303 379 327 403ZM53 311L66 286 45 389Z" />
        <path d="M42 437Q167 452 337 434Q208 463 42 437M54 58Q189 53 326 58L326 63Q190 57 54 63" />
      </g>
      <path
        d="M55 24Q182 18 326 23M55 69Q194 64 325 70M51 425Q176 446 330 425"
        fill="none"
        stroke="#ddd"
        opacity=".4"
      />
      <g fill="#fff">
        <image
          href="/brand/inverse.svg"
          x="96"
          y="107"
          width="46"
          height="46"
        />
        <text
          x="214"
          y="151"
          fontSize="56"
          textAnchor="middle"
          letterSpacing="-2"
        >
          ROAST
        </text>
        <rect x="80" y="173" width="220" height="213" rx="2" />
      </g>
      <g key={id} className="print">
        <g clipPath={"url(#pic" + uid + ")"}>
          {id === 6 ? (
            <>
              <rect width="200" height="98" x="90" y="205" fill="#084535" />
              {Array.from({ length: 13 }, (_, n) => (
                <path
                  key={n}
                  d="M85 315L142 216 190 278 232 220 305 303"
                  transform={"translate(0 " + n * 6 + ")"}
                  stroke="white"
                  strokeWidth="2"
                  fill="none"
                />
              ))}
              <circle cx="187" cy="229" r="17" fill="#ff5900" />
            </>
          ) : id === 7 ? (
            <>
              <rect x="90" y="205" width="200" height="98" fill="#ff5900" />
              {[0, 1, 2, 3, 4].map((n) => (
                <g
                  transform={
                    "translate(" +
                    (91 + n * 40) +
                    " " +
                    (215 + (n % 2) * 20) +
                    ")"
                  }
                  key={n}
                >
                  <path d="M0 90V22Q18 -11 36 22V90" fill="#171614" />
                  <path d="M10 88V28Q18 12 26 28V88" fill="white" />
                </g>
              ))}
            </>
          ) : id === 8 ? (
            <>
              <rect x="90" y="205" width="200" height="98" fill="#171614" />
              {Array.from({ length: 12 }, (_, n) => (
                <ellipse
                  key={n}
                  cx={100 + n * 17}
                  cy="254"
                  rx="20"
                  ry="47"
                  transform={"rotate(25 " + (100 + n * 17) + " 254)"}
                  fill="none"
                  stroke={n % 2 ? "#ff5900" : "white"}
                  strokeWidth="3"
                />
              ))}
            </>
          ) : (
            <>
              <circle cx={132 + id * 20} cy="249" r="40" fill={c} />
              {Array.from({ length: 25 }, (_, i) => (
                <path
                  key={i}
                  transform={"translate(0 " + i * 3 + ")"}
                  d={
                    "M80 277 Q110 " +
                    (221 + id * 5) +
                    " 152 263 T224 243 Q250 211 310 265"
                  }
                  stroke="black"
                  strokeWidth="1.6"
                  fill="none"
                />
              ))}
              {Array.from({ length: 20 }, (_, i) => (
                <path
                  key={i}
                  transform={"translate(0 " + i * 3 + ")"}
                  d="M80 271 Q108 240 166 276 T245 265 T310 244 V320 H80Z"
                  fill="white"
                  stroke="black"
                  strokeWidth="2"
                />
              ))}
            </>
          )}
        </g>
        <g fill="#171614">
          <text x="91" y="195" fontSize="15">
            SINGLE ORIGIN
          </text>
          <text x="289" textAnchor="end" y="195" fontSize="16">
            LOT / 0{id + 1}
          </text>
          <text x="90" y="342" fontSize="41" letterSpacing="-1">
            {b.country.split("|")[1].toUpperCase()}
          </text>
          <path stroke="black" d="M90 351H290" />
          <text x="91" y="373" fontSize="16">
            {b.name.split("|")[1].toUpperCase()}
          </text>
          <text x="290" textAnchor="end" y="373" fontSize="16">
            {weight} G
          </text>
        </g>
      </g>
    </svg>
  );
}
export function Seed() {
  return (
    <svg viewBox="0 0 60 80" aria-hidden="true">
      <ellipse cx="30" cy="40" rx="28" ry="38" fill="#24170f" />
      <ellipse cx="27" cy="36" rx="25" ry="34" fill="#563222" />
      <path d="M33 3C5 38 53 40 24 76C63 42 13 33 33 3" fill="#110e0b" />
      <path
        d="M16 12Q3 27 9 42M38 15Q54 29 43 52"
        fill="none"
        stroke="#976042"
        strokeWidth="3"
      />
    </svg>
  );
}
export function Tool({ i }: { i: number }) {
  return (
    <svg
      width="56"
      height="56"
      viewBox="0 0 64 64"
      aria-hidden="true"
      stroke="currentColor"
      fill="none"
      strokeWidth="2.4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        d={
          [
            "M6 9H53L36 43H24Z M13 43H47V48H13Z M25 48V54H35V48 M51 13Q65 10 56 23L43 33 M17 15L27 37 M29 15L32 37 M41 15L35 37",
            "M12 17H45V55H12Z M9 16H46L41 11H17Z M28 11V5H24H32 M28 18V40 M16 40H41 M45 22H54V43H45 M13 49H45",
            "M19 24H45V51H19Z M23 24V9H41V24 M17 9V5H47V9Z M13 51H51V56H13Z M20 31H28 M20 38H28 M20 45H28",
            "M4 48L23 16L36 35L45 22L60 48Z M17 26L24 30L29 25 M39 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0",
            "M9 40a18 18 0 1 0 36 0a18 18 0 1 0-36 0 M20 40a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M41 28H54V54H41 M20 22L15 9H39L34 22 M54 41H60",
            "M12 10H46L39 26H19Z M16 26H43V55H16Z M23 36H36V48H23Z M30 10V5H54V14 M51 14H57V21H51Z",
          ][i]
        }
      />
    </svg>
  );
}
