/* Animated navigation icons (react-useanimations). Picks an animation from the item's label
   and plays it when the whole link or button is hovered or focused. Falls back to the
   static icon when no animation fits. Colour follows the text (currentColor). */
import { useEffect, useRef, type ComponentType } from "react";
import UseAnimations from "react-useanimations";
import activityIcon from "react-useanimations/lib/activity";
import awardIcon from "react-useanimations/lib/award";
import barChartIcon from "react-useanimations/lib/barChart";
import bookOpenIcon from "react-useanimations/lib/bookOpen";
import briefcaseIcon from "react-useanimations/lib/briefcase";
import calendarIcon from "react-useanimations/lib/calendar";
import checkBoxIcon from "react-useanimations/lib/checkBox";
import clipboardIcon from "react-useanimations/lib/clipboard";
import clockIcon from "react-useanimations/lib/clock";
import dollarSignIcon from "react-useanimations/lib/dollarSign";
import editIcon from "react-useanimations/lib/edit";
import exploreIcon from "react-useanimations/lib/explore";
import fileTextIcon from "react-useanimations/lib/fileText";
import globeIcon from "react-useanimations/lib/globe";
import heartIcon from "react-useanimations/lib/heart";
import homeIcon from "react-useanimations/lib/home";
import imageIcon from "react-useanimations/lib/image";
import linkIcon from "react-useanimations/lib/link";
import logOutIcon from "react-useanimations/lib/logOut";
import messageSquareIcon from "react-useanimations/lib/messageSquare";
import microphoneIcon from "react-useanimations/lib/microphone";
import notificationIcon from "react-useanimations/lib/notification";
import packageIcon from "react-useanimations/lib/package";
import penToolIcon from "react-useanimations/lib/penTool";
import sendIcon from "react-useanimations/lib/send";
import serverIcon from "react-useanimations/lib/server";
import settingsIcon from "react-useanimations/lib/settings";
import shieldIcon from "react-useanimations/lib/shield";
import shoppingCartIcon from "react-useanimations/lib/shoppingCart";
import smartphoneIcon from "react-useanimations/lib/smartphone";
import starIcon from "react-useanimations/lib/star";
import tagIcon from "react-useanimations/lib/tag";
import targetIcon from "react-useanimations/lib/target";
import trendingUpIcon from "react-useanimations/lib/trendingUp";
import truckIcon from "react-useanimations/lib/truck";
import userIcon from "react-useanimations/lib/user";
import userPlusIcon from "react-useanimations/lib/userPlus";
import usersIcon from "react-useanimations/lib/users";
import videoIcon from "react-useanimations/lib/video";
import wifiOffIcon from "react-useanimations/lib/wifiOff";
import zapIcon from "react-useanimations/lib/zap";

type Anim = typeof homeIcon;
type EventProps = { onMouseEnter?: (e: never) => void; onFocus?: (e: never) => void };

const RULES: [RegExp, Anim][] = [
  [/notif|alert|bell/i, notificationIcon],
  [/dashboard|overview|home/i, homeIcon],
  [/assistant|\bai\b|bot|copilot/i, zapIcon],
  [/calendar|leave|attendance|schedule|dates/i, calendarIcon],
  [/audit|activity|log\b|staffing/i, activityIcon],
  [/report|analytic|insight|metric|kpi|gauge/i, barChartIcon],
  [/growth|trend|progress|pipeline|revenue|sales/i, trendingUpIcon],
  [/finance|budget|money|payment|invoice|dollar|expense/i, dollarSignIcon],
  [/procure|purchas|shop|order/i, shoppingCartIcon],
  [/vendor|supplier|logistic|truck|transport/i, truckIcon],
  [/ticket/i, tagIcon],
  [/campaign|marketing|megaphone|broadcast|social/i, sendIcon],
  [/link/i, linkIcon],
  [/volunteer|partner|sponsor|handshake/i, heartIcon],
  [/user|people|team|member|directory|staff|role/i, usersIcon],
  [/profile|my space|account|\bme\b/i, userIcon],
  [/recruit|onboard|starter|invite/i, userPlusIcon],
  [/contract|agreement|sign|nda/i, penToolIcon],
  [/risk|incident|security|access|shield|permission|compliance/i, shieldIcon],
  [/task|deliverable|check|approval|todo|workspace|my work/i, checkBoxIcon],
  [/setting|config|admin|preference/i, settingsIcon],
  [/target|goal|okr|performance|opportunit/i, targetIcon],
  [/knowledge|library|learn|education|course|guide|hub|book|research/i, bookOpenIcon],
  [/cms|website|globe|domain|integration|portal|market intel/i, globeIcon],
  [/brand|design|template|poster|palette|identity|creative/i, penToolIcon],
  [/media|asset|image|gallery|photo/i, imageIcon],
  [/video|film|reel/i, videoIcon],
  [/speaker|mic|podcast|session/i, microphoneIcon],
  [/event|experience|programme|project|kanban/i, starIcon],
  [/client|crm|company|organi[sz]ation|building/i, briefcaseIcon],
  [/inventory|package|equipment|stock|infrastructure/i, packageIcon],
  [/system|registry|server|tech/i, serverIcon],
  [/polic|governance|rule/i, clipboardIcon],
  [/right|licen/i, awardIcon],
  [/review|renewal|remind/i, clockIcon],
  [/document|record|file|contract|archive/i, fileTextIcon],
  [/message|comms|communication|chat|inbox|email|mail/i, messageSquareIcon],
  [/content|post|write|edit|copy/i, editIcon],
  [/search|explore|discover|compass/i, exploreIcon],
  [/app|mobile|phone/i, smartphoneIcon],
  [/offline|wifi/i, wifiOffIcon],
  [/sign out|log ?out/i, logOutIcon],
];

export function animationFor(label: string): Anim | null {
  for (const [re, anim] of RULES) if (re.test(label)) return anim;
  return null;
}

type Props = {
  label: string;
  fallback?: ComponentType<{ className?: string; size?: number; "aria-hidden"?: boolean }>;
  size?: number;
  className?: string;
};

export function NavIcon({ label, fallback: Fallback, size = 16, className }: Props) {
  const anim = animationFor(label);
  const host = useRef<HTMLElement | null>(null);
  const events = useRef<EventProps>({});

  useEffect(() => {
    const trigger = host.current?.closest("a, button, [role='menuitem'], [role='link'], [role='tab'], [role='option']") as HTMLElement | null;
    if (!trigger) return;
    const play = (e: Event) => events.current.onMouseEnter?.(e as never);
    trigger.addEventListener("mouseenter", play);
    trigger.addEventListener("focusin", play);
    return () => {
      trigger.removeEventListener("mouseenter", play);
      trigger.removeEventListener("focusin", play);
    };
  }, [anim]);

  if (!anim) return Fallback ? <Fallback className={className} size={size} aria-hidden /> : null;
  return (
    <UseAnimations
      animation={anim}
      size={size}
      interaction="hover-replay"
      render={(eventProps, animationProps) => {
        events.current = eventProps as unknown as EventProps;
        const setRef = animationProps.ref;
        return (
          <span
            {...animationProps}
            ref={(node: HTMLElement | null) => { setRef(node); host.current = node; }}
            className={["nav-anim-icon", className].filter(Boolean).join(" ")}
            aria-hidden="true"
          />
        );
      }}
    />
  );
}
