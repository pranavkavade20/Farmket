// Components import their own CSS, so no separate style import is required.
// Which unused styles are removed depends on the host bundler.

// The stage: the canvas, the script, the cursor, measuring and playback
export { Stage } from './stage'
export { useLook } from './looks'
export { useReducedMotion } from './reduced-motion'
export { inset, box, between, contains } from './measure'
export type { StageProps, Play, LookTokens } from './stage'
export type { Act, Script } from './act'
export type { Point, Rect, Target } from './measure'
export type { CursorKind, CursorStyle } from './cursor'
export type { Theme, Palette, Fidelity, Layout } from './looks'
export type { KeysAt } from './keys'
export { clock, installVirtualClock } from './clock'
export type { ClockControl } from './clock'

// Frames: windows and message threads
export { Window, Bar, Text, Prompt, Caret } from './window'
export type { WindowProps, BarProps, TextProps, PromptProps } from './window'
export { Thread, Bubble, Stamp, Receipt } from './messages'
export type { ThreadProps, BubbleProps } from './messages'

// Motion: behaviors that have to hold up frame by frame (motion/, one file per part)
export { Connector, Count, Roll, States } from './motion'
export type { ConnectorProps, CountProps } from './motion'
export { EASE, bezier, css as easeCss } from './ease'
export type { EaseName, Bezier } from './ease'

// Small parts: starting points with quiet defaults; restyle them as the product does (parts/, controls/)
export { Avatar, Check, Icon, Meter } from './parts'
export type { AvatarProps, IconName } from './parts'
export { Badge } from './controls'
export { Chart, chartPoints } from './chart'
export type { ChartProps } from './chart'
