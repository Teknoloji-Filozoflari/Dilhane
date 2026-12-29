import Svg, { Circle, Path, Rect } from "react-native-svg";
import { theme } from "../../theme";

// Line icons of the phone layout, on a 24 by 24 grid.
const paths = {
  // The open book of the logo.
  home: [
    "M12 4.5 4.5 10v8.7c2.8-.9 5.4-.6 7.5 1 2.1-1.6 4.7-1.9 7.5-1V10z",
    "M12 4.5v15.2",
  ],
  book: [
    "M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5z",
    "M12 6.5v13",
  ],
  cards: ["M8 4.5h10a2 2 0 0 1 2 2V16"],
  grammar: ["M4 6h16M4 12h10M4 18h13"],
  exam: ["m8.5 12.5 2.5 2.5 4.5-5"],
  menu: ["M5 7h14M5 12h14M5 17h14"],
  search: ["m20 20-4.5-4.5"],
  down: ["m7 10 5 5 5-5"],
  right: ["m10 7 5 5-5 5"],
  back: ["m14 6-6 6 6 6"],
  plus: ["M12 5v14M5 12h14"],
  close: ["M6 6l12 12M18 6 6 18"],
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  sound: [
    "M5 10v4h3l4 3.5v-11L8 10z",
    "M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10",
  ],
  save: ["M12 4v11m-4-4 4 4 4-4M5 19.5h14"],
  restore: ["M12 15V4m-4 4 4-4 4 4M5 19.5h14"],
  copies: ["M5 12a7 7 0 1 1 2 5M5 12V8m0 4h4M12 8.5V12l2.5 2"],
  server: ["M7 8h12m-3-3 3 3-3 3M17 16H5m3-3-3 3 3 3"],
  translate: [
    "M4 6h9M8.5 4v2c0 4-2 7-4.5 8.5M6 9c1 2.5 3 4.5 6 5.5",
    "M12 20l4-9 4 9M13.5 17h5",
  ],
  lock: ["M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"],
  goal: ["M12 7.5V12l3 2"],
  chart: ["M5 19.5V13M12 19.5V5M19 19.5v-9"],
  more: [],
  stop: [],
  theme: [],
} satisfies Record<string, string[]>;
export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 24,
  color = theme.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name].map((d) => (
        <Path key={d} d={d} />
      ))}
      {name === "cards" && <Rect x={4} y={8} width={13} height={12} rx={2} />}
      {name === "exam" && <Rect x={5} y={4} width={14} height={16.5} rx={2} />}
      {name === "lock" && (
        <Rect x={5.5} y={10.5} width={13} height={9} rx={2} />
      )}
      {name === "stop" && (
        <Rect x={7} y={7} width={10} height={10} rx={1.5} fill={color} />
      )}
      {name === "search" && <Circle cx={11} cy={11} r={6} />}
      {(name === "theme" || name === "goal") && (
        <Circle cx={12} cy={12} r={7.5} />
      )}
      {name === "theme" && (
        <Path d="M12 4.5v15a7.5 7.5 0 0 0 0-15z" fill={color} />
      )}
      {name === "more" &&
        [6, 12, 18].map((y) => (
          <Circle key={y} cx={12} cy={y} r={1.4} fill={color} stroke="none" />
        ))}
    </Svg>
  );
}
