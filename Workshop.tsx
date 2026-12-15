import { useId } from "react";
import { Bag } from "./Art";
export function Product({ id }: { id: number }) {
  const uid = useId(),
    metal = "url(#m" + uid + ")",
    dark = "url(#d" + uid + ")",
    glass = "url(#g" + uid + ")";
  return (
    <svg viewBox="0 0 240 240" aria-hidden="true" className="machine">
      <defs>
        {[
          [
            metal,
            [
              "#373838",
              "#d2d4d3",
              "#fff",
              "#b5b9ba",
              "#646768",
              "#efefef",
              "#505253",
            ],
          ],
          [
            dark,
            [
              "#070807",
              "#373938",
              "#4b4c49",
              "#232423",
              "#111211",
              "#1b1c1c",
              "#080908",
            ],
          ],
          [
            glass,
            [
              "#fff8",
              "#ffffffdb",
              "#ffffff66",
              "#ffffffa1",
              "#fff9",
              "#fffe",
              "#fff7",
            ],
          ],
        ].map(([name, cols]) => (
          <linearGradient key={String(name)} id={String(name).slice(5, -1)}>
            {(cols as string[]).map((c, i) => (
              <stop key={i} offset={i / 6} stopColor={c} />
            ))}
          </linearGradient>
        ))}
      </defs>
      <g stroke="#171614" strokeWidth="2" strokeLinejoin="round">
        {id === 0 ? (
          <>
            <path
              d="M184 76Q245 51 214 117Q203 142 156 148"
              strokeWidth="17"
              fill="none"
            />
            <path
              d="M184 76Q245 51 214 117Q203 142 156 148"
              stroke="#555"
              strokeWidth="7"
              fill="none"
            />
            <ellipse cx="112" cy="184" rx="84" ry="18" fill={dark} />
            <ellipse cx="112" cy="178" rx="84" ry="18" fill={metal} />
            <path d="M21 55L89 175Q112 183 135 175L203 55Z" fill={dark} />
            {Array.from({ length: 17 }, (_, i) => (
              <path
                key={i}
                d={
                  "M" +
                  (29 + i * 10.4) +
                  " " +
                  (57 + Math.sin((i / 16) * Math.PI) * 14) +
                  " Q" +
                  (48 + i * 8) +
                  " 112 " +
                  (90 + i * 2.8) +
                  " 174"
                }
                fill="none"
                stroke="#fff"
                opacity=".22"
                strokeWidth="3"
              />
            ))}
            <ellipse
              cx="112"
              cy="54"
              rx="92"
              ry="18"
              fill="#101110"
              stroke="#555"
              strokeWidth="4"
            />
            <ellipse cx="112" cy="56" rx="80" ry="12" fill="#050505" />
            <path
              d="M53 102Q109 120 174 102L159 130Q110 142 69 130Z"
              fill="#ff5900"
              stroke="none"
            />
          </>
        ) : id === 6 ? (
          <>
            <path
              d="M169 86Q237 48 227 121Q221 158 179 163"
              fill="none"
              strokeWidth="16"
            />
            <path
              d="M67 172C24 159 57 87 8 77L12 65C62 70 42 134 77 134Z"
              fill={metal}
            />
            <path
              d="M87 71Q56 115 47 183Q46 212 125 212Q202 211 201 183Q197 118 163 71Z"
              fill={dark}
            />
            <path
              d="M53 175Q117 201 195 175"
              stroke="#888"
              opacity=".45"
              fill="none"
            />
            <ellipse cx="125" cy="71" rx="45" ry="13" fill={metal} />
            <ellipse cx="125" cy="64" rx="42" ry="11" fill="#1b1d1b" />
            <rect x="112" y="44" width="26" height="19" rx="5" fill={dark} />
            <ellipse cx="125" cy="44" rx="13" ry="4" fill="#464746" />
            <path
              d="M90 88Q75 125 75 166"
              fill="none"
              stroke="#fff"
              opacity=".12"
              strokeWidth="9"
            />
            <path
              d="M190 84Q230 63 225 116"
              stroke="#444"
              fill="none"
              strokeWidth="3"
            />
          </>
        ) : id === 7 ? (
          <>
            <path d="M109 55V38L177 17H203" strokeWidth="10" fill="none" />
            <path
              d="M109 55V38L177 17H203"
              stroke="#bbb"
              strokeWidth="5"
              fill="none"
            />
            <rect x="182" y="4" width="42" height="37" rx="16" fill={dark} />
            <path d="M66 56H152V213Q109 230 66 213Z" fill={dark} />
            <ellipse cx="109" cy="56" rx="43" ry="9" fill={metal} />
            <path
              d="M66 153Q109 166 152 153V167Q109 180 66 167Z"
              fill={metal}
            />
            {Array.from({ length: 22 }, (_, i) => (
              <path
                key={i}
                d={"M" + (68 + i * 3.9) + " 75v65"}
                stroke="#000"
                opacity=".45"
              />
            ))}
            <path
              d="M66 93Q109 106 152 93V119Q109 132 66 119Z"
              fill="#ff5900"
              stroke="none"
            />
          </>
        ) : id === 5 ? (
          <>
            <path
              d="M35 88H205L231 169V197Q231 212 218 212H22Q9 212 9 197V169Z"
              fill={dark}
            />
            <path
              d="M35 78H205L231 182Q230 190 219 190H21Q10 190 9 182Z"
              fill="#202120"
            />
            <path d="M41 67H199L222 149H18Z" fill={dark} stroke="#555" />
            {Array.from({ length: 13 }, (_, i) => (
              <path
                key={i}
                d={"M" + (47 + i * 12) + " 74L" + (29 + i * 15) + " 140"}
                stroke="#121212"
                strokeWidth="3"
              />
            ))}
            <rect x="69" y="156" width="100" height="27" rx="3" />
            <circle cx="39" cy="169" r="10" fill="#ff5900" />
            <circle cx="201" cy="169" r="10" fill="#666" />
          </>
        ) : id === 3 || id === 4 ? (
          <>
            <rect x="44" y="36" width="152" height="177" fill="#fff" rx="3" />
            <path d="M44 48H196M44 53H196" />
            <rect
              x="54"
              y="66"
              width="132"
              height="84"
              fill="#084535"
              stroke="none"
            />
            {Array.from({ length: 5 }, (_, i) =>
              id === 3 ? (
                <path
                  key={i}
                  d="M70 85H166L120 140Z"
                  transform={"translate(" + i * 3 + " " + -i * 2 + ")"}
                  fill="white"
                />
              ) : (
                <circle key={i} cx={111 + i * 4} cy="107" r="31" fill="white" />
              ),
            )}
            <rect
              x="54"
              y="161"
              width="50"
              height="38"
              fill="#ff5900"
              stroke="none"
            />
            {Array.from({ length: 15 }, (_, i) => (
              <path
                key={i}
                d={"M" + (115 + i * 5) + " 162v35"}
                strokeWidth={(i % 3) + 1}
              />
            ))}
          </>
        ) : id === 2 ? (
          <>
            <rect x="87" y="22" width="66" height="96" fill={dark} />
            <rect x="71" y="15" width="98" height="15" rx="3" />
            <rect x="76" y="87" width="88" height="122" fill={dark} />
            <path d="M62 82H178V95H62ZM61 201H179V216H61Z" />
            {[113, 137, 161, 185].map((y) => (
              <path
                key={y}
                d={"M84 " + y + "h25"}
                stroke="#ff5900"
                strokeWidth="4"
              />
            ))}
          </>
        ) : (
          <>
            <path
              d="M162 76H205Q220 76 210 130L197 166H158"
              strokeWidth="11"
              fill="none"
            />
            <path
              d={
                id === 1
                  ? "M42 55H168V201Q109 220 54 201V71Z"
                  : "M40 60H159V106L193 187Q185 220 110 218Q23 219 31 187L66 106V78Z"
              }
              fill={glass}
            />
            <path d="M77 89V182" stroke="white" strokeWidth="7" opacity=".66" />
            {[97, 116, 135, 154].map((y) => (
              <path key={y} d={"M137 " + y + "h18"} />
            ))}
            {id === 1 ? (
              <>
                <rect x="97" y="12" rx="8" width="28" height="24" />
                <path d="M111 32V170M59 172H164" strokeWidth="6" />
                <path
                  d="M52 53Q110 21 170 53V64H52ZM50 182Q110 192 172 182V207Q110 223 50 207Z"
                  fill={dark}
                />
              </>
            ) : (
              <path d="M62 88H162V112H62Z" fill={dark} />
            )}
          </>
        )}
      </g>
      {[0, 6, 7, 5, 3, 4].includes(id) && (
        <text
          x={id === 0 ? 113 : id === 7 ? 109 : id === 3 || id === 4 ? 79 : 121}
          y={
            id === 0
              ? 126
              : id === 6
                ? 150
                : id === 7
                  ? 118
                  : id === 5
                    ? 176
                    : 187
          }
          fill={id === 5 || id === 6 ? "white" : "#171614"}
          fontFamily="Barlow Condensed"
          fontWeight="800"
          fontSize={id === 6 ? 22 : 16}
          textAnchor="middle"
          direction="ltr"
        >
          {id === 5
            ? "00:00   0.0 g"
            : id === 3
              ? "02"
              : id === 4
                ? "64"
                : "ROAST"}
        </text>
      )}
    </svg>
  );
}
export function Bench({
  tool,
  bean,
  parts,
}: {
  tool: number;
  bean: number;
  parts: number[];
}) {
  return (
    <div className="bench" aria-hidden="true" dir="ltr">
      <div className="worktop" />
      <div className="benchbag">
        <Bag id={bean} />
      </div>
      {[6, 7, 5, tool, tool === 0 ? 3 : 4]
        .filter((i) => parts.includes(i))
        .map((i) => (
          <div className={"prop p" + i} key={i}>
            <Product id={i} />
          </div>
        ))}
    </div>
  );
}
